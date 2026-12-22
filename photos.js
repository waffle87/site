// Renders photos.html from photos.json (written by generate_photos.py).
// Current folder comes from ?folder=a/b, so folders are linkable and
// browser back button works.

const canvas = document.getElementById("canvas");
const world = document.getElementById("world");
const messageBox = document.getElementById("canvas-message");
const breadcrumb = document.getElementById("breadcrumb");
const overlay = document.getElementById("lightbox");
const overlayImg = overlay.querySelector("img");
const overlayCaption = document.getElementById("lightbox-caption");

const MAX_SCALE = 3;

let view = { scale: 1, tx: 0, ty: 0 };
let worldSize = { width: 0, height: 0 };
let fitScale = 1;
let suppressClick = false;

function encodePath(segments) {
  return segments.map(encodeURIComponent).join("/");
}

function folderHref(segments) {
  if (segments.length === 0) return "photos.html";
  return "photos.html?folder=" + encodePath(segments);
}

function countImages(node) {
  let total = node.images.length;
  for (const child of Object.values(node.folders)) {
    total += countImages(child);
  }
  return total;
}

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function currentSegments() {
  const folder = new URLSearchParams(window.location.search).get("folder");
  if (!folder) return [];
  return folder.split("/").filter((segment) => segment !== "");
}

function resolveFolder(tree, segments) {
  let node = tree;
  for (const segment of segments) {
    if (!Object.prototype.hasOwnProperty.call(node.folders, segment)) {
      return null;
    }
    node = node.folders[segment];
  }
  return node;
}

// --- Lightbox ---------------------------------------------------------------

function closeLightbox() {
  overlay.classList.remove("active");
  overlayImg.src = "";
  overlayCaption.textContent = "";
}

function openLightbox(src, filename) {
  overlayImg.src = src;
  overlayImg.alt = filename;
  overlayCaption.textContent = filename;
  overlay.classList.add("active");
}

// Clicking anything other than the enlarged image itself closes the popup.
overlay.addEventListener("click", (event) => {
  if (event.target !== overlayImg) closeLightbox();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && overlay.classList.contains("active")) {
    closeLightbox();
  }
});

// --- Pan & zoom -------------------------------------------------------------

function applyView() {
  world.style.transform =
    "translate(" + view.tx + "px, " + view.ty + "px) scale(" + view.scale + ")";
  canvas.style.backgroundPosition = view.tx + "px " + view.ty + "px";
  canvas.style.backgroundSize =
    48 * view.scale + "px " + 48 * view.scale + "px";
}

function clampView() {
  if (!worldSize.width || !worldSize.height) return;
  const vw = canvas.clientWidth;
  const vh = canvas.clientHeight;
  const margin = 80; // keep at least this much of the world on screen
  view.tx = Math.min(
    vw - margin,
    Math.max(margin - worldSize.width * view.scale, view.tx),
  );
  view.ty = Math.min(
    vh - margin,
    Math.max(margin - worldSize.height * view.scale, view.ty),
  );
}

function minScale() {
  return Math.max(0.02, Math.min(0.5, fitScale * 0.6));
}

function zoomAt(clientX, clientY, factor) {
  if (!worldSize.width) return;
  const rect = canvas.getBoundingClientRect();
  const cx = clientX - rect.left;
  const cy = clientY - rect.top;
  const next = Math.min(MAX_SCALE, Math.max(minScale(), view.scale * factor));
  const ratio = next / view.scale;
  view.tx = cx - (cx - view.tx) * ratio;
  view.ty = cy - (cy - view.ty) * ratio;
  view.scale = next;
  clampView();
  applyView();
}

function fitView() {
  const vw = canvas.clientWidth;
  const vh = canvas.clientHeight;
  if (!vw || !vh || !worldSize.width || !worldSize.height) return;
  fitScale = Math.min(vw / worldSize.width, vh / worldSize.height);
  view.scale = Math.min(1, fitScale * 0.97);
  view.tx = (vw - worldSize.width * view.scale) / 2;
  view.ty = (vh - worldSize.height * view.scale) / 2;
  applyView();
}

canvas.addEventListener(
  "wheel",
  (event) => {
    if (!worldSize.width) return;
    event.preventDefault();
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    // Trackpad pinch arrives as wheel events with ctrlKey set.
    const factor = Math.exp(-delta * (event.ctrlKey ? 0.02 : 0.0015));
    zoomAt(event.clientX, event.clientY, factor);
  },
  { passive: false },
);

const pointers = new Map();
let dragStart = null;
let dragLast = null;
let pinchState = null;
let dragMoved = false;

function pointerPosition(event) {
  return { x: event.clientX, y: event.clientY };
}

function tryCapture(event) {
  // Only capture once a gesture is underway: capturing on pointerdown
  // would retarget the following click to the canvas and break item clicks.
  if (typeof canvas.setPointerCapture !== "function") return;
  try {
    canvas.setPointerCapture(event.pointerId);
  } catch (error) {
    // Pointer already released; panning just won't track outside.
  }
}

