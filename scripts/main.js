
/* =========================================================
   GRIEGOS STORE — INTEGRACIÓN PRINCIPAL
   Archivo: scripts/main.js
   ========================================================= */

(() => {
  "use strict";

  const CONFIG = window.GRIEGOS_CONFIG || {};

  const PRODUCTS = window.GRIEGOS_PRODUCTS_MODULE || {};

  const CART = window.GRIEGOS_CART || {};

  const CALCULATORS = window.GRIEGOS_CALCULATORS || {};

  const SELECTORS = {

    menuToggle: "#menu-toggle",

    navigation: "#main-navigation",

    currentYear: "#current-year",

    contactWhatsApp: "#contact-whatsapp",

    checkoutForm: "#checkout-form",

    checkoutError: "#checkout-error",

    deliveryMode: "#delivery-mode",

    deliveryBranch: "#delivery-branch",

    deliveryBranchGroup: "#delivery-branch-group",

    deliveryZone: "#delivery-zone",

    deliveryZoneGroup: "#delivery-zone-group",

    customerAddress: "#customer-address",

    customerAddressGroup: "#customer-address-group",

    deliveryReference: "#delivery-reference",

    deliveryNotes: "#delivery-notes",

    customerName: "#customer-name",

    customerPhone: "#customer-phone",

    customerMunicipality: "#customer-municipality",

    paymentMethod: "#payment-method",

    exchangeNote: "#exchange-note"

  };

  let initialized = false;

  let statusTimeout;

  /* UTILIDADES */

  function getElement(selector) {

    return document.querySelector(selector);

  }

  function getValue(selector) {

    return getElement(selector)?.value?.trim() || "";

  }

  function formatUSD(value) {

    if (
      value === null ||
      value === undefined ||
      !Number.isFinite(Number(value))
    ) {

      return "Por confirmar";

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

  function normalizePhone(value) {

    return String(value || "")
      .replace(/[^\d]/g, "");

  }

  function setHidden(selector, hidden) {

    const element = getElement(selector);

    if (element) {

      element.hidden = Boolean(hidden);

    }

  }

  /* AÑO DEL FOOTER */

  function updateCurrentYear() {

    const year = getElement(
      SELECTORS.currentYear
    );

    if (year) {

      year.textContent =
        String(new Date().getFullYear());

    }

  }

  /* MENÚ MÓVIL */

  function closeMobileMenu() {

    const toggle = getElement(
      SELECTORS.menuToggle
    );

    const nav = getElement(
      SELECTORS.navigation
    );

    if (!toggle || !nav) return;

    toggle.setAttribute(
      "aria-expanded",
      "false"
    );

    nav.classList.remove("is-open");

    document.body.classList.remove(
      "mobile-menu-is-open"
    );

  }

  function toggleMobileMenu() {

    const toggle = getElement(
      SELECTORS.menuToggle
    );

    const nav = getElement(
      SELECTORS.navigation
    );

    if (!toggle || !nav) return;

    const open =
      toggle.getAttribute("aria-expanded") !== "true";

    toggle.setAttribute(
      "aria-expanded",
      String(open)
    );

    nav.classList.toggle(
      "is-open",
      open
    );

    document.body.classList.toggle(
      "mobile-menu-is-open",
      open
    );

  }

  function initMobileMenu() {

    const toggle = getElement(
      SELECTORS.menuToggle
    );

    const nav = getElement(
      SELECTORS.navigation
    );

    if (!toggle || !nav) return;

    toggle.addEventListener(
      "click",
      toggleMobileMenu
    );

    nav.querySelectorAll("a").forEach(link => {

      link.addEventListener(
        "click",
        closeMobileMenu
      );

    });

    document.addEventListener("click", event => {

      const isOpen =
        toggle.getAttribute("aria-expanded") === "true";

      if (
        isOpen &&
        !nav.contains(event.target) &&
        !toggle.contains(event.target)
      ) {

        closeMobileMenu();

      }

    });

    document.addEventListener("keydown", event => {

      if (event.key === "Escape") {

        closeMobileMenu();

      }

    });

    window.addEventListener("resize", () => {

      if (
        window.matchMedia &&
        !window.matchMedia("(max-width: 820px)").matches
      ) {

        closeMobileMenu();

      }

    });

  }

  /* WHATSAPP */

  function getWhatsAppUrl(phone, message = "") {

    const cleanPhone = String(phone || "")
      .replace(/\D/g, "");

    const baseUrl =
      (CONFIG.whatsapp?.baseUrl || "https://wa.me/").replace(/\/+\+?\d+\/?$/, "/").replace(/\/?$/, "/");

    return (
      `${baseUrl}${cleanPhone}` +
      `?text=${encodeURIComponent(message)}`
    );

  }

  function setWhatsAppLink(element, phone, message) {

    if (!element || !phone) return;

    element.href = getWhatsAppUrl(
      phone,
      message
    );

    element.target = "_blank";

    element.rel = "noopener noreferrer";

  }

  function initContactWhatsApp() {

    setWhatsAppLink(

      getElement(SELECTORS.contactWhatsApp),

      CONFIG.contacts?.support,

      CONFIG.whatsapp?.messages?.general ||
      "Hola, GRIEGOS. Necesito información."

    );

    document.querySelectorAll("[data-wa]").forEach(link => {

      const type = link.dataset.wa || "general";

      const contactKey = {
        order: "orders", orders: "orders",
        support: "support", general: "support", advisor: "advisor"
      }[type] || "support";

      const phone = CONFIG.contacts?.[contactKey];

      const message =
        CONFIG.whatsapp?.messages?.[type === "orders" ? "order" : type] ||
        CONFIG.whatsapp?.messages?.general ||
        "Hola, GRIEGOS.";

      setWhatsAppLink(
        link,
        phone,
        message
      );

    });

  }

  /* ZONAS DE MENSAJERÍA */

  function init() {

    if (initialized) return;

    initialized = true;

    window.addEventListener("griegos:cart-message", event => {
      const status = getElement("#store-status");
      if (!status) return;
      clearTimeout(statusTimeout);
      status.textContent = event.detail.message;
      statusTimeout = setTimeout(() => { status.textContent = ""; }, 5000);
    });

    updateCurrentYear();

    initMobileMenu();

    initContactWhatsApp();



    /*
      Primero se inicia el catálogo.
      Después se inicia el carrito.
    */

    if (PRODUCTS.init) {

      PRODUCTS.init();

    }

    if (CART.init) {

      CART.init();

    }

  }

  /* ARRANQUE SEGURO */

  function start() {
    if (!document.querySelector('script[src*="data-loader"]')) window.GRIEGOS_DATA_READY = window.GRIEGOS_DATA_READY || true;
    if (window.GRIEGOS_DATA_READY) return init();
    document.addEventListener("griegos:data-ready", init, { once: true });
    setTimeout(() => { if (!initialized) init(); }, 4000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }

})();
