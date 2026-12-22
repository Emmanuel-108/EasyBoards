class ImagesController < ApplicationController
  def destroy
    @image = current_user.images.find(params[:id])
    @image.destroy
    redirect_to boards_path, status: :see_other
  end

  def create
    @image = current_user.images.new(image_params)

    if @image.save
      redirect_to boards_path, notice: "Image added successfully."
    else
      redirect_to boards_path, alert: "Image not added: #{@image.errors.full_messages.to_sentence}."
    end
  end

  private

  def image_params
    params.require(:image).permit(:url, :name)
  end
end