canvas.addEventListener("pointerdown", (event) => {
  pointers.set(event.pointerId, pointerPosition(event));
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinchState = {
      distance: Math.hypot(a.x - b.x, a.y - b.y),
      mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    };
    dragLast = null;
  } else {
    dragStart = pointerPosition(event);
    dragLast = pointerPosition(event);
  }
  canvas.classList.add("dragging");
});

canvas.addEventListener("pointermove", (event) => {
  if (!pointers.has(event.pointerId)) return;
  pointers.set(event.pointerId, pointerPosition(event));

  if (pinchState && pointers.size >= 2) {
    const [a, b] = [...pointers.values()];
    const distance = Math.hypot(a.x - b.x, a.y - b.y);
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (pinchState.distance > 0) {
      tryCapture(event);
      view.tx += mid.x - pinchState.mid.x;
      view.ty += mid.y - pinchState.mid.y;
      zoomAt(mid.x, mid.y, distance / pinchState.distance);
    }
    pinchState = { distance, mid };
    dragMoved = true;
    return;
  }

  if (dragLast && dragStart) {
    const totalX = event.clientX - dragStart.x;
    const totalY = event.clientY - dragStart.y;
    if (Math.hypot(totalX, totalY) > 5) dragMoved = true;
    if (dragMoved) {
      tryCapture(event);
      view.tx += event.clientX - dragLast.x;
      view.ty += event.clientY - dragLast.y;
      clampView();
      applyView();
    }
    dragLast = pointerPosition(event);
  }
});

function endPointer(event) {
  pointers.delete(event.pointerId);
  if (pointers.size < 2) pinchState = null;
  if (pointers.size === 1) {
    // Remaining finger continues panning without a jump.
    const [pos] = [...pointers.values()];
    dragStart = pos;
    dragLast = pos;
  }
  if (pointers.size === 0) {
    if (dragMoved) suppressClick = true;
    dragMoved = false;
    dragStart = null;
    dragLast = null;
    canvas.classList.remove("dragging");
  }
}

canvas.addEventListener("pointerup", endPointer);
canvas.addEventListener("pointercancel", endPointer);
canvas.addEventListener("dragstart", (event) => event.preventDefault());
canvas.addEventListener(
  "click",
  (event) => {
    if (suppressClick) {
      event.preventDefault();
      event.stopPropagation();
      suppressClick = false;
    }
  },
  true,
);

if (typeof window.addEventListener === "function") {
  window.addEventListener("resize", () => {
    clampView();
    applyView();
  });
}

// --- Scattering -------------------------------------------------------------

function overlapArea(a, b) {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return width > 0 && height > 0 ? width * height : 0;
}

function layoutItems(items) {
  const gap = 34;
  const margin = 20;
  const prepared = items.map((item) => ({
    ...item,
    inflatedWidth: item.width + gap,
    inflatedHeight: item.height + gap,
  }));
  const totalArea = prepared.reduce(
    (sum, item) => sum + item.inflatedWidth * item.inflatedHeight,
    0,
  );
  const viewportWidth = canvas.clientWidth || 1280;
  const viewportHeight = canvas.clientHeight || 800;
  const aspect = Math.min(2.5, Math.max(0.5, viewportWidth / viewportHeight));
  const attempts = items.length > 150 ? 60 : items.length > 60 ? 120 : 250;

  let bestLayout = null;
  for (const areaFactor of [1.9, 2.8, 4.0]) {
    const targetArea = totalArea * areaFactor;
    let worldWidth = Math.ceil(Math.sqrt(targetArea * aspect));
    let worldHeight = Math.ceil(targetArea / worldWidth);
    const maxInflatedWidth = Math.max(
      ...prepared.map((item) => item.inflatedWidth),
    );
    const maxInflatedHeight = Math.max(
      ...prepared.map((item) => item.inflatedHeight),
    );
    worldWidth = Math.max(worldWidth, maxInflatedWidth + margin * 2);
    worldHeight = Math.max(worldHeight, maxInflatedHeight + margin * 2);

    const placed = [];
    const positions = [];
    let totalOverlap = 0;

    for (const item of prepared) {
      const rangeX = Math.max(0, worldWidth - margin * 2 - item.inflatedWidth);
      const rangeY = Math.max(
        0,
        worldHeight - margin * 2 - item.inflatedHeight,
      );
      let best = null;
      let bestScore = Infinity;
      for (let attempt = 0; attempt < attempts; attempt++) {
        const candidate = {
          x: margin + Math.random() * rangeX,
          y: margin + Math.random() * rangeY,
          width: item.inflatedWidth,
          height: item.inflatedHeight,
        };
        const score = placed.reduce(
          (sum, other) => sum + overlapArea(candidate, other),
          0,
        );
        if (score < bestScore) {
          best = candidate;
          bestScore = score;
          if (score === 0) break;
        }
      }
      placed.push(best);
      totalOverlap += bestScore;
      positions.push({
        ...item,
        x: best.x + item.inflatedWidth / 2 - item.width / 2,
        y: best.y + item.inflatedHeight / 2 - item.height / 2,
      });
    }

    bestLayout = { positions, width: worldWidth, height: worldHeight };
    if (totalOverlap === 0) break;
  }
  return bestLayout;
}

