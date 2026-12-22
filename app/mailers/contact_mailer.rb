class ContactMailer < ApplicationMailer
  # Sample admin address; override with CONTACT_ADMIN_EMAIL in real environments.
  ADMIN_EMAIL = ENV.fetch("CONTACT_ADMIN_EMAIL", "admin@email.com")

  def new_contact(contact)
    @contact = contact

    mail(
      to: ADMIN_EMAIL,
      reply_to: contact.email,
      subject: "New contact message from #{contact.full_name}"
    )
  end
end
