class Image < ApplicationRecord
  belongs_to :user
  has_many :vlookup_board_images, dependent: :destroy
  has_many :boards, through: :vlookup_board_images

  class_attribute :verify_remote_image, default: true

  before_validation :resize_url, if: -> { verify_remote_image && will_save_change_to_url? }

  validates :url, :name, presence: true
  validates :url, uniqueness: { scope: :user_id, case_sensitive: false, message: "is already one of your images" },
                  if: :will_save_change_to_url?
  validates :name, uniqueness: { scope: :user_id, case_sensitive: false, message: "is already used by one of your images" },
                   if: :will_save_change_to_name?
  validates :url, image_url: true

  private

  def resize_url
    self.url = ImageResizer.call(url)
  end
end
