class VlookupBoardImage < ApplicationRecord
  belongs_to :board
  belongs_to :image

  before_create :set_position

  private

  def set_position
    self.position ||= self.class.where(board: board).maximum(:position).to_i + 1
  end
end
