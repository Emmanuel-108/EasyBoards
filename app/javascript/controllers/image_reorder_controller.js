import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  static targets = ["item"]
  static values = { url: String }

  dragStart(event) {
    const item = event.currentTarget
    this.draggedItem = item
    event.dataTransfer.effectAllowed = "move"
    setTimeout(() => item.classList.add("dragging"), 0)
  }

  dragOver(event) {
    event.preventDefault()
    event.dataTransfer.dropEffect = "move"
    if (event.currentTarget !== this.draggedItem) {
      event.currentTarget.classList.add("drag-over")
    }
  }

  dragLeave(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      event.currentTarget.classList.remove("drag-over")
    }
  }

  drop(event) {
    event.preventDefault()
    const target = event.currentTarget
    target.classList.remove("drag-over")
    if (!this.draggedItem || target === this.draggedItem) return

    const items = this.itemTargets
    const fromIndex = items.indexOf(this.draggedItem)
    const toIndex = items.indexOf(target)

    if (fromIndex < toIndex) {
      target.after(this.draggedItem)
    } else {
      target.before(this.draggedItem)
    }

    this.updateSlideIndices()
    this.syncCarousel()
    this.saveOrder()
  }

  dragEnd(event) {
    event.currentTarget.classList.remove("dragging")
    this.itemTargets.forEach(item => item.classList.remove("drag-over"))
    this.draggedItem = null
  }

  updateSlideIndices() {
    this.itemTargets.forEach((item, index) => {
      const img = item.querySelector("img[data-slide-index]")
      if (img) img.dataset.slideIndex = index
    })
  }

  syncCarousel() {
    const inner = document.querySelector("#carouselModalInner .carousel-inner")
    if (!inner) return

    // Map image src → carousel slide element
    const slideMap = new Map()
    inner.querySelectorAll(".carousel-item").forEach(slide => {
      const src = slide.querySelector("img")?.src
      if (src) slideMap.set(src, slide)
    })

    // Re-append slides in the new thumbnail order
    this.itemTargets.forEach((item, index) => {
      const src = item.querySelector("img")?.src
      const slide = slideMap.get(src)
      if (!slide) return
      slide.classList.toggle("active", index === 0)
      inner.appendChild(slide)
    })

    // Sync indicator slide-to indices and active state
    document.querySelectorAll("#carouselModalInner .carousel-indicators button").forEach((btn, i) => {
      btn.dataset.bsSlideTo = i
      btn.classList.toggle("active", i === 0)
      if (i === 0) btn.setAttribute("aria-current", "true")
      else btn.removeAttribute("aria-current")
    })
  }

  async saveOrder() {
    const imageIds = this.itemTargets.map(item => item.dataset.imageId)
    await fetch(this.urlValue, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": document.querySelector('meta[name="csrf-token"]').content
      },
      body: JSON.stringify({ image_ids: imageIds })
    })
  }
}
