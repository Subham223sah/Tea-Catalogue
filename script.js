
"use strict";

/* ==========================================
   BERLIA TEA COMPANY
   LIVE TEA CATALOGUE
========================================== */

// Public, read-only Google Apps Script endpoint.
// Replace this with your deployed Apps Script URL ending in /exec.
const CATALOGUE_API_URL = "https://script.google.com/macros/s/AKfycbxhhC3x8EtSMU3xIyRzbUyJ-ZirVWOPAwsw8Pw90hvvPpcx6QqoMh3hpJa5g-ZbJvsIhg/exec";

/**
 * Load public catalogue fields through JSONP.
 * JSONP avoids browser CORS restrictions with Apps Script ContentService.
 * Do not put private information in the sheet columns returned by the API.
 */
function fetchCatalogueJSONP() {
  return new Promise((resolve, reject) => {
    if (!CATALOGUE_API_URL || CATALOGUE_API_URL.includes("PASTE_YOUR_")) {
      reject(new Error("Apps Script API URL is not configured in script.js."));
      return;
    }

    const callbackName = `berliaCatalogueCallback_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
    const script = document.createElement("script");
    const timeoutId = window.setTimeout(() => {
      cleanup();
      reject(new Error("Catalogue API timed out. Please try again."));
    }, 20000);

    function cleanup() {
      window.clearTimeout(timeoutId);
      if (script.parentNode) script.parentNode.removeChild(script);
      try { delete window[callbackName]; } catch (_) { window[callbackName] = undefined; }
    }

    window[callbackName] = payload => {
      cleanup();
      if (!payload || payload.ok !== true || !Array.isArray(payload.data)) {
        reject(new Error(payload && payload.message ? payload.message : "Invalid catalogue response."));
        return;
      }
      resolve(payload.data);
    };

    script.onerror = () => {
      cleanup();
      reject(new Error("Could not contact the catalogue API."));
    };

    const url = new URL(CATALOGUE_API_URL);
    url.searchParams.set("callback", callbackName);
    url.searchParams.set("v", String(Date.now()));
    script.src = url.toString();
    script.async = true;
    document.head.appendChild(script);
  });
}

const WHATSAPP_NUMBER = "919433150062";

const PLACEHOLDER_IMAGE =
  "https://placehold.co/400x400/f5ecdc/173a2c?text=Berlia+Tea";

let allTeas = [];
let activeType = "All";
let isLoading = false;


/* ==========================================
   1. HELPER FUNCTIONS
========================================== */

// Safely convert values to strings
function safeText(value) {
  return String(value ?? "").trim();
}


// Google Drive image URL converter
function formatImageUrl(url) {

  if (!url) return PLACEHOLDER_IMAGE;

  const cleanUrl = safeText(url);

  try {

    if (cleanUrl.includes("drive.google.com")) {

      const driveMatch =
        cleanUrl.match(/\/d\/([a-zA-Z0-9_-]+)/) ||
        cleanUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/);

      if (driveMatch && driveMatch[1]) {

        return `https://drive.google.com/thumbnail?id=${driveMatch[1]}&sz=w800`;

      }

      return PLACEHOLDER_IMAGE;
    }

    const parsedUrl = new URL(cleanUrl);

    if (!["https:", "http:"].includes(parsedUrl.protocol)) {
      return PLACEHOLDER_IMAGE;
    }

    return parsedUrl.href;

  } catch (error) {

    console.warn("Invalid image URL:", cleanUrl);

    return PLACEHOLDER_IMAGE;
  }
}


// Safe HTML escaping
function escapeHTML(value) {

  return safeText(value).replace(/[&<>"']/g, char => {

    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };

    return entities[char];

  });
}


/* ==========================================
   3. GET HTML ELEMENTS
========================================== */

function getElement(id) {

  const element = document.getElementById(id);

  if (!element) {
    console.error(`HTML element not found: #${id}`);
  }

  return element;
}


/* ==========================================
   4. FILTER BUTTONS
========================================== */

function renderFilters() {

  const chipsContainer = getElement("filter-chips");

  if (!chipsContainer) return;

  const uniqueTypes = [
    ...new Set(
      allTeas
        .map(tea => safeText(tea.type))
        .filter(Boolean)
    )
  ];

  if (!uniqueTypes.includes(activeType) && activeType !== "All") {
    activeType = "All";
  }

  const types = ["All", ...uniqueTypes];

  chipsContainer.replaceChildren();

  types.forEach(type => {

    const button = document.createElement("button");

    button.type = "button";

    button.className =
      `chip ${type === activeType ? "active" : ""}`;

    button.textContent = type;

    button.setAttribute(
      "aria-pressed",
      String(type === activeType)
    );

    button.addEventListener("click", () => {

      activeType = type;

      renderFilters();
      renderCards();

    });

    chipsContainer.appendChild(button);

  });
}


