import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  show(event) {
    event.preventDefault()

    if (this.element.querySelector(".coming-soon-popup")) return

    const popup = document.createElement("div")
    popup.className = "coming-soon-popup"
    popup.textContent = "Coming soon!"
    this.element.appendChild(popup)

    requestAnimationFrame(() => popup.classList.add("show"))

    setTimeout(() => {
      popup.classList.remove("show")
      popup.addEventListener("transitionend", () => popup.remove(), { once: true })
    }, 1800)
  }
}
