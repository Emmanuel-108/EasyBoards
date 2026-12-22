class CreateVlookupBoardImages < ActiveRecord::Migration[7.1]
  def change
    create_table :vlookup_board_images do |t|
      t.references :board, null: false, foreign_key: true
      t.references :image, null: false, foreign_key: true

      t.timestamps
    end
  end
end