/* ==========================================
   5. RENDER TEA CARDS
========================================== */

function renderCards() {

  const grid = getElement("catalogue-grid");
  const status = getElement("status");
  const searchInput = getElement("search-input");

  if (!grid) return;

  const query = searchInput
    ? searchInput.value.toLowerCase().trim()
    : "";

  const filtered = allTeas.filter(tea => {

    const matchesType =
      activeType === "All" ||
      tea.type === activeType;

    const searchableText = [
      tea.garden,
      tea.invoice,
      tea.grade,
      tea.type,
      tea.qtyBag,
      tea.netWeight,
      tea.totalKgs,
      tea.price
    ].join(" ").toLowerCase();

    const matchesQuery =
      !query || searchableText.includes(query);

    return matchesType && matchesQuery;

  });

  grid.replaceChildren();

  if (status) {

    status.textContent =
      `Showing ${filtered.length} of ${allTeas.length} Available Lots`;

  }

  // Empty state
  if (filtered.length === 0) {

    const empty = document.createElement("div");

    empty.className = "empty-state";

    empty.textContent =
      "Koi matching tea lot nahi mila. Filter ya search change karke dekhein.";

    grid.appendChild(empty);

    return;
  }


  // Generate tea cards
  filtered.forEach(tea => {

    const garden = tea.garden || "Unnamed Garden";
    const grade = tea.grade || "Standard Grade";

    const waMessage = [
      "Hello Berlia Tea Company, mujhe is lot ki inquiry karni hai:",
      `Garden: ${tea.garden || "—"}`,
      `Invoice: ${tea.invoice || "—"}`,
      `Grade: ${tea.grade || "—"}`,
      `Type: ${tea.type || "—"}`,
      `Qty: ${tea.qtyBag || "—"} bags`,
      `Total Weight: ${tea.totalKgs || "—"} kg`,
      `Price: ${tea.price ? "₹" + tea.price : "On Request"}`
    ].join("\n");

    const waLink =
      `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(waMessage)}`;


    const card = document.createElement("article");

    card.className = "tea-card";


    // Type badge
    if (tea.type) {

      const badge = document.createElement("span");

      badge.className = "type-badge";
      badge.textContent = tea.type;

      card.appendChild(badge);

    }


    // Image
    const imageRing = document.createElement("div");

    imageRing.className = "image-ring";
    imageRing.setAttribute("role", "button");
    imageRing.setAttribute("tabindex", "0");
    imageRing.setAttribute("aria-label", `View ${garden} image`);

    const image = document.createElement("img");

    image.src = tea.imgUrl;
    image.alt = `${garden} ${grade}`;
    image.loading = "lazy";
    image.decoding = "async";

    image.onerror = () => {
      image.onerror = null;
      image.src = PLACEHOLDER_IMAGE;
    };

    imageRing.appendChild(image);

    imageRing.addEventListener("click", () => {
      openModal(tea.imgUrl, `${garden} — ${grade}`);
    });

    imageRing.addEventListener("keydown", event => {

      if (event.key === "Enter" || event.key === " ") {

        event.preventDefault();

        openModal(tea.imgUrl, `${garden} — ${grade}`);

      }

    });

    card.appendChild(imageRing);


    // Garden name
    const title = document.createElement("h2");

    title.className = "tea-title";
    title.textContent = garden;

    card.appendChild(title);


    // Grade
    const gradeElement = document.createElement("p");

    gradeElement.className = "tea-grade";
    gradeElement.textContent = grade;

    card.appendChild(gradeElement);


    // Details grid
    const details = document.createElement("div");

    details.className = "details-grid";


    const detailItems = [
      ["Invoice", tea.invoice || "—"],
      ["Qty of Bag", tea.qtyBag || "—"],
      [
        "Net Weight",
        tea.netWeight ? `${tea.netWeight} kg` : "—"
      ],
      [
        "Total KGS",
        tea.totalKgs ? `${tea.totalKgs} kg` : "—"
      ]
    ];


    detailItems.forEach(([label, value]) => {

      const item = document.createElement("div");

      item.className = "detail-item";

      const labelElement = document.createElement("span");

      labelElement.className = "detail-label";
      labelElement.textContent = label;

      const valueElement = document.createElement("span");

      valueElement.className = "detail-value";
      valueElement.textContent = value;

      item.append(labelElement, valueElement);

      details.appendChild(item);

    });

    card.appendChild(details);


    // Card footer
    const footer = document.createElement("div");

    footer.className = "card-footer";


    const price = document.createElement("div");

    price.className = "price-tag";

    price.textContent =
      tea.price ? `₹${tea.price}` : "On Request";


    const inquire = document.createElement("a");

    inquire.className = "inquire-btn";

    inquire.href = waLink;

    inquire.target = "_blank";

    inquire.rel = "noopener noreferrer";

    inquire.textContent = "Inquire";


    footer.append(price, inquire);

    card.appendChild(footer);


    grid.appendChild(card);

  });

}


