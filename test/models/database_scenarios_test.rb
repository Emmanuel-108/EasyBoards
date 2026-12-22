require "test_helper"

class DatabaseScenariosTest < ActiveSupport::TestCase
  setup do
    @previous_verify = Image.verify_remote_image
    Image.verify_remote_image = false
    @counter = 0
  end

  teardown do
    Image.verify_remote_image = @previous_verify
  end

  def create_user(email: nil)
    @counter += 1
    User.create!(
      email: email || "db-scenario-#{@counter}-#{SecureRandom.hex(3)}@example.com",
      password: "password123",
      first_name: "Db",
      last_name: "Scenario",
      date_of_birth: Date.new(1990, 1, 1),
      gender: "Other"
    )
  end

  def create_board(user, name: nil)
    @counter += 1
    user.boards.create!(name: name || "Board #{@counter}", description: "Description")
  end

  def create_image(user, name: nil)
    @counter += 1
    user.images.create!(name: name || "Image #{@counter}", url: "http://example.com/pic-#{@counter}-#{SecureRandom.hex(3)}.jpg")
  end

  def link(board, image, position)
    VlookupBoardImage.create!(board: board, image: image, position: position)
  end

  def refute_persisted_by_database(exception_class, &block)
    assert_raises(exception_class) do
      ActiveRecord::Base.transaction(requires_new: true, &block)
    end
  end

  def connection
    ActiveRecord::Base.connection
  end

  test "Database has no pending migrations" do
    assert_not ActiveRecord::Base.connection.migration_context.needs_migration?
  end

  test "Database has a foreign key from every child table to its parent" do
    expected = {
      "agreements" => "users",
      "boards" => "users",
      "contacts" => "users",
      "images" => "users",
      "statistics" => "boards",
      "vlookup_board_images" => "boards"
    }
    expected.each do |table, parent|
      targets = connection.foreign_keys(table).map(&:to_table)
      assert_includes targets, parent, "#{table} should reference #{parent}"
    end
    assert_includes connection.foreign_keys("vlookup_board_images").map(&:to_table), "images"
  end

  test "Database has unique indexes on users email, users reset token and agreements user" do
    assert connection.indexes("users").any? { |i| i.columns == ["email"] && i.unique }
    assert connection.indexes("users").any? { |i| i.columns == ["reset_password_token"] && i.unique }
    assert connection.indexes("agreements").any? { |i| i.columns == ["user_id"] && i.unique }
  end

  test "Database rejects a user with a duplicate email even when validations are skipped" do
    user = create_user
    duplicate = User.new(email: user.email, encrypted_password: "x")
    refute_persisted_by_database(ActiveRecord::RecordNotUnique) { duplicate.save!(validate: false) }
  end

  test "Database rejects a duplicate reset password token" do
    first = create_user
    second = create_user
    first.update_columns(reset_password_token: "same-token")
    refute_persisted_by_database(ActiveRecord::RecordNotUnique) { second.update_columns(reset_password_token: "same-token") }
  end

  test "Database rejects a second agreement for the same user" do
    user = create_user
    Agreement.create!(user: user)
    refute_persisted_by_database(ActiveRecord::RecordNotUnique) { Agreement.new(user_id: user.id).save!(validate: false) }
  end

  test "Database rejects a board without a user" do
    board = Board.new(name: "Orphan", description: "No owner")
    refute_persisted_by_database(ActiveRecord::NotNullViolation) { board.save!(validate: false) }
  end

  test "Database rejects a contact without a message" do
    user = create_user
    contact = Contact.new(user_id: user.id, full_name: "Name", email: "a@b.com", message: nil)
    refute_persisted_by_database(ActiveRecord::NotNullViolation) { contact.save!(validate: false) }
  end

  test "Database rejects a join row without a board or an image" do
    user = create_user
    board = create_board(user)
    image = create_image(user)
    refute_persisted_by_database(ActiveRecord::NotNullViolation) { VlookupBoardImage.new(image_id: image.id).save!(validate: false) }
    refute_persisted_by_database(ActiveRecord::NotNullViolation) { VlookupBoardImage.new(board_id: board.id).save!(validate: false) }
  end

  test "Database rejects a board that points to a user that does not exist" do
    board = Board.new(name: "Ghost", description: "No such user", user_id: User.maximum(:id).to_i + 1000)
    refute_persisted_by_database(ActiveRecord::InvalidForeignKey) { board.save!(validate: false) }
  end

  test "Database rejects a join row that points to a board or image that does not exist" do
    user = create_user
    board = create_board(user)
    image = create_image(user)
    refute_persisted_by_database(ActiveRecord::InvalidForeignKey) do
      VlookupBoardImage.new(board_id: board.id, image_id: image.id + 1000).save!(validate: false)
    end
    refute_persisted_by_database(ActiveRecord::InvalidForeignKey) do
      VlookupBoardImage.new(board_id: board.id + 1000, image_id: image.id).save!(validate: false)
    end
  end

  test "Database refuses to delete a user that still owns boards" do
    user = create_user
    create_board(user)
    refute_persisted_by_database(ActiveRecord::InvalidForeignKey) { User.where(id: user.id).delete_all }
    assert User.exists?(user.id)
  end

  test "Database refuses to delete an image that is still used by a board" do
    user = create_user
    board = create_board(user)
    image = create_image(user)
    link(board, image, 1)
    refute_persisted_by_database(ActiveRecord::InvalidForeignKey) { Image.where(id: image.id).delete_all }
    assert Image.exists?(image.id)
  end

  test "Database defaults apply to a minimal insert" do
    user = create_user
    board = Board.new(name: "Defaults", description: "Defaults", user_id: user.id)
    board.save!
    assert_equal false, board.reload.archived
    assert_equal "white", user.reload.background_color
    assert_equal 3, user.slide_interval
    agreement = Agreement.create!(user: user)
    assert_equal false, agreement.reload.terms_conditions
    assert_equal false, agreement.privacy
  end

  test "Database stamps created_at and updated_at and moves updated_at on change" do
    user = create_user
    board = create_board(user)
    assert_not_nil board.created_at
    assert_not_nil board.updated_at
    original = board.updated_at
    travel 1.minute do
      board.update!(description: "Changed")
    end
    assert_operator board.reload.updated_at, :>, original
    assert_equal original.to_i, board.created_at.to_i
  end

  test "Database rolls back every change of a failed transaction" do
    user = create_user
    assert_no_difference ["Board.count", "Image.count"] do
      assert_raises(ActiveRecord::RecordInvalid) do
        ActiveRecord::Base.transaction(requires_new: true) do
          user.boards.create!(name: "Rolled back", description: "Gone")
          user.images.create!(name: "Rolled back image", url: "http://example.com/rolled-back.jpg")
          user.boards.create!(name: "", description: "")
        end
      end
    end
  end

  test "Database keeps the work done before a failed savepoint" do
    user = create_user
    ActiveRecord::Base.transaction(requires_new: true) do
      user.boards.create!(name: "Survivor", description: "Stays")
      assert_raises(ActiveRecord::RecordInvalid) do
        ActiveRecord::Base.transaction(requires_new: true) { user.boards.create!(name: "", description: "") }
      end
    end
    assert user.boards.exists?(name: "Survivor")
  end

  test "Database deletes join rows and statistic when a board is destroyed but keeps its images" do
    user = create_user
    board = create_board(user)
    image = create_image(user)
    link(board, image, 1)
    Statistic.create!(board: board, board_name: board.name, board_num_images: 1)
    assert_difference ["Board.count", "VlookupBoardImage.count", "Statistic.count"], -1 do
      board.destroy!
    end
    assert Image.exists?(image.id)
  end

  test "Database keeps a shared image on the other board when one board is destroyed" do
    user = create_user
    first = create_board(user)
    second = create_board(user)
    image = create_image(user)
    link(first, image, 1)
    link(second, image, 1)
    first.destroy!
    assert_equal [image], second.reload.images.to_a
  end

  test "Database returns board images ordered by position regardless of insert order" do
    user = create_user
    board = create_board(user)
    third = create_image(user, name: "Third")
    first = create_image(user, name: "First")
    second = create_image(user, name: "Second")
    link(board, third, 3)
    link(board, first, 1)
    link(board, second, 2)
    assert_equal %w[First Second Third], board.reload.images.map(&:name)
    assert_equal first, board.cover_image
  end

  test "Database stores the same image in several boards of its owner" do
    user = create_user
    image = create_image(user)
    boards = Array.new(3) { create_board(user) }
    boards.each { |b| link(b, image, 1) }
    assert_equal 3, VlookupBoardImage.where(image_id: image.id).count
    boards.each { |b| assert_equal [image], b.reload.images.to_a }
  end

  test "Database round trips unicode, emoji, quotes and SQL looking text unchanged" do
    user = create_user
    samples = [
      "Ñandú café 日本語 العربية",
      "Sunset 🌅🔥",
      "O'Brien \"quoted\" \\ backslash",
      "Robert'); DROP TABLE boards;--",
      "line one\nline two\ttabbed",
      "<script>alert(1)</script>"
    ]
    samples.each_with_index do |text, index|
      board = user.boards.create!(name: "#{text} #{index}", description: text)
      reloaded = Board.find(board.id)
      assert_equal "#{text} #{index}", reloaded.name
      assert_equal text, reloaded.description
    end
    assert Board.table_exists?
  end

  test "Database stores a long description" do
    user = create_user
    long_text = "a" * 20_000
    board = user.boards.create!(name: "Long", description: long_text)
    assert_equal 20_000, board.reload.description.length
    assert_equal 20_000, Board.where(id: board.id).pick(Arel.sql("length(description)"))
  end

  test "Database treats board names as unique per user and case insensitively but allows other users to reuse them" do
    alice = create_user
    bob = create_user
    create_board(alice, name: "Trips")
    assert_not alice.boards.build(name: "TRIPS", description: "Dup").valid?
    assert bob.boards.build(name: "TRIPS", description: "Fine").valid?
  end

  test "Database lookups by a missing id raise RecordNotFound and not a database error" do
    assert_raises(ActiveRecord::RecordNotFound) { Board.find(0) }
    assert_raises(ActiveRecord::RecordNotFound) { Board.find(-1) }
    assert_raises(ActiveRecord::RecordNotFound) { Board.find(2**62) }
  end

  test "Database seeds run on an empty database and can run twice" do
    skip "seeds are not safe to run when data exists" if User.exists?
    silence = proc { capture_io { load Rails.root.join("db/seeds.rb") } }
    assert_nothing_raised(&silence)
    assert User.exists?(email: "admin@email.com")
    assert_nothing_raised(&silence)
  end
end
