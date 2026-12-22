import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  static targets = ["submitBtn", "collapse"]

  connect() {
    this.collapseTarget.addEventListener("show.bs.collapse", () => {
      this.submitBtnTarget.classList.remove("d-none")
    })
    this.collapseTarget.addEventListener("hide.bs.collapse", () => {
      this.submitBtnTarget.classList.add("d-none")
    })
  }
}
