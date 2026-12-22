require "test_helper"

class BoardTest < ActiveSupport::TestCase
  setup do
    @user = User.create!(email: "b@x.com", password: "123123", first_name: "A", last_name: "B",
                         date_of_birth: "2000-01-01", gender: "Other")
    @user.boards.create!(name: "Trip", description: "d")
  end

  test "rejects a repeated board name for the same user, ignoring case" do
    board = @user.boards.new(name: "trip", description: "d")
    assert_not board.valid?
    assert_match(/already used/, board.errors[:name].first)
  end

  test "another user may reuse a board name" do
    other = User.create!(email: "c@x.com", password: "123123", first_name: "C", last_name: "D",
                         date_of_birth: "2000-01-01", gender: "Other")
    assert other.boards.new(name: "Trip", description: "d").valid?
  end

  test "an existing board can be edited without tripping the name rule" do
    board = @user.boards.first
    board.description = "changed"
    assert board.valid?
  end
end
