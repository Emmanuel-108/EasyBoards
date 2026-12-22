class AddUserToImages < ActiveRecord::Migration[7.1]
  def change
    add_reference :images, :user, null: true, foreign_key: true
  end
end
