class CreateBoards < ActiveRecord::Migration[7.1]
  def change
    create_table :boards do |t|
      t.string :name
      t.text :description
      t.string :image_url
      t.integer :total_time
      t.boolean :archived, default: false, null: false
      t.references :user, null: false, foreign_key: true

      t.timestamps
    end
  end
end
