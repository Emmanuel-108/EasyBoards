require "test_helper"

module UserFactory
  def create_user(email, first_name: "Test", **overrides)
    User.create!({
      email: email, password: "123123", first_name: first_name, last_name: "User",
      date_of_birth: Date.new(1990, 1, 1), gender: "Other"
    }.merge(overrides))
  end
end

class DataIsolationTest < ActionDispatch::IntegrationTest
  include Devise::Test::IntegrationHelpers
  include UserFactory

  setup do
    @original_verify = Image.verify_remote_image
    Image.verify_remote_image = false

    @alice = create_user("alice@example.com", first_name: "Alice")
    @bob = create_user("bob@example.com", first_name: "Bob")
    [@alice, @bob].each { |user| user.create_agreement!(terms_conditions: true, privacy: true) }

    @alice_image = @alice.images.create!(name: "Alice image", url: "http://example.com/alice.png")
    @bob_image = @bob.images.create!(name: "Bob image", url: "http://example.com/bob.png")

    @alice_board = @alice.boards.create!(name: "Alice board", description: "Alice's board")
    @bob_board = @bob.boards.create!(name: "Bob board", description: "Bob's board")
    @bob_archived = @bob.boards.create!(name: "Bob archived", description: "Bob's old board", archived: true)

    @alice_board.vlookup_board_images.create!(image: @alice_image)
    @bob_board.vlookup_board_images.create!(image: @bob_image)

    sign_in @alice
  end

  teardown { Image.verify_remote_image = @original_verify }

  def assert_not_found_for_alice(verb, path, **options)
    sign_in @alice
    public_send(verb, path, **options)
    assert_response :not_found, "#{verb.to_s.upcase} #{path} should be a 404 for another user"
  end

  def bob_snapshot
    {
      boards: @bob.boards.reload.order(:id).pluck(:id, :name, :description, :archived),
      images: @bob.images.reload.order(:id).pluck(:id, :name, :url),
      joins: VlookupBoardImage.where(board: @bob.boards).order(:id).pluck(:id, :board_id, :image_id, :position)
    }
  end

  test "the lists show only the signed-in user's own data" do
    get boards_path
    assert_response :success
    assert_includes response.body, "Alice board"
    assert_includes response.body, "Alice image"
    assert_no_match(/Bob/, response.body)

    get archived_boards_path
    assert_response :success
    assert_no_match(/Bob/, response.body)

    get statistics_path
    assert_response :success
    assert_includes response.body, "Alice board"
    assert_no_match(/Bob/, response.body)
  end

  test "another user's board can't be viewed, edited, changed, archived or deleted" do
    before = bob_snapshot

    assert_not_found_for_alice :get, board_path(@bob_board)
    assert_not_found_for_alice :get, edit_board_path(@bob_board)
    assert_not_found_for_alice :patch, board_path(@bob_board), params: { board: { name: "Hijacked", description: "Hijacked" } }
    assert_not_found_for_alice :patch, archive_board_path(@bob_board)
    assert_not_found_for_alice :patch, unarchive_board_path(@bob_archived)
    assert_not_found_for_alice :delete, board_path(@bob_board)

    assert_equal before, bob_snapshot
  end

  test "another user's image can't be deleted" do
    before = bob_snapshot

    assert_not_found_for_alice :delete, image_path(@bob_image)

    assert_equal before, bob_snapshot
  end

  test "the board image endpoints refuse another user's board or image" do
    before = bob_snapshot
    alice_joins = VlookupBoardImage.where(board: @alice_board).pluck(:id, :image_id)

    assert_not_found_for_alice :post, board_images_path(@bob_board), params: { image_id: @alice_image.id }, as: :json
    assert_not_found_for_alice :post, board_images_path(@alice_board), params: { image_id: @bob_image.id }, as: :json
    assert_not_found_for_alice :patch, reorder_board_images_path(@bob_board), params: { image_ids: [@bob_image.id] }, as: :json
    assert_not_found_for_alice :delete, board_image_path(@bob_board, @bob_image)

    assert_equal before, bob_snapshot
    assert_equal alice_joins, VlookupBoardImage.where(board: @alice_board).pluck(:id, :image_id)
  end

  test "another user's image is never attached as a cover" do
    post boards_path, params: { board: { name: "Sneaky", description: "x" }, cover_image_id: @bob_image.id }
    assert_empty Board.find_by(name: "Sneaky").images

    patch board_path(@alice_board), params: { board: { description: "changed" }, cover_image_id: @bob_image.id }
    assert_equal [@alice_image], @alice_board.reload.images.to_a
    assert_empty VlookupBoardImage.where(image: @bob_image).where.not(board: @bob_board)
  end

  test "a visitor can't reach anyone's data" do
    sign_out @alice

    get board_path(@alice_board)
    assert_redirected_to new_user_session_path
    get boards_path
    assert_redirected_to new_user_session_path
    get statistics_path
    assert_redirected_to new_user_session_path
    delete image_path(@alice_image)
    assert_redirected_to new_user_session_path

    assert Image.exists?(@alice_image.id)
  end
