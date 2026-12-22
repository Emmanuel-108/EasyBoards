import { Application } from "@hotwired/stimulus"

const application = Application.start()

// Stimulus development
application.debug = false
window.Stimulus   = application

export { application }