// --- Rendering --------------------------------------------------------------

function showMessage(nodes) {
  world.replaceChildren();
  worldSize = { width: 0, height: 0 };
  messageBox.replaceChildren(...[].concat(nodes));
  messageBox.style.display = "flex";
}

function hideMessage() {
  messageBox.style.display = "none";
  messageBox.replaceChildren();
}

function renderBreadcrumb(segments) {
  breadcrumb.replaceChildren();
  const root = document.createElement("a");
  root.href = folderHref([]);
  root.textContent = "Photos";
  breadcrumb.appendChild(root);

  segments.forEach((segment, index) => {
    breadcrumb.appendChild(document.createTextNode(" / "));
    const link = document.createElement("a");
    link.href = folderHref(segments.slice(0, index + 1));
    link.textContent = segment;
    breadcrumb.appendChild(link);
  });
}

function placeElement(element, placed) {
  element.style.left = placed.x + "px";
  element.style.top = placed.y + "px";
  element.style.width = placed.width + "px";
  element.style.height = placed.height + "px";
}

function renderFolderTile(name, segments, node, placed) {
  const tile = document.createElement("a");
  tile.className = "photo-item folder-tile";
  tile.href = folderHref([...segments, name]);
  placeElement(tile, placed);

  const icon = document.createElement("img");
  icon.src = "data/folder-icon.svg";
  icon.alt = "";
  icon.draggable = false;
  tile.appendChild(icon);

  const caption = document.createElement("span");
  caption.className = "photo-caption";
  caption.textContent = name;
  tile.appendChild(caption);

  const count = countImages(node);
  const countLabel = document.createElement("span");
  countLabel.className = "photo-count";
  countLabel.textContent = count === 1 ? "1 item" : count + " items";
  tile.appendChild(countLabel);

  return tile;
}

function renderPhoto(filename, segments, placed) {
  const src = "photos/" + encodePath([...segments, filename]);

  const figure = document.createElement("figure");
  figure.className = "photo-item lightbox-trigger";
  figure.tabIndex = 0;
  figure.setAttribute("role", "button");
  figure.setAttribute("aria-label", "View " + filename);
  placeElement(figure, placed);

  const img = document.createElement("img");
  img.src = src;
  img.alt = filename;
  img.loading = "lazy";
  img.decoding = "async";
  img.draggable = false;
  img.style.height = placed.imageHeight + "px";
  figure.appendChild(img);

  const caption = document.createElement("figcaption");
  caption.className = "photo-caption";
  caption.textContent = filename;
  figure.appendChild(caption);

  figure.addEventListener("click", () => openLightbox(src, filename));
  figure.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openLightbox(src, filename);
    }
  });

  return figure;
}

function render(tree) {
  const segments = currentSegments();
  renderBreadcrumb(segments);

  const node = resolveFolder(tree, segments);
  if (node === null) {
    const text = document.createTextNode("That folder was not found. ");
    const link = document.createElement("a");
    link.href = folderHref([]);
    link.textContent = "Back to Photos";
    showMessage([text, link]);
    return;
  }

  const folderNames = Object.keys(node.folders).sort((a, b) =>
    a.localeCompare(b),
  );
  if (folderNames.length === 0 && node.images.length === 0) {
    showMessage([document.createTextNode("No photos here yet.")]);
    return;
  }

  hideMessage();
  world.replaceChildren();

  const items = [];
  for (const name of folderNames) {
    items.push({
      kind: "folder",
      name,
      node: node.folders[name],
      width: 170,
      height: 168,
    });
  }
  for (const filename of shuffle(node.images)) {
    const width = Math.round(150 + Math.random() * 110);
    const imageHeight = Math.round(width * 0.72);
    items.push({
      kind: "photo",
      filename,
      width,
      height: imageHeight + 32,
      imageHeight,
    });
  }

  const layout = layoutItems(items);
  worldSize = { width: layout.width, height: layout.height };
  world.style.width = layout.width + "px";
  world.style.height = layout.height + "px";

  for (const placed of layout.positions) {
    if (placed.kind === "folder") {
      world.appendChild(
        renderFolderTile(placed.name, segments, placed.node, placed),
      );
    } else {
      world.appendChild(renderPhoto(placed.filename, segments, placed));
    }
  }

  const fit = () => {
    fitView();
    applyView();
  };
  if (typeof requestAnimationFrame === "function") {
    requestAnimationFrame(fit);
  } else {
    fit();
  }
}

fetch("photos.json", { cache: "no-store" })
  .then((response) => {
    if (!response.ok) throw new Error("HTTP " + response.status);
    return response.json();
  })
  .then(render)
  .catch((error) => {
    console.error("Could not load photos.json:", error);
    showMessage([
      document.createTextNode(
        "Could not load the photo index (photos.json). " +
          "If you opened this page as a local file, serve the site over HTTP instead.",
      ),
    ]);
  });