end

class ModelValidationsTest < ActiveSupport::TestCase
  include UserFactory

  setup do
    @original_verify = Image.verify_remote_image
    Image.verify_remote_image = false
    @user = create_user("owner@example.com")
    @other = create_user("other@example.com")
  end

  teardown { Image.verify_remote_image = @original_verify }

  def user_attributes(overrides = {})
    {
      email: "new@example.com", password: "123123", first_name: "New", last_name: "User",
      date_of_birth: Date.new(1990, 1, 1), gender: "Other"
    }.merge(overrides)
  end

  def build_board(owner = @user, overrides = {})
    owner.boards.new({ name: "Board", description: "Description" }.merge(overrides))
  end

  def build_image(owner = @user, overrides = {})
    owner.images.new({ name: "Image", url: "http://example.com/image.png" }.merge(overrides))
  end

  test "User with all the required details is valid" do
    assert User.new(user_attributes).valid?
  end

  test "User validates presence of first_name, last_name, date_of_birth and gender" do
    %i[first_name last_name date_of_birth gender].each do |field|
      user = User.new(user_attributes(field => nil))
      assert_not user.valid?, "expected #{field} to be required"
      assert user.errors[field].any?, "expected an error on #{field}"
    end
  end

  test "User validates presence of email and password" do
    assert_not User.new(user_attributes(email: nil)).valid?
    assert_not User.new(user_attributes(password: nil)).valid?
  end

  test "User validates format of email as a .com address" do
    user = User.new(user_attributes(email: "someone@example.org"))
    assert_not user.valid?
    assert_match(/valid \.com address/, user.errors[:email].first)

    assert_not User.new(user_attributes(email: "not-an-email")).valid?
    assert User.new(user_attributes(email: "someone@example.com")).valid?
  end

  test "User validates uniqueness of email, ignoring case" do
    user = User.new(user_attributes(email: "OWNER@EXAMPLE.COM"))
    assert_not user.valid?
    assert user.errors[:email].any?
  end

  test "User validates length of password between 6 and 128 characters" do
    assert_not User.new(user_attributes(password: "12345")).valid?
    assert User.new(user_attributes(password: "123456")).valid?
    assert User.new(user_attributes(password: "a" * 128)).valid?
    assert_not User.new(user_attributes(password: "a" * 129)).valid?
  end

  test "User validates inclusion of gender in the listed options" do
    user = User.new(user_attributes(gender: "Robot"))
    assert_not user.valid?
    assert_match(/Robot is not a valid gender/, user.errors[:gender].first)
    User::GENDERS.each { |gender| assert User.new(user_attributes(gender: gender)).valid? }
  end

  test "User validates inclusion of background_color in the listed options" do
    assert_not User.new(user_attributes(background_color: "blue")).valid?
    User::BACKGROUND_COLORS.each { |color| assert User.new(user_attributes(background_color: color)).valid? }
  end

  test "User validates inclusion of slide_interval in the listed options" do
    assert_not User.new(user_attributes(slide_interval: 7)).valid?
    User::SLIDE_INTERVALS.each { |seconds| assert User.new(user_attributes(slide_interval: seconds)).valid? }
  end

  test "User validates a minimum age of 13 years on date_of_birth" do
    too_young = User.new(user_attributes(date_of_birth: 13.years.ago.to_date + 1.day))
    assert_not too_young.valid?
    assert_match(/at least 13/, too_young.errors[:date_of_birth].first)

    assert User.new(user_attributes(date_of_birth: 13.years.ago.to_date)).valid?
  end

  test "User defaults to a white background and a 3 second interval" do
    user = User.new(user_attributes)
    assert_equal "white", user.background_color
    assert_equal 3, user.slide_interval
  end

  test "User full_name joins the first and last names" do
    assert_equal "Test User", @user.full_name
  end

  test "User agreements_accepted? is true only when both agreements are accepted" do
    assert_not @user.agreements_accepted?

    agreement = @user.create_agreement!(terms_conditions: true, privacy: false)
    assert_not @user.reload.agreements_accepted?

    agreement.update!(privacy: true)
    assert @user.reload.agreements_accepted?
  end

  test "Agreement belongs to a user" do
    assert_not Agreement.new.valid?
  end

  test "Agreement keeps an accepted field accepted" do
    agreement = @user.create_agreement!
    agreement.accept(terms_conditions: "1")
    agreement.accept(terms_conditions: "0", privacy: "1")

    assert agreement.reload.terms_conditions
    assert agreement.privacy
    assert agreement.complete?
  end

  test "Agreement is unique per user" do
    @user.create_agreement!

    assert_raises(ActiveRecord::RecordNotUnique) do
      Agreement.transaction(requires_new: true) { Agreement.create!(user: @user) }
    end
  end

  test "Contact belongs to a user" do
    assert_not Contact.new(message: "m" * 40).valid?
  end

  test "Contact copies full_name and email from the user on create" do
    contact = @user.contacts.create!(full_name: "Someone Else", email: "else@example.com", message: "m" * 40)

    assert_equal @user.full_name, contact.full_name
    assert_equal @user.email, contact.email
  end

  test "Contact validates presence of message, full_name and email" do
    assert_not @user.contacts.new(message: nil).valid?

    contact = @user.contacts.create!(message: "m" * 40)
    contact.full_name = nil
    assert_not contact.valid?
    assert contact.errors[:full_name].any?

    contact.reload.email = nil
    assert_not contact.valid?
    assert contact.errors[:email].any?
  end

  test "Contact validates format of email as a .com address" do
    contact = @user.contacts.create!(message: "m" * 40)
    contact.email = "someone@example.org"

    assert_not contact.valid?
    assert_match(/valid \.com address/, contact.errors[:email].first)
  end

  test "Contact validates length of message with a minimum of 40 characters" do
    short = @user.contacts.new(message: "m" * 39)
    assert_not short.valid?
    assert_match(/at least 40/, short.errors[:message].first)

    assert @user.contacts.new(message: "m" * 40).valid?
  end

  test "Contact allows a blank phone_number" do
    assert @user.contacts.new(message: "m" * 40, phone_number: nil).valid?
  end

  test "Board belongs to a user" do
    assert_not Board.new(name: "n", description: "d").valid?
  end

  test "Board validates presence of name and description" do
    assert_not build_board(@user, name: nil).valid?
    assert_not build_board(@user, description: nil).valid?
    assert build_board.valid?
  end

  test "Board validates uniqueness of name per user, ignoring case" do
    build_board(@user, name: "Trip").save!

    duplicate = build_board(@user, name: "TRIP")
    assert_not duplicate.valid?
    assert_match(/already used by one of your boards/, duplicate.errors[:name].first)

    assert build_board(@other, name: "Trip").valid?
  end

  test "Board uniqueness of name is only checked when the name changes" do
    build_board(@user, name: "Trip").save!
    legacy = build_board(@user, name: "trip")
    legacy.save!(validate: false)

    legacy.description = "edited"
    assert legacy.valid?

    legacy.name = "Trip"
    assert_not legacy.valid?
  end

  test "Board destroys its statistic and its image links but keeps the images and other boards" do
    board = build_board(@user, name: "b")
    board.save!
    other = build_board(@user, name: "o")
    other.save!
    image = build_image
    image.save!
    board.vlookup_board_images.create!(image: image)
    other.vlookup_board_images.create!(image: image)
    statistic = Statistic.create!(board: board, board_name: "b", board_num_images: 1)

    board.destroy

    assert_not Statistic.exists?(statistic.id)
    assert Image.exists?(image.id)
    assert Board.exists?(other.id)
    assert_equal [other.id], VlookupBoardImage.where(image: image).pluck(:board_id)
  end

  test "Image belongs to a user" do
    assert_not Image.new(name: "n", url: "http://example.com/a.png").valid?
  end

  test "Image validates presence of url and name" do
    assert_not build_image(@user, url: nil).valid?
    assert_not build_image(@user, name: nil).valid?
    assert build_image.valid?
  end

  test "Image validates uniqueness of url per user, ignoring case" do
    build_image(@user, url: "http://example.com/a.png", name: "First").save!

    duplicate = build_image(@user, url: "HTTP://EXAMPLE.COM/A.PNG", name: "Second")
    assert_not duplicate.valid?
    assert_match(/already one of your images/, duplicate.errors[:url].first)

    assert build_image(@other, url: "http://example.com/a.png", name: "First").valid?
  end

  test "Image validates uniqueness of name per user, ignoring case" do
    build_image(@user, url: "http://example.com/a.png", name: "Photo").save!

    duplicate = build_image(@user, url: "http://example.com/b.png", name: "PHOTO")
    assert_not duplicate.valid?
    assert_match(/already used by one of your images/, duplicate.errors[:name].first)

    assert build_image(@other, url: "http://example.com/b.png", name: "Photo").valid?
  end

  test "Image uniqueness of url and name is only checked when they change" do
    build_image(@user, url: "http://example.com/a.png", name: "Photo").save!
    legacy = build_image(@user, url: "http://example.com/A.png", name: "photo")
    legacy.save!(validate: false)

    legacy.name = "photo"
    legacy.url = "http://example.com/A.png"
    assert legacy.valid?
  end

  test "Image validates the url as an http or https link" do
    ["ftp://example.com/a.png", "/relative/a.png", "example.com/a.png", "javascript:alert(1)"].each do |url|
      image = build_image(@user, url: url)
      assert_not image.valid?, "expected #{url} to be rejected"
      assert_match(/web link/, image.errors[:url].first)
    end
  end

  test "Image validates the url as a link to an image" do
    page = build_image(@user, url: "http://example.com/article.html")
    assert_not page.valid?
    assert_match(/link to an image/, page.errors[:url].first)

    %w[a.jpg a.jpeg a.png a.gif a.webp photo-123].each do |file|
      assert build_image(@user, url: "http://example.com/#{file}", name: file).valid?, "expected #{file} to be accepted"
    end
  end

  test "Image destroys its board links but keeps the boards" do
    board = build_board
    board.save!
    image = build_image
    image.save!
    board.vlookup_board_images.create!(image: image)

    image.destroy

    assert Board.exists?(board.id)
    assert_empty board.reload.vlookup_board_images
  end

  test "Statistic belongs to a board" do
    assert_not Statistic.new(board_name: "n", board_num_images: 0).valid?
  end

  test "VlookupBoardImage belongs to a board and an image" do
    board = build_board
    board.save!
    image = build_image
    image.save!

    assert_not VlookupBoardImage.new(board: board).valid?
    assert_not VlookupBoardImage.new(image: image).valid?
    assert VlookupBoardImage.new(board: board, image: image).valid?
  end

  test "VlookupBoardImage assigns consecutive positions unless one is given" do
    board = build_board
    board.save!
    joins = 3.times.map do |i|
      image = build_image(@user, url: "http://example.com/#{i}.png", name: "i#{i}")
      image.save!
      board.vlookup_board_images.create!(image: image)
    end
    assert_equal [1, 2, 3], joins.map(&:position)

    extra = build_image(@user, url: "http://example.com/x.png", name: "x")
    extra.save!
    assert_equal 9, board.vlookup_board_images.create!(image: extra, position: 9).position
  end
end

class BoardDeletionTest < ActionDispatch::IntegrationTest
  include Devise::Test::IntegrationHelpers
  include UserFactory

  test "deleting a board that has a statistic removes both and redirects to the boards" do
    user = create_user("deleter@example.com")
    user.create_agreement!(terms_conditions: true, privacy: true)
    board = user.boards.create!(name: "To delete", description: "d")
    Statistic.create!(board: board, board_name: board.name, board_num_images: 0)
    sign_in user

    assert_difference [-> { Board.count }, -> { Statistic.count }], -1 do
      delete board_path(board)
    end
    assert_redirected_to boards_path
  end
end
