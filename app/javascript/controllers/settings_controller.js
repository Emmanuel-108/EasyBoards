import { Controller } from "@hotwired/stimulus"

// Previews the background color while the user toggles it. Nothing is saved
// here: the choice is only persisted when the form is submitted with Apply.
export default class extends Controller {
  previewBackground(event) {
    const color = event.currentTarget.value
    document.body.classList.remove("app-background-white", "app-background-lightgray")
    document.body.classList.add(`app-background-${color}`)
  }
}
