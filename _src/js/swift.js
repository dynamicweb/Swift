// Swift Web Components
import "./components/VideoPlayer";
import "./components/Locationsmap";

// Swift modules
import { Favorites } from "./_favorites";
import { Cart } from "./_cart";
import { ProductList } from "./_productlist";
import { PageUpdater } from "./_pageupdater";
import { Places } from "./_places";
import { ProductExport } from "./_productexport";
import { StaticVariants } from "./_staticvariants";
import { VariantSelector } from "./_variantselector";
import { Video } from "./_video";
import { Image } from "./_image";
import { Typeahead } from "./_typeahead";
import { AssetLoader } from "./_assetloader";
import { BackInStockNotification } from "./_backInStockNotification";
import { ExpressBuy } from "./_expressBuy";
import { Menu } from "./_menu";
import { Authentication } from "./_authentication";
import { Toast } from "./_toast";

// Swift modules
const swift = (function () {
  return {
    Cart: Cart,
    Favorites: Favorites,
    ProductList: ProductList,
    PageUpdater: PageUpdater,
    Places: Places,
    ProductExport: ProductExport,
    StaticVariants: StaticVariants,
    VariantSelector: VariantSelector,
    Typeahead: Typeahead,
    Video: Video,
    Image: Image,
    AssetLoader: AssetLoader,
    BackInStockNotification: BackInStockNotification,
    ExpressBuy: ExpressBuy,
    Menu: Menu,
    Authentication: Authentication,
    Toast: Toast,
  };
})();

export { swift };
window.swift = swift;
const bootstrap = window.bootstrap || {};

// Popstate
window.onpopstate = function () {
  swift.Typeahead.navigateToPage(document.location.href);
};

// Function to initialize Bootstrap tooltips
function initializeTooltips() {
  const tooltipTriggerList = document.querySelectorAll('[data-bs-toggle="tooltip"]');
  [...tooltipTriggerList].map(tooltipTriggerEl => bootstrap.Tooltip.getOrCreateInstance(tooltipTriggerEl));
}

// Disposes the tooltips inside an element before htmx replaces it. Bootstrap appends an open tooltip to <body>,
// so a trigger that is swapped out while hovered would otherwise leave its tooltip behind.
function disposeTooltipsIn(element) {
  if (!element) return;
  const triggers = element.matches?.('[data-bs-toggle="tooltip"]') ? [element] : [];
  triggers.push(...element.querySelectorAll('[data-bs-toggle="tooltip"]'));
  triggers.forEach(triggerEl => bootstrap.Tooltip.getInstance(triggerEl)?.dispose());
}

// Function to reinitialize tooltips after HTMX updates
function reinitializeTooltips() {
    
  // Dispose of existing tooltips to prevent memory leaks
  const existingTooltips = document.querySelectorAll('[data-bs-toggle="tooltip"]');
  [...existingTooltips].map(tooltipTriggerEl => {
    const tooltip = bootstrap.Tooltip.getInstance(tooltipTriggerEl);
    if (tooltip) {
      tooltip.dispose();
    }
  });
  
  // Reinitialize all tooltips
  initializeTooltips();
}

// Secure external links
function secureExternalLinks() {
  document.querySelectorAll('a[href*="://"]').forEach(link => {
    if (!link.hasAttribute('target')) link.target = '_blank';
    const rel = link.getAttribute('rel') || '';
    link.setAttribute('rel', `${rel} noopener noreferrer`.trim());
  });
}

// Make reinitializeTooltips available globally for HTMX
window.reinitializeTooltips = reinitializeTooltips;

// Dispose before the swap removes the triggers, and initialize once the new content is in place.
window.addEventListener("htmx:beforeSwap", (evt) => disposeTooltipsIn(evt.detail.target));
window.addEventListener("htmx:afterSettle", initializeTooltips);

// Keeps --swift-header-height in sync with the page header, which changes with fonts, logo, breakpoints and banners.
// Without a header it is 0; before this runs, the 100px fallback in _root.scss applies
function observeHeaderHeight() {
  const header = document.querySelector("[data-swift-page-header]");
  let height;

  // A root custom property restyles the whole page, so only write when the height changes (not on width-only resizes)
  const setHeight = () => {
    const next = header?.offsetHeight ?? 0;
    if (next === height) return;
    height = next;
    document.documentElement.style.setProperty("--swift-header-height", `${next}px`);
  };

  setHeight();
  if (header) new ResizeObserver(setHeight).observe(header);
}

window.addEventListener("DOMContentLoaded", () => {
  observeHeaderHeight();
  
  // Ensure JWT token is requested on page load if any swift-auth element is present and HTMX is loaded
  if (window.htmx) {
    const swiftAuthElements = document.querySelectorAll('[hx-ext~="swift-auth"]');
    if (swiftAuthElements.length > 0) {
      // Intentionally request a token up front so that protected endpoints don't trigger on-demand delays later
      swift.Authentication.EnsureToken();
    }
  }

  // Initialize tooltips on page load
  initializeTooltips();

  // Secure external links on page load
  if (document.documentElement.getAttribute('data-swift-openlinksinnewtab')?.toLowerCase() === 'true') {
    secureExternalLinks();
  }
  
  // Dropdown
  const dropdowns = document.querySelectorAll("[data-swift-page-header] .dropdown");
  Menu.setMenuContentOffset();

  dropdowns.forEach((dropdown) => {
    const dropdownToggle = dropdown.querySelector('[data-bs-toggle="dropdown"]');
    const dropdownMenu = dropdown.querySelector(".dropdown-menu");
    
    if (dropdownToggle) {
      let bsMenu = bootstrap.Dropdown.getOrCreateInstance(dropdownToggle);

      dropdown.addEventListener("mouseenter", () => {
        dropdownMenu.classList.add("mouseover");
        // Bootstrap focuses the toggle on show - skip that when opening on hover
        dropdownToggle.focus = () => {
          /*do nothing*/
        };
        try {
          bsMenu.show();
        } finally {
          delete dropdownToggle.focus;
        }
      });

      dropdown.addEventListener("mouseleave", () => {
        dropdownMenu.classList.remove("mouseover");
        bsMenu.hide();
      });

      dropdownToggle.addEventListener("click", (event) => {
        // Pointer clicks follow the link (the menu is already open on hover), keyboard Enter (detail 0) only toggles the menu
        if (dropdownToggle.hasAttribute("href") && event.detail > 0) {
          window.location = dropdownToggle.getAttribute("href");
        }
      });

      // Links acting as toggles do not react to Space natively
      if (dropdownToggle.tagName === "A") {
        dropdownToggle.addEventListener("keydown", (event) => {
          if (event.key === " ") {
            event.preventDefault();
            bsMenu.toggle();
          }
        });
      }
    }
  });
});


// swift-auth HTMX extension: JWT for dwapi.
// This ensures that any HTMX request using the 'swift-auth' extension:
// - Adds the Authorization header ("htmx:configRequest" event)
if (window.htmx && typeof window.htmx.defineExtension === 'function') {
  htmx.defineExtension('swift-auth', {
    onEvent: function (name, event) {
      
      // Attach the Authorization header before sending the request if JWT present
      if (name === 'htmx:configRequest' && swift.Authentication.token) {
        event.detail.headers.Authorization = 'Bearer ' + swift.Authentication.token;
      }
    }
  });
}