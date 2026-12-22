class AddPositionToVlookupBoardImages < ActiveRecord::Migration[7.1]
  def change
    add_column :vlookup_board_images, :position, :integer

    # Backfill existing rows with sequential positions per board
    VlookupBoardImage.order(:id).group_by(&:board_id).each_value do |joins|
      joins.each_with_index { |j, i| j.update_column(:position, i + 1) }
    end
  end
end
