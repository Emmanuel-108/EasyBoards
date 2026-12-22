class Contact < ApplicationRecord
  belongs_to :user

  before_validation :copy_user_details, on: :create

  validates :full_name, :email, :message, presence: true
  validates :email, format: { with: /\A.*@.*\.com\z/, message: "must be a valid .com address" }
  validates :message, length: { minimum: 40, message: "must be at least 40 characters long" }

  private

  def copy_user_details
    return unless user

    self.full_name = user.full_name
    self.email = user.email
  end
end
