import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  static targets = ["carousel", "content", "grid", "empty", "autoplayBtn", "fullscreenBtn"]
  static values  = { boardId: Number, reorderUrl: String }

  connect() {
    const modal = document.getElementById("carouselModal")
    if (!modal) return

    this._keydown = (event) => {
      if (!this.hasCarouselTarget) return
      const c = window.bootstrap.Carousel.getOrCreateInstance(this.carouselTarget)
      if (event.key === "ArrowRight") { event.preventDefault(); c.next() }
      else if (event.key === "ArrowLeft") { event.preventDefault(); c.prev() }
      else if (event.ctrlKey || event.metaKey || event.altKey) return
      else if (event.key === " ") { event.preventDefault(); if (!event.repeat) this.toggleAutoplay() }
      else if (event.key.toLowerCase() === "e") { event.preventDefault(); if (!event.repeat) this.toggleFullscreen() }
    }

    this._keyup = (event) => { if (event.key === " ") event.preventDefault() }

    modal.addEventListener("show.bs.modal", () => {
      this.contentTarget.classList.add("blurred")
      document.addEventListener("keydown", this._keydown)
      document.addEventListener("keyup", this._keyup)
    })
    modal.addEventListener("hidden.bs.modal", () => {
      this.contentTarget.classList.remove("blurred")
      document.removeEventListener("keydown", this._keydown)
      document.removeEventListener("keyup", this._keyup)
      if (this._autoplaying) this._stopAutoplay()
      if (document.fullscreenElement) document.exitFullscreen()
    })

    this._fullscreenChange = () => {
      if (!document.fullscreenElement && this.hasFullscreenBtnTarget) {
        this.fullscreenBtnTarget.innerHTML = '<i class="fa-solid fa-expand"></i>'
      }
    }
    document.addEventListener("fullscreenchange", this._fullscreenChange)
  }

  disconnect() {
    document.removeEventListener("fullscreenchange", this._fullscreenChange)
  }

  openAt(event) {
    const index = parseInt(event.currentTarget.dataset.slideIndex)
    const c = window.bootstrap.Carousel.getOrCreateInstance(this.carouselTarget, { ride: false, interval: false })
    c.to(index)
  }

  // ── Full screen ────────────────────────────────────────────────────────────

  toggleFullscreen() {
    const el = document.querySelector("#carouselModal .modal-content")
    if (!document.fullscreenElement) {
      el.requestFullscreen()
      this.fullscreenBtnTarget.innerHTML = '<i class="fa-solid fa-compress"></i>'
    } else {
      document.exitFullscreen()
      this.fullscreenBtnTarget.innerHTML = '<i class="fa-solid fa-expand"></i>'
    }
  }

  // ── Auto-play ──────────────────────────────────────────────────────────────

  // Slide interval (ms) from the user's settings, rendered on the carousel
  get intervalMs() {
    return Number(this.carouselTarget.dataset.bsInterval)
  }

  toggleAutoplay() {
    this._autoplaying ? this._stopAutoplay() : this._startAutoplay()
  }

  _startAutoplay() {
    window.bootstrap.Carousel.getInstance(this.carouselTarget)?.dispose()
    const c = new window.bootstrap.Carousel(this.carouselTarget, { interval: this.intervalMs, ride: "carousel" })
    c.cycle()
    this._autoplaying = true
    this.autoplayBtnTarget.innerHTML = '<i class="fa-solid fa-pause"></i>'
    this.autoplayBtnTarget.classList.add("active")
  }

  _stopAutoplay() {
    window.bootstrap.Carousel.getInstance(this.carouselTarget)?.pause()
    window.bootstrap.Carousel.getInstance(this.carouselTarget)?.dispose()
    new window.bootstrap.Carousel(this.carouselTarget, { interval: this.intervalMs, ride: false })
    this._autoplaying = false
    this.autoplayBtnTarget.innerHTML = '<i class="fa-solid fa-play"></i>'
    this.autoplayBtnTarget.classList.remove("active")
  }

  // ── Reorder ────────────────────────────────────────────────────────────────

  moveForward() { this._shiftCurrent(1)  }
  moveBack()    { this._shiftCurrent(-1) }

  _shiftCurrent(direction) {
    const slides = Array.from(this.carouselTarget.querySelectorAll(".carousel-item"))
    const currentIdx = slides.findIndex(s => s.classList.contains("active"))
    const targetIdx  = currentIdx + direction
    if (targetIdx < 0 || targetIdx >= slides.length) return

    const current  = slides[currentIdx]
    const adjacent = slides[targetIdx]

    direction === 1 ? adjacent.after(current) : adjacent.before(current)
    this._syncIndicators()

    this._swapDomElements(
      document.querySelector(`[data-image-reorder-target="item"][data-image-id="${current.dataset.imageId}"]`),
      document.querySelector(`[data-image-reorder-target="item"][data-image-id="${adjacent.dataset.imageId}"]`)
    )
    this._updateThumbIndices()
    this._saveOrder()
  }

  // ── Delete ─────────────────────────────────────────────────────────────────

  async removeFromBoard() {
    const slides     = Array.from(this.carouselTarget.querySelectorAll(".carousel-item"))
    const currentIdx = slides.findIndex(s => s.classList.contains("active"))
    const current    = slides[currentIdx]
    const imageId    = current.dataset.imageId

    const response = await fetch(`/boards/${this.boardIdValue}/images/${imageId}`, {
      method: "DELETE",
      headers: { "X-CSRF-Token": document.querySelector('meta[name="csrf-token"]').content }
    })
    if (!response.ok) return

    document.querySelectorAll("#carouselModalInner .carousel-indicators button")[currentIdx]?.remove()

    if (slides.length === 1) {
      window.bootstrap.Modal.getInstance(document.getElementById("carouselModal"))?.hide()
      current.remove()
    } else {
      const nextIdx = currentIdx < slides.length - 1 ? currentIdx + 1 : currentIdx - 1
      slides.forEach((s, i) => s.classList.toggle("active", i === nextIdx))
      current.remove()
      this._syncIndicators()
    }

    document.querySelector(`[data-image-reorder-target="item"][data-image-id="${imageId}"]`)?.remove()
    this._updateThumbIndices()
    this._showEmptyStateIfNeeded()
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  _showEmptyStateIfNeeded() {
    if (!this.hasGridTarget || !this.hasEmptyTarget) return
    if (this.gridTarget.querySelector('[data-image-reorder-target="item"]')) return

    this.gridTarget.hidden = true
    this.emptyTarget.hidden = false
  }

  _syncIndicators() {
    const slides    = Array.from(this.carouselTarget.querySelectorAll(".carousel-item"))
    const activeIdx = slides.findIndex(s => s.classList.contains("active"))
    document.querySelectorAll("#carouselModalInner .carousel-indicators button").forEach((btn, i) => {
      btn.dataset.bsSlideTo = i
      btn.classList.toggle("active", i === activeIdx)
      if (i === activeIdx) btn.setAttribute("aria-current", "true")
      else btn.removeAttribute("aria-current")
    })
  }

  // Correctly swaps two DOM elements regardless of adjacency
  _swapDomElements(a, b) {
    if (!a || !b) return
    const aSibling = a.nextSibling === b ? a : a.nextSibling
    b.parentNode.insertBefore(a, b)
    a.parentNode.insertBefore(b, aSibling)
  }

  _updateThumbIndices() {
    document.querySelectorAll("[data-image-reorder-target='item']").forEach((item, i) => {
      const img = item.querySelector("img[data-slide-index]")
      if (img) img.dataset.slideIndex = i
    })
  }

  async _saveOrder() {
    const imageIds = Array.from(document.querySelectorAll("[data-image-reorder-target='item']"))
      .map(item => item.dataset.imageId)
    await fetch(this.reorderUrlValue, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": document.querySelector('meta[name="csrf-token"]').content
      },
      body: JSON.stringify({ image_ids: imageIds })
    })
  }
}
