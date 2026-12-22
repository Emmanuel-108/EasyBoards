class StatisticsController < ApplicationController

  def index
    @sort      = params[:sort].presence_in(%w[name created_at images_count archived]) || "created_at"
    @direction = params[:direction] == "desc" ? "desc" : "asc"
    @boards    = sorted_boards
    @creation_rank = creation_rank_map
  end

  private

  def sorted_boards
    base = current_user.boards.eager_load(:images)
    if @sort == "images_count"
      boards = base.order("boards.created_at asc").to_a
      boards.sort_by! { |b| b.images.size }
      @direction == "desc" ? boards.reverse : boards
    else
      base.order("boards.#{@sort} #{@direction}")
    end
  end

  def creation_rank_map
    ids = current_user.boards.order("created_at asc").pluck(:id)
    ids.each_with_index.to_h { |id, i| [id, i + 1] }
  end

end
