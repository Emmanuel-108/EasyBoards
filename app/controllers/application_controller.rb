class ApplicationController < ActionController::Base
  before_action :authenticate_user!
  before_action :require_accepted_agreements
  before_action :configure_permitted_parameters, if: :devise_controller?

  private

  def configure_permitted_parameters
    devise_parameter_sanitizer.permit(:sign_up, keys: [:first_name, :last_name, :date_of_birth, :gender])
  end

  # Logged-in users must accept the Terms and Privacy Statement before using the app.
  # Devise pages (log in, log out, account) stay reachable.
  def require_accepted_agreements
    return if devise_controller? || !user_signed_in? || current_user.agreements_accepted?

    redirect_to agreements_path, alert: "Please accept the Terms and Conditions and the Privacy Statement to continue."
  end
end
