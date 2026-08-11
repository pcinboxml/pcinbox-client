const SCROLL_CONTAINER_ID = "scroll-container";

function scrollAllToTop(behavior: ScrollBehavior = "smooth") {
  const container = document.getElementById(SCROLL_CONTAINER_ID);
  if (container) {
    container.scrollTo({ top: 0, behavior });
  }

  window.scrollTo({ top: 0, behavior });
  document.documentElement?.scrollTo({ top: 0, behavior });
  document.body?.scrollTo({ top: 0, behavior });

  const mainContent = document.querySelector("main");
  if (mainContent) {
    mainContent.scrollTo({ top: 0, behavior });
  }
}

/** El scroll de la app vive en #scroll-container; hay que mover ese nodo también. */
export const scrollToTopRobust = (delay = 150) => {
  if (delay <= 0) {
    scrollAllToTop("auto");
    return;
  }

  setTimeout(() => {
    scrollAllToTop("smooth");
  }, delay);
};
