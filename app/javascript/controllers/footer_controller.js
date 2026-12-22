import { Controller } from "@hotwired/stimulus"

// Fills in the copyright year. connect() re-fires on every Turbo visit
// (unlike a plain script, which only runs once on the real page load), so
// the footer stays correct after navigating instead of only after a refresh.
export default class extends Controller {
  static targets = ["year"]

  connect() {
    this.yearTarget.textContent = new Date().getFullYear()
  }
}
