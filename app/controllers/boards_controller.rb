class BoardsController < ApplicationController
  before_action :set_board, only: [:show, :edit, :update, :destroy, :archive, :unarchive]

  def index
    @images = current_user.images.order(id: :desc)
    @boards = current_user.boards.where(archived: false).order(id: :desc).eager_load(vlookup_board_images: :image)
  end

  def archived
    @boards = current_user.boards.where(archived: true).order(id: :desc).eager_load(vlookup_board_images: :image)
  end

  def archive
    @board.update!(archived: true)
    redirect_to boards_path
  end

  def unarchive
    @board.update!(archived: false)
    redirect_to archived_boards_path
  end

  def show
  end

  def new
    @board = current_user.boards.new
    @user_images = current_user.images
  end

  def create
    @board = current_user.boards.new(board_params)

    if cover_missing?
      @board.errors.add(:base, "A cover image is required")
      @user_images = current_user.images
      render :new, status: :unprocessable_entity
      return
    end

    if new_cover_invalid?
      @user_images = current_user.images
      render :new, status: :unprocessable_entity
      return
    end

    if @board.save
      attach_cover(@board)
      redirect_to boards_path
    else
      @user_images = current_user.images
      render :new, status: :unprocessable_entity
    end
  end

  def edit
    @user_images = current_user.images
  end

  def update
    @board.assign_attributes(board_params)

    if new_cover_invalid?
      @user_images = current_user.images
      render :edit, status: :unprocessable_entity
      return
    end

    if @board.save
      attach_cover(@board) unless cover_missing?
      redirect_to board_path(@board)
    else
      @user_images = current_user.images
      render :edit, status: :unprocessable_entity
    end
  end

  def destroy
    @board.destroy
    redirect_to boards_path, status: :see_other
  end

  private

  def set_board
    @board = current_user.boards.find(params[:id])
  end

  def board_params
    params.require(:board).permit(:name, :description, :archived)
  end

  def cover_missing?
    params[:cover_image_id].blank? && params[:cover_image_url].blank?
  end

  # A pasted cover URL becomes an Image, so it has to pass the same checks as one
  # added from the sidebar. Runs before the board is saved so nothing is half-created.
  def new_cover_invalid?
    return false if params[:cover_image_id].present? || params[:cover_image_url].blank?

    @new_cover = current_user.images.new(
      url: params[:cover_image_url],
      name: params[:cover_image_name].presence || "Cover image"
    )
    return false if @new_cover.valid?

    @new_cover.errors.full_messages.each { |message| @board.errors.add(:base, message) }
    true
  end

  def attach_cover(board)
    cover = if params[:cover_image_id].present?
      current_user.images.find_by(id: params[:cover_image_id])
    elsif params[:cover_image_url].present?
      @new_cover.save!(validate: false)
      @new_cover
    end
    return unless cover

    first_join = board.vlookup_board_images.order(:id).first
    if first_join
      old_image = first_join.image
      return if old_image == cover
      first_join.update!(image: cover)
      board.vlookup_board_images.where(image: cover).where.not(id: first_join.id).destroy_all
    else
      board.vlookup_board_images.create!(image: cover)
    end
  end
end
