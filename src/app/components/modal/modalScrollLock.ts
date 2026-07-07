const SCROLL_CONTAINER_ID = "scroll-container";

export function lockPageScroll(): () => void {
  const container = document.getElementById(SCROLL_CONTAINER_ID);

  if (container) {
    const scrollTop = container.scrollTop;
    container.dataset.modalScrollTop = String(scrollTop);
    container.style.overflow = "hidden";

    return () => {
      container.style.overflow = "";
      container.scrollTop = Number(container.dataset.modalScrollTop || 0);
      delete container.dataset.modalScrollTop;
    };
  }

  const scrollY = window.scrollY;
  document.documentElement.style.overflow = "hidden";
  document.body.style.overflow = "hidden";

  return () => {
    document.documentElement.style.overflow = "";
    document.body.style.overflow = "";
    window.scrollTo(0, scrollY);
  };
}
