
/* =========================================================
   GRIEGOS STORE — CATÁLOGO, BÚSQUEDA Y FILTROS
   Archivo: scripts/products.js
   ========================================================= */

(() => {
  "use strict";

  const CONFIG = window.GRIEGOS_CONFIG || {};

  const SELECTORS = {

    grid: "#product-grid",

    search: "#product-search",

    sort: "#product-sort",

    empty: "#catalog-empty",

    clearFilters: "#clear-catalog-filters",

    showMore: "#show-more-products",

    categoryButtons: "[data-category]"

  };

  const state = {

    products: [],

    category: "all",

    subcategory: "all",

    search: "",

    sort: "featured",

    visibleCount: 12,

    initialized: false

  };

  /* UTILIDADES */

  function escapeHTML(value) {

    return String(value ?? "")

      .replace(/&/g, "&amp;")

      .replace(/</g, "&lt;")

      .replace(/>/g, "&gt;")

      .replace(/"/g, "&quot;")

      .replace(/'/g, "&#039;");

  }

  function normalizeText(value) {

    return String(value ?? "")

      .normalize("NFD")

      .replace(/[\u0300-\u036f]/g, "")

      .toLowerCase()

      .trim();

  }

  function formatPrice(value) {

    if (
      value === null ||
      value === undefined ||
      value === "" ||
      !Number.isFinite(Number(value))
    ) {

      return "Consultar";

    }

    return new Intl.NumberFormat(

      CONFIG.currency?.locale || "en-US",

      {

        style: "currency",

        currency: CONFIG.currency?.code || "USD",

        minimumFractionDigits: 2,

        maximumFractionDigits: 2

      }

    ).format(Number(value));

  }

  function getProductName(product) {

    return String(
      product?.name ||
      product?.title ||
      "Producto GRIEGOS"
    );

  }

  function getProductImage(product) {

    return String(

      product?.image ||
      product?.imageUrl ||
      product?.img ||
      ""

    ).trim();

  }

  function getProductPrice(product) {

    if (typeof product?.price !== "number") return null;

    const price = Number(product?.price);

    return Number.isFinite(price) && price >= 0
      ? price
      : null;

  }

  function isAvailable(product) {

    // Compatibilidad con el carrito: significa que puede solicitarse,
    // no que exista inventario confirmado.
    return getProductPrice(product) !== null &&
      product?.availability !== "agotado";

  }

  /* OBTENER PRODUCTOS */

  function getProductData() {

    if (!Array.isArray(window.GRIEGOS_PRODUCTS)) {

      console.error(
        "GRIEGOS STORE: window.GRIEGOS_PRODUCTS no existe. " +
        "Revisa data/products.js."
      );

      return [];

    }

    const ids = new Set();

    return window.GRIEGOS_PRODUCTS.filter(product => {

      if (
        !product ||
        product.id === undefined ||
        product.id === null
      ) {

        return false;

      }

      const id = String(product.id).trim();

      if (!id || ids.has(id)) {

        console.warn(
          `GRIEGOS STORE: ID vacío o duplicado: ${id || "(vacío)"}.`
        );

        return false;

      }

      ids.add(id);

      if (getProductPrice(product) === null) {

        if (product.price === null) return false; // Precio pendiente: no es un error de ejecución.

        console.warn(
          `GRIEGOS STORE: precio inválido en el producto ${id}.`
        );

        return false;

      }

      if (!(CONFIG.categories || []).some(category =>
        category.id !== "all" && category.id === product.category
      )) {
        console.warn(`GRIEGOS STORE: categoría inválida en ${id}.`);
        return false;
      }

      const subs = getCategory(product.category)?.subcategories || [];
      if (subs.length ? !subs.some(sub => sub.id === product.subcategory) : Boolean(product.subcategory)) {
        console.warn(`GRIEGOS STORE: subcategoría inválida en ${id}.`);
        return false;
      }
      return true;

    });

  }

  /* BÚSQUEDA */

  function productMatchesSearch(product, term) {

    const values = [

      product.name,

      product.title,

      product.description,

      product.category,

      product.categoryLabel,

      product.subcategoryLabel,

      product.brand,

      product.tags,

      product.badge

    ];

    return normalizeText(

      values.flat().filter(Boolean).join(" ")

    ).includes(term);

  }

  /* FILTROS Y ORDENAMIENTO */

  function getFilteredProducts() {

    let products = [...state.products];

    if (state.category !== "all") {

      products = products.filter(
        product => product.category === state.category
      );

    }

    if (state.subcategory !== "all") {
      products = products.filter(product => product.subcategory === state.subcategory);
    }

    if (state.search) {

      const term = normalizeText(state.search);

      products = products.filter(
        product => productMatchesSearch(product, term)
      );

    }

    switch (state.sort) {

      case "price-asc":

        products.sort(
          (a, b) => getProductPrice(a) - getProductPrice(b)
        );

        break;

      case "price-desc":

        products.sort(
          (a, b) => getProductPrice(b) - getProductPrice(a)
        );

        break;

      case "name-asc":

        products.sort((a, b) =>
          getProductName(a).localeCompare(
            getProductName(b),
            "es"
          )
        );

        break;

      case "newest":

        products.sort((a, b) =>
          String(b.createdAt || "").localeCompare(
            String(a.createdAt || "")
          )
        );

        break;

      case "featured":

      default:

        products.sort((a, b) =>

          Number(Boolean(b.featured)) -
          Number(Boolean(a.featured)) ||
          (a.featured ? 0 : a.subcategoryLabel.localeCompare(b.subcategoryLabel, "es") || a.name.localeCompare(b.name, "es"))

        );

        break;

    }

    return products;

  }

  /* TARJETA DE PRODUCTO */

  function createProductCard(product) {

    const id = escapeHTML(product.id);

    const name = escapeHTML(
      getProductName(product)
    );

    const image = escapeHTML(
      getProductImage(product)
    );

    const description = escapeHTML(
      product.description || ""
    );

    const price = formatPrice(product.price);
    const originalPrice = typeof product.originalPrice === "number" && product.originalPrice > product.price
      ? formatPrice(product.originalPrice) : "";

    const available = isAvailable(product);
    const availability = product.availability;
    const availabilityLabel = {
      disponible: "Disponible",
      agotado: "Agotado",
      por_confirmar: "Disponibilidad por confirmar"
    }[availability] || "Disponibilidad por confirmar";
    const actionLabel = availability === "por_confirmar"
      ? "Añadir para consultar"
      : available ? "Añadir al carrito" : "No disponible";

    const badgeText =
      product.badge ||
      (product.featured ? "Destacado" : "");

    const imageMarkup = image

      ? `
        <img
          class="product-card__image"
          src="${image}"
          alt="${name}"
          loading="lazy"
          decoding="async"
        >
      `

      : `
        <div
          class="product-card__image-placeholder"
          aria-label="Imagen no disponible"
        >
          GRIEGOS
        </div>
      `;

    return `

      <article
        class="product-card"
        data-product-id="${id}"
      >

        <div class="product-card__media">

          ${
            badgeText
              ? `
                <span class="product-card__badge">
                  ${escapeHTML(badgeText)}
                </span>
              `
              : ""
          }

          ${imageMarkup}

          <span class="product-card__stock product-card__stock--${availability === "disponible" ? "available" : availability === "agotado" ? "sold-out" : "pending"}">${availabilityLabel}</span>

        </div>

        <div class="product-card__content">

          <p class="product-card__category">

            ${escapeHTML(
              getCategory(product.category)?.name + " / " +
              (getCategory(product.category)?.subcategories?.find(sub => sub.id === product.subcategory)?.name || product.subcategoryLabel) ||
              product.category ||
              ""
            )}

          </p>

          <h3 class="product-card__title">

            ${name}

          </h3>

          ${
            description
              ? `
                <p class="product-card__description">
                  ${description}
                </p>
              `
              : ""
          }

          <div class="product-card__footer">

            <span class="product-card__price">

              ${price}
              ${originalPrice ? `<del class="product-card__original-price">${originalPrice}</del><small class="product-card__discount">−${Number(product.discountPercent) || 0}%</small>` : ""}

            </span>

            <button
              class="product-card__button"
              type="button"
              data-add-to-cart="${id}"
              ${available ? "" : "disabled"}
              aria-label="${actionLabel}: ${name}"
            >

              ${actionLabel}

            </button>

          </div>

        </div>

      </article>

    `;

  }

  /* RENDERIZAR CATÁLOGO */

  function render() {

    const grid = document.querySelector(
      SELECTORS.grid
    );

    const empty = document.querySelector(
      SELECTORS.empty
    );

    if (!grid) {

      console.error(
        "GRIEGOS STORE: no se encontró #product-grid en el HTML."
      );

      return;

    }

    const products = getFilteredProducts();

    renderSubcategories();
    const status = document.querySelector("#catalog-status");
    if (status) {
      const category = getCategory(state.category);
      const sub = category?.subcategories?.find(item => item.id === state.subcategory);
      status.textContent = [category?.name, sub?.name, products.length + " productos"].filter(Boolean).join(" · ");
    }

    const visibleProducts = products.slice(0, state.visibleCount);

    grid.innerHTML = visibleProducts
      .map(createProductCard)
      .join("");

    const showMore = document.querySelector(SELECTORS.showMore);
    if (showMore) {
      const remaining = Math.max(0, products.length - visibleProducts.length);
      showMore.hidden = remaining === 0;
      showMore.textContent = remaining
        ? `Mostrar ${Math.min(12, remaining)} productos más`
        : "";
    }

    grid.setAttribute("aria-live", "polite");

    if (empty) {

      empty.hidden = products.length > 0;
      const preparing = state.products.length === 0;
      const clothingEmpty = state.category === "ropa-deportiva" && !state.search;
      const title = empty.querySelector("#catalog-empty-title");
      const description = empty.querySelector("#catalog-empty-description");
      const contact = empty.querySelector("#catalog-contact");
      if (contact) contact.hidden = !preparing;
      const clear = empty.querySelector("#clear-catalog-filters");
      if (clear) clear.hidden = preparing;
      if (title) title.textContent = preparing
        ? "Catálogo en preparación"
        : clothingEmpty
        ? "Ropa deportiva aún sin referencias publicadas"
        : "No encontramos productos";
      if (description) description.textContent = preparing
        ? "Estamos revisando precios y disponibilidad. Consúltanos antes de solicitar un producto."
        : clothingEmpty
        ? "Esta categoría está preparada. Consulta de nuevo cuando GRIEGOS publique productos reales."
        : "Prueba con otra búsqueda o selecciona una categoría diferente.";

    }

    grid
      .querySelectorAll(".product-card__image")
      .forEach(image => {

        image.addEventListener("error", () => {

          const placeholder =
            document.createElement("div");

          placeholder.className =
            "product-card__image-placeholder";

          placeholder.textContent = "GRIEGOS";

          placeholder.setAttribute(
            "aria-label",
            "Imagen no disponible"
          );

          image.replaceWith(placeholder);

        }, { once: true });

      });

  }

  /* SELECCIÓN DE CATEGORÍA */

  function setCategory(category, sync = true) {

    const validCategories =
      (CONFIG.categories || []).map(item => item.id);

    const nextCategory = category || "all";

    state.category = (
      validCategories.length &&
      !validCategories.includes(nextCategory)
    )
      ? "all"
      : nextCategory;

    state.subcategory = "all";
    state.visibleCount = 12;

    document
      .querySelectorAll(SELECTORS.categoryButtons)
      .forEach(button => {

        const active =
          button.dataset.category === state.category;

        button.classList.toggle(
          "is-active",
          active
        );

        button.setAttribute(
          "aria-pressed",
          String(active)
        );

      });

    render();

    if (sync) syncURL();

  }

  /* BÚSQUEDA */

  function handleSearch(event) {

    state.search = event.target.value || "";
    state.visibleCount = 12;

    render();

    syncURL(false);

  }

  /* ORDENAMIENTO */

  function handleSort(event) {

    state.sort = event.target.value || "featured";
    state.visibleCount = 12;

    render();

    syncURL(false);

  }

  /* LIMPIAR FILTROS */

  function clearFilters() {

    state.search = "";

    state.sort = "featured";
    state.visibleCount = 12;

    const search = document.querySelector(
      SELECTORS.search
    );

    const sort = document.querySelector(
      SELECTORS.sort
    );

    if (search) {
      search.value = "";
    }

    if (sort) {
      sort.value = "featured";
    }

    setCategory("all");

  }

  /* EVENTOS */

  function getCategory(id) {
    return (CONFIG.categories || []).find(category => category.id === id);
  }

  function getSubcategoryCounts(categoryId, subcategoryId = "all") {
    const matches = product => (categoryId === "all" || product.category === categoryId) &&
      (subcategoryId === "all" || product.subcategory === subcategoryId);
    const rows = state.products.filter(matches);
    return { total: rows.length };
  }

  function renderSubcategories() {
    const container = document.querySelector("#subcategory-filters");
    if (!container) return;
    const category = getCategory(state.category);
    container.hidden = state.category === "all";
    if (container.hidden) { container.innerHTML = ""; return; }
    const chip = (id, label, suffix = "") => `<button type="button" class="subcategory-chip" data-subcategory="${escapeHTML(id)}" aria-pressed="${state.subcategory === id}">${escapeHTML(label)}${suffix ? `<span>${escapeHTML(suffix)}</span>` : ""}</button>`;
    container.innerHTML = chip("all", "Todos") + (category?.subcategories || [])
      .filter(sub => getSubcategoryCounts(state.category, sub.id).total > 0)
      .map(sub => {
        const c = getSubcategoryCounts(state.category, sub.id);
        return chip(sub.id, sub.name, `${c.total} productos`);
      }).join("");
  }

  function setSubcategory(id, sync = true) {
    state.subcategory = id === "all" || getCategory(state.category)?.subcategories?.some(sub => sub.id === id) ? id : "all";
    state.visibleCount = 12;
    render();
    if (sync) syncURL();
  }

  function syncURL(push = true) {
    if (!window.location || !window.history) return;
    const url = new URL(window.location.href);
    const values = { category: state.category, subcategory: state.subcategory, q: state.search, sort: state.sort };
    for (const [key, value] of Object.entries(values)) {
      if (!value || value === "all" || (key === "sort" && value === "featured")) url.searchParams.delete(key);
      else url.searchParams.set(key, value);
    }
    if (url.href !== window.location.href) window.history[push ? "pushState" : "replaceState"](null, "", url.href);
  }

  function applyURL() {
    const params = new URLSearchParams(window.location?.search || "");
    state.search = params.get("q") || "";
    const sort = params.get("sort");
    state.sort = ["featured", "price-asc", "price-desc", "name-asc", "newest"].includes(sort) ? sort : "featured";
    const searchInput = document.querySelector(SELECTORS.search);
    const sortInput = document.querySelector(SELECTORS.sort);
    if (searchInput) searchInput.value = state.search;
    if (sortInput) sortInput.value = state.sort;
    setCategory(params.get("category"), false);
    setSubcategory(params.get("subcategory") || "all", false);
  }

  function bindEvents() {

    document.querySelector("#subcategory-filters")?.addEventListener("click", event => {
      const button = event.target.closest("[data-subcategory]");
      if (button) { setSubcategory(button.dataset.subcategory); document.querySelector(`#subcategory-filters [data-subcategory="${state.subcategory}"]`)?.focus(); }
    });
    document.querySelector("#reset-catalog-filters")?.addEventListener("click", clearFilters);
    document.querySelector(SELECTORS.showMore)?.addEventListener("click", () => {
      state.visibleCount += 12;
      render();
    });
    window.addEventListener("popstate", applyURL);

    document
      .querySelectorAll(SELECTORS.categoryButtons)
      .forEach(button => {

        button.addEventListener("click", () => {

          setCategory(button.dataset.category);

        });

      });

    document
      .querySelector(SELECTORS.search)
      ?.addEventListener("input", handleSearch);

    document
      .querySelector(SELECTORS.sort)
      ?.addEventListener("change", handleSort);

    document
      .querySelector(SELECTORS.clearFilters)
      ?.addEventListener("click", clearFilters);

  }

  /* INICIALIZACIÓN */

  function init() {

    if (state.initialized) return;

    state.initialized = true;

    state.products = getProductData();

    if (!document.querySelector(SELECTORS.grid)) return;

    bindEvents();

    applyURL();

  }

  /* API PÚBLICA */

  window.GRIEGOS_PRODUCTS_MODULE = Object.freeze({

    init,

    render,

    getAll: () => [...state.products],

    getById: id =>

      state.products.find(
        product => String(product.id) === String(id)
      ) || null,

    getFiltered: getFilteredProducts,

    setCategory,

    setSubcategory,

    getSubcategoryCounts,

    clearFilters,

    formatPrice,

    isAvailable

  });

})();
