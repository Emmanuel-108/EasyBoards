const { expect } = require("@playwright/test");

let counter = 0;

function unique(label) {
  counter += 1;
  return `${label} ${Date.now()}-${counter}-${Math.floor(Math.random() * 1e6)}`;
}

function slug(name) {
  return encodeURIComponent(name.replace(/\s/g, "-"));
}

async function createImage(page, baseURL, label = "Db image") {
  const name = unique(label);
  const response = await page.request.post("/images", {
    form: { "image[url]": `${baseURL}/${slug(name)}.png`, "image[name]": name },
    maxRedirects: 0,
  });
  expect(response.status()).toBe(302);
  await page.goto("/boards");
  const id = await page.locator(".draggable-image", { hasText: name }).getAttribute("data-image-id");
  return { id: Number(id), name };
}

async function createBoard(page, cover, { name = unique("Db board"), description = "Created for a database scenario" } = {}) {
  const response = await page.request.post("/boards", {
    form: { "board[name]": name, "board[description]": description, cover_image_id: String(cover.id) },
    maxRedirects: 0,
  });
  expect(response.status()).toBe(302);
  await page.goto("/boards");
  const href = await page.getByRole("link", { name, exact: true }).first().getAttribute("href");
  return { id: Number(href.split("/").pop()), name, description };
}

async function addImage(page, board, image) {
  const response = await page.request.post(`/boards/${board.id}/images`, { data: { image_id: image.id } });
  expect(response.ok()).toBe(true);
}

async function boardImageIds(page, board) {
  await page.goto(`/boards/${board.id}`);
  return page.locator(".board-image-trigger").evaluateAll((nodes) => nodes.map((n) => n.closest("[data-image-id]")?.dataset.imageId).filter(Boolean).map(Number));
}

async function boardImageNames(page, board) {
  await page.goto(`/boards/${board.id}`);
  return page.locator(".board-image-trigger").evaluateAll((nodes) => nodes.map((n) => n.getAttribute("alt")));
}

async function boardWithImages(page, baseURL, count) {
  const images = [];
  for (let i = 0; i < count; i++) images.push(await createImage(page, baseURL, `Pic ${i + 1}`));
  const board = await createBoard(page, images[0]);
  for (const image of images.slice(1)) await addImage(page, board, image);
  return { board, images };
}

const pictureSvg = (label) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#4a6fa5"/><text x="20" y="150" font-size="32" fill="white">${label}</text></svg>`;

async function stubPictures(context) {
  await context.route("**/*.png", (route) => {
    const label = decodeURIComponent(new URL(route.request().url()).pathname.split("/").pop()).slice(0, 20);
    return route.fulfill({ status: 200, contentType: "image/svg+xml", body: pictureSvg(label) });
  });
}

async function addCsrfMeta(context) {
  await context.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      if (document.querySelector('meta[name="csrf-token"]')) return;
      const meta = document.createElement("meta");
      meta.name = "csrf-token";
      meta.content = "e2e";
      document.head.appendChild(meta);
    });
  });
}

module.exports = { addCsrfMeta, unique, createImage, createBoard, addImage, boardImageIds, boardImageNames, boardWithImages, stubPictures };
