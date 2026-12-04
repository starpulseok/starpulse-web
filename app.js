const header = document.querySelector(".header");
const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();

const sections = Array.from(document.querySelectorAll('nav a[href^="#"]'), link => ({
  link,
  section: document.getElementById(link.hash.slice(1))
})).filter(item => item.section);

const menu = header?.querySelector(".section-menu");
if (menu) {
  const toggle = menu.querySelector("summary");
  const nav = menu.closest("nav");
  function closeMenu() { menu.open = false; }
  document.addEventListener("pointerdown", event => {
    if (menu.open && !nav.contains(event.target)) closeMenu();
  }, { passive:true });
  document.addEventListener("click", event => {
    if (!menu.open) return;
    const link = event.target.closest("#section-links a");
    if (link) {
      closeMenu();
      const target = document.getElementById(link.hash.slice(1));
      if (target) {
        if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
        target.focus({ preventScroll:true });
      }
    } else if (!nav.contains(event.target)) closeMenu();
  });
  document.addEventListener("keydown", event => {
    if (menu.open && event.key === "Escape") {
      closeMenu();
      toggle.focus();
    }
  });
  toggle.addEventListener("keydown", event => {
    if (menu.open && event.key === "Tab" && !event.shiftKey && !event.altKey &&
        !event.ctrlKey && !event.metaKey) {
      const firstLink = nav.querySelector("#section-links a[href]");
      if (firstLink) {
        event.preventDefault();
        firstLink.focus();
      }
    }
  });
  nav.addEventListener("focusout", event => {
    if (event.relatedTarget && !nav.contains(event.relatedTarget)) closeMenu();
  });
  matchMedia("(max-width:50rem)").addEventListener("change", event => {
    if (!event.matches) closeMenu();
  });
  window.addEventListener("pageshow", closeMenu);
  window.addEventListener("pagehide", closeMenu);
}

function updateNavigation() {
  header?.classList.toggle("scrolled", window.scrollY > 10);
  const marker = Math.max(header?.offsetHeight || 0, window.innerHeight * 0.35);
  const atEnd = window.scrollY > 0 &&
    window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  let current;
  for (const item of sections) {
    if (atEnd || item.section.getBoundingClientRect().top <= marker) current = item.link;
  }
  for (const { link } of sections) {
    if (link === current) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}

window.addEventListener("scroll", updateNavigation, { passive: true });
window.addEventListener("resize", updateNavigation);
window.addEventListener("pageshow", updateNavigation);
updateNavigation();

// Registrar la activación del enlace sin interceptar la navegación del navegador.
let brandDestination;
window.addEventListener("click", event => {
  const link = event.target.closest?.(".switch-brand");
  const sameTab = !event.defaultPrevented && event.button === 0 &&
    !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
  brandDestination = sameTab && link ? link.href : null;
});
window.addEventListener("pageswap", event => {
  const destination = event.activation?.entry?.url;
  if (!brandDestination || (destination && destination !== brandDestination)) {
    event.viewTransition?.skipTransition();
  }
  brandDestination = null;
});

/* Preparar la primera imagen antes de poner en marcha el reloj del deslizamiento. */
window.addEventListener("pagereveal", event => {
  const transition = event.viewTransition;
  if (!transition) return;
  transition.ready.then(async () => {
    const slide = document.getAnimations().find(animation => animation.animationName === "brand-slide");
    if (!slide) return;
    slide.pause();
    slide.currentTime = 0;
    const hero = document.querySelector('.hero img[fetchpriority="high"]');
    if (hero) await Promise.race([hero.decode().catch(() => {}), new Promise(done => setTimeout(done, 180))]);
    requestAnimationFrame(() => requestAnimationFrame(() => slide.play()));
  }, () => {});
});
