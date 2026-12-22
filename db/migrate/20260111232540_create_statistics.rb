class CreateStatistics < ActiveRecord::Migration[7.1]
  def change
    create_table :statistics do |t|
      t.string :board_name
      t.integer :board_total_time
      t.integer :board_num_images
      t.references :board, null: false, foreign_key: true

      t.timestamps
    end
  end
end
