class RemoveImageUrlFromBoards < ActiveRecord::Migration[7.1]
  def change
    remove_column :boards, :image_url, :string
  end
end
