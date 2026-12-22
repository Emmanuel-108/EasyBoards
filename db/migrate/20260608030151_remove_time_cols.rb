class RemoveTimeCols < ActiveRecord::Migration[7.1]
  def change
    remove_column :boards, :total_time, :integer
    remove_column :statistics, :board_total_time, :integer
  end
end
