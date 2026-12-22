Rails.application.routes.draw do
  devise_for :users
  root to: "pages#tutorial"

  get 'tutorial', to: "pages#tutorial"

  get "up" => "rails/health#show", as: :rails_health_check

  resources :boards do
    collection do
      get :archived
    end
    member do
      patch :archive
      patch :unarchive
    end
    resources :images, only: [:create, :destroy], controller: "board_images" do
      collection do
        patch :reorder
      end
    end
  end

  resources :statistics, only: [:index]
  resources :images, only: [:create, :destroy]

  resources :profiles, only: [:edit, :update]
  resources :contacts, only: [:new, :create]
  resource :settings, only: [:show, :update]
  resource :agreements, only: [:show, :update]

  # Rendered by config.exceptions_app (see application.rb); also reachable
  # directly, which is handy for previewing the pages.
  match "/:code", to: "errors#show", via: :all,
        constraints: { code: /400|401|403|404|405|406|409|410|422|429|500|502|503/ }
end
