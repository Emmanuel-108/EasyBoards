class BoardImagesController < ApplicationController
  before_action :set_board

  def create
    @image = current_user.images.find(params[:image_id])

    if @board.images.include?(@image)
      render json: { message: "\"#{@image.name}\" is already in #{@board.name}." }, status: :conflict
    else
      @board.vlookup_board_images.create!(image: @image)
      # The board's cover is its first image, so the list's miniature can update without a reload.
      render json: { cover_url: @board.vlookup_board_images.order(:position).first&.image&.url }
    end
  end

  def reorder
    image_ids = params.require(:image_ids).map(&:to_i) # missing -> 400, not a 500
    image_ids.each_with_index do |image_id, index|
      @board.vlookup_board_images.find_by(image_id: image_id)&.update!(position: index + 1)
    end
    head :ok
  end

  def destroy
    @board.vlookup_board_images.find_by(image_id: params[:id])&.destroy
    head :ok
  end

  private

  def set_board
    @board = current_user.boards.find(params[:board_id])
  end
end
