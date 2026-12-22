require "test_helper"

class ErrorPagesTest < ActionDispatch::IntegrationTest
  include Devise::Test::IntegrationHelpers

  setup do
    @env = Rails.application.env_config
    @original = @env.slice("action_dispatch.show_exceptions", "action_dispatch.show_detailed_exceptions")
    @env["action_dispatch.show_exceptions"] = :all
    @env["action_dispatch.show_detailed_exceptions"] = false
  end

  teardown { @env.merge!(@original) }

  def sign_in_user
    user = User.create!(
      email: "errors@example.com", password: "123123", first_name: "Err", last_name: "Or",
      date_of_birth: 30.years.ago.to_date, gender: "Other"
    )
    user.create_agreement!(terms_conditions: true, privacy: true)
    sign_in user
    user
  end

  test "an unknown path is a themed 404 page, not a redirect to login" do
    get "/no/such/page"
    assert_response :not_found
    assert_select "h1", "Page not found"
    assert_select "a", text: "Go to the home page"
  end

  test "an unknown path asked for as JSON is a JSON 404" do
    get "/no/such/page", headers: { "Accept" => "application/json" }
    assert_response :not_found
    assert_equal 404, response.parsed_body["status"]
  end

  test "an unknown path with a non-HTML format gets an empty 404" do
    get "/missing.png"
    assert_response :not_found
    assert_empty response.body
  end

  test "each supported status renders its own page with the right status code" do
    static = [404, 422, 500]

    ErrorsController::MESSAGES.each do |code, (title, _message)|
      get "/#{code}.json"
      assert_response code, "expected #{code} as JSON"
      assert_equal title, response.parsed_body["error"]

      next if static.include?(code)

      get "/#{code}"
      assert_response code, "expected #{code} as HTML"
      assert_select "h1", title
    end
  end

  test "a board that isn't yours is a 404" do
    sign_in_user
    get "/boards/0"
    assert_response :not_found
    assert_select "a", text: "Back to my boards"
  end

  test "a missing required parameter is a 400" do
    user = sign_in_user
    board = user.boards.create!(name: "Mine", description: "Test board")
    patch "/boards/#{board.id}/images/reorder", as: :json
    assert_response :bad_request
  end

  test "an invalid record on save! is a 422, not a 500" do
    assert_equal :unprocessable_entity, ActionDispatch::ExceptionWrapper.rescue_responses["ActiveRecord::RecordInvalid"]
  end

  test "an unexpected exception is a themed 500 page" do
    sign_in_user
    original = BoardsController.instance_method(:index)
    BoardsController.define_method(:index) { raise "boom" }

    get "/boards"
    assert_response :internal_server_error
    assert_select "h1", "Something went wrong"
    assert_select "a", text: "Try again"
  ensure
    BoardsController.define_method(:index, original) if original
  end

  test "unknown codes are not routable" do
    get "/418"
    assert_response :not_found
  end
end
