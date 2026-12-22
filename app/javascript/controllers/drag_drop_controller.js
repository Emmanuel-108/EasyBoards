import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  static targets = ["alertContainer"]

  dragStart(event) {
    event.dataTransfer.setData("image_id", event.currentTarget.dataset.imageId)
    event.dataTransfer.effectAllowed = "copy"
  }

  dragOver(event) {
    event.preventDefault()
    event.dataTransfer.dropEffect = "copy"
  }

  dragEnter(event) {
    event.currentTarget.classList.add("drag-over")
  }

  dragLeave(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      event.currentTarget.classList.remove("drag-over")
    }
  }

  async drop(event) {
    event.preventDefault()
    event.currentTarget.classList.remove("drag-over")

    const card    = event.currentTarget
    const imageId = event.dataTransfer.getData("image_id")
    const boardId = card.dataset.boardId

    const response = await fetch(`/boards/${boardId}/images`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": document.querySelector('meta[name="csrf-token"]').content
      },
      body: JSON.stringify({ image_id: imageId })
    })

    if (response.status === 409) {
      const { message } = await response.json()
      this.showAlert(message)
    } else if (response.ok) {
      const { cover_url } = await response.json()
      if (cover_url) card.style.backgroundImage = `url(${JSON.stringify(cover_url)})`
    } else {
      // 404 (image or board gone), 5xx, expired session... don't fail silently.
      this.showAlert("Couldn't add the image to the board. Please reload the page and try again.")
    }
  }

  showAlert(message) {
    this.alertContainerTarget.innerHTML = `
      <div class="alert alert-warning alert-dismissible fade show" role="alert">
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
      </div>
    `
    setTimeout(() => { this.alertContainerTarget.innerHTML = "" }, 4000)
  }
}
