import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  static targets = ["imageSelect", "urlInput", "newImageFields"]

  selectImage() {
    if (this.imageSelectTarget.value) {
      this.urlInputTarget.value = ""
      this.urlInputTarget.nextElementSibling.value = ""
    }
  }

  typeUrl() {
    if (this.hasImageSelectTarget) {
      this.imageSelectTarget.value = ""
    }
  }
}
