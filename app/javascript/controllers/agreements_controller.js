import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  toggle(event) {
    const button = event.currentTarget
    const field = button.dataset.field
    const input = this.element.querySelector(`input[name="agreement[${field}]"]`)

    const agreed = input.value !== "true"
    input.value = agreed ? "true" : "false"

    button.setAttribute("aria-pressed", agreed)
    button.classList.toggle("agreed", agreed)
    button.querySelector("i").className = agreed ? "fa-solid fa-square-check" : "fa-regular fa-square"
  }
}
