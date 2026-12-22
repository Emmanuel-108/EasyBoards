class PagesController < ApplicationController
  skip_before_action :authenticate_user!, only: [ :tutorial ]

  # def home
  # end

  def tutorial
  end
end