/* ==========================================
   6. IMAGE ZOOM MODAL
========================================== */

function openModal(src, caption) {

  const modal = getElement("img-modal");
  const modalImage = getElement("modal-img");
  const modalCaption = getElement("modal-caption");

  if (!modal || !modalImage || !modalCaption) return;

  modalImage.src = src;

  modalCaption.textContent = caption;

  modal.classList.add("open");

  modal.setAttribute("aria-hidden", "false");

  document.body.style.overflow = "hidden";

}


function closeModal() {

  const modal = getElement("img-modal");

  if (!modal) return;

  modal.classList.remove("open");

  modal.setAttribute("aria-hidden", "true");

  document.body.style.overflow = "";

}


/* ==========================================
   7. PRIVATE GOOGLE SHEET API LOADER
========================================== */

async function loadCatalogue() {

  if (isLoading) return;

  isLoading = true;

  const status = getElement("status");
  const refreshBtn = getElement("refresh-btn");

  if (status) status.textContent = "Syncing latest stock from secure sheet connection...";
  if (refreshBtn) refreshBtn.disabled = true;

  try {
    const rows = await fetchCatalogueJSONP();

    allTeas = rows.map(tea => ({
      imgUrl: formatImageUrl(tea.image),
      garden: safeText(tea.garden),
      invoice: safeText(tea.invoice),
      grade: safeText(tea.grade),
      type: safeText(tea.type),
      qtyBag: safeText(tea.qtyBag),
      netWeight: safeText(tea.netWeight),
      totalKgs: safeText(tea.totalKgs),
      price: safeText(tea.price)
    })).filter(tea => tea.garden || tea.invoice || tea.grade);

    renderFilters();
    renderCards();

    if (status) {
      status.textContent = allTeas.length
        ? `Live Stock Updated Successfully • ${allTeas.length} Lots`
        : "No tea stock available.";
    }

    console.log("Berlia Tea Catalogue Loaded:", allTeas.length, "Lots");

  } catch (error) {
    console.error("Catalogue Loading Error:", error);
    if (status) {
      status.textContent = "Live stock load nahi ho paya. Please refresh after some time.";
    }
  } finally {
    isLoading = false;
    if (refreshBtn) refreshBtn.disabled = false;
  }
}

/* ==========================================
   8. INITIALIZE WEBSITE
========================================== */

function initializeCatalogue() {

  console.log("Berlia Tea Catalogue Initializing...");


  const searchInput = getElement("search-input");

  const refreshBtn = getElement("refresh-btn");

  const modalClose = getElement("modal-close");

  const imageModal = getElement("img-modal");


  // Search
  if (searchInput) {

    searchInput.addEventListener("input", renderCards);

  }


  // Refresh stock
  if (refreshBtn) {

    refreshBtn.addEventListener("click", loadCatalogue);

  }


  // Close modal button
  if (modalClose) {

    modalClose.addEventListener("click", closeModal);

  }


  // Click outside modal
  if (imageModal) {

    imageModal.addEventListener("click", event => {

      if (event.target === imageModal) {
        closeModal();
      }

    });

  }


  // Escape key closes modal
  document.addEventListener("keydown", event => {

    if (event.key === "Escape") {
      closeModal();
    }

  });


  // Load initial catalogue
  loadCatalogue();

}


// Initialize after HTML is ready
if (document.readyState === "loading") {

  document.addEventListener(
    "DOMContentLoaded",
    initializeCatalogue,
    { once: true }
  );

} else {

  initializeCatalogue();

}

