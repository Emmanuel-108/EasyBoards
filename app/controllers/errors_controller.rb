# Renders every 4xx/5xx response (set as config.exceptions_app, see application.rb).
class ErrorsController < ActionController::Base
  protect_from_forgery with: :null_session

  layout "error"

  MESSAGES = {
    400 => ["Bad request", "Something was wrong with that request, so we couldn't process it."],
    401 => ["Please log in", "You need to be logged in to see this page."],
    403 => ["Not allowed", "You don't have permission to see this page."],
    404 => ["Page not found", "The page you were looking for doesn't exist, or it has been moved."],
    405 => ["Method not allowed", "This page can't be used that way."],
    406 => ["Not acceptable", "We can't show this page in the format that was asked for."],
    409 => ["Conflict", "That conflicts with something that already exists."],
    410 => ["Gone", "This page is no longer available."],
    422 => ["Couldn't process that", "Your session may have expired, or the change was rejected. Go back, reload the page and try again."],
    429 => ["Too many requests", "You're going a bit fast. Wait a moment and try again."],
    500 => ["Something went wrong", "It's on our side, not yours. We've logged it. Please try again in a moment."],
    502 => ["Bad gateway", "We're having trouble reaching part of the service. Please try again in a moment."],
    503 => ["Back soon", "EasyBoards is temporarily unavailable. Please try again in a moment."]
  }.freeze

  helper_method :signed_in?

  def show
    @status = params[:code].to_i
    @title, @message = MESSAGES.fetch(@status)

    respond_to do |format|
      format.html { render status: @status }
      format.json { render json: { error: @title, message: @message, status: @status }, status: @status }
      format.any  { head @status }
    end
  end

  private

  def signed_in?
    return @signed_in if defined?(@signed_in)

    @signed_in = user_signed_in?
  rescue StandardError
    @signed_in = false
  end
end
