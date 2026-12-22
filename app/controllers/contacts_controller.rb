class ContactsController < ApplicationController
  def new
    @contact = Contact.new(full_name: current_user.full_name, email: current_user.email)
  end

  def create
    @contact = current_user.contacts.build(contact_params)

    if @contact.save
      ContactMailer.new_contact(@contact).deliver_later
      redirect_to boards_path, notice: "Your message was successfully sent! ✉️"
    else
      render :new, status: :unprocessable_entity
    end
  end

  private

  # full_name and email are intentionally not permitted: they come from the user.
  def contact_params
    params.require(:contact).permit(:phone_number, :message)
  end
end
