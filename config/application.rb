require_relative "boot"

require "rails/all"

Bundler.require(*Rails.groups)

module EasyBoards
  class Application < Rails::Application
    config.action_controller.raise_on_missing_callback_actions = false if Rails.version >= "7.1.0"
    config.generators do |generate|
      generate.assets false
      generate.helper false
      generate.test_framework :test_unit, fixture: false
    end
    # Initialize configuration defaults for originally generated Rails version.
    config.load_defaults 7.1

    # Every 4xx/5xx is rendered by ErrorsController (routes: /400 ... /503)
    # instead of the static files in public/, which stay only as a last resort.
    config.exceptions_app = routes

    # A failed save!/update! is the request's fault, not a crash: 422, not 500.
    config.action_dispatch.rescue_responses.merge!(
      "ActiveRecord::RecordInvalid"  => :unprocessable_entity,
      "ActiveRecord::RecordNotSaved" => :unprocessable_entity
    )

    config.autoload_lib(ignore: %w(assets tasks))

    # config.time_zone = "Central Time (US & Canada)"
    # config.eager_load_paths << Rails.root.join("extras")
  end
end
