class AddSettingsToUsers < ActiveRecord::Migration[7.1]
  def change
    add_column :users, :background_color, :string, null: false, default: "white"
    add_column :users, :slide_interval, :integer, null: false, default: 3
  end
end
