require "test_helper"

class PasswordResetTest < ActionDispatch::IntegrationTest
  setup do
    @user = User.create!(
      email: "reset-#{SecureRandom.hex(3)}@example.com",
      password: "password123",
      first_name: "Reset",
      last_name: "Tester",
      date_of_birth: Date.new(1990, 1, 1),
      gender: "Other"
    )
    ActionMailer::Base.deliveries.clear
  end

  test "Password reset sends the instructions with a token link to a registered email" do
    post user_password_path, params: { user: { email: @user.email } }
    assert_redirected_to new_user_session_path
    mail = ActionMailer::Base.deliveries.last
    assert_equal [@user.email], mail.to
    assert_match(/reset_password_token=/, mail.body.to_s)
  end

  test "Password reset sends nothing and shows an error for an unknown email" do
    post user_password_path, params: { user: { email: "nobody-#{SecureRandom.hex(3)}@example.com" } }
    assert_response :unprocessable_entity
    assert_empty ActionMailer::Base.deliveries
  end

  test "Password reset sends nothing for an empty email" do
    post user_password_path, params: { user: { email: "" } }
    assert_response :unprocessable_entity
    assert_empty ActionMailer::Base.deliveries
  end

  test "Password reset changes the password with the emailed token" do
    post user_password_path, params: { user: { email: @user.email } }
    token = ActionMailer::Base.deliveries.last.body.to_s[/reset_password_token=([^"&\s]+)/, 1]
    put user_password_path, params: { user: { reset_password_token: token, password: "newsecret123", password_confirmation: "newsecret123" } }
    assert @user.reload.valid_password?("newsecret123")
    assert_not @user.valid_password?("password123")
  end

  test "Password reset refuses a bad token and leaves the password unchanged" do
    put user_password_path, params: { user: { reset_password_token: "bad", password: "newsecret123", password_confirmation: "newsecret123" } }
    assert_response :unprocessable_entity
    assert @user.reload.valid_password?("password123")
  end

  test "Password reset refuses a mismatched confirmation and a short password" do
    post user_password_path, params: { user: { email: @user.email } }
    token = ActionMailer::Base.deliveries.last.body.to_s[/reset_password_token=([^"&\s]+)/, 1]
    put user_password_path, params: { user: { reset_password_token: token, password: "newsecret123", password_confirmation: "other" } }
    assert_response :unprocessable_entity
    put user_password_path, params: { user: { reset_password_token: token, password: "123", password_confirmation: "123" } }
    assert_response :unprocessable_entity
    assert @user.reload.valid_password?("password123")
  end
end
