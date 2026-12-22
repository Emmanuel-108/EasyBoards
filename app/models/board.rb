class Board < ApplicationRecord
  belongs_to :user
  has_one :statistic, dependent: :destroy
  has_many :vlookup_board_images, dependent: :destroy
  has_many :images, -> { order("vlookup_board_images.position ASC") }, through: :vlookup_board_images

  validates :name, :description, presence: true
  validates :name, uniqueness: { scope: :user_id, case_sensitive: false, message: "is already used by one of your boards" },
                   if: :will_save_change_to_name?

  def cover_image
    vlookup_board_images.min_by(&:position)&.image
  end
end
