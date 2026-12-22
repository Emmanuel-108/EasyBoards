import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  static targets = ["prev", "next"]

  keydown(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    if (event.defaultPrevented || event.target.closest("input, textarea, select, [contenteditable]")) return

    if (event.key === "ArrowLeft") this.prevTarget.click()
    else if (event.key === "ArrowRight") this.nextTarget.click()
    else return

    event.preventDefault()
  }
}
