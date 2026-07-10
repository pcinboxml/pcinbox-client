const SCROLL_CONTAINER_ID = "scroll-container";

let activeLockScrollTop: number | null = null;

export function getActiveLockScrollTop(): number | null {
  return activeLockScrollTop;
}

function restoreScrollPosition(
  container: HTMLElement | null,
  scrollTop: number,
): void {
  const apply = () => {
    if (container) {
      container.scrollTop = scrollTop;
      return;
    }
    window.scrollTo(0, scrollTop);
  };

  apply();
  requestAnimationFrame(() => {
    apply();
    requestAnimationFrame(apply);
  });
}

export function restorePageScrollPosition(scrollTop: number): void {
  const container = document.getElementById(SCROLL_CONTAINER_ID);
  restoreScrollPosition(container, scrollTop);
}

export function restorePageScrollAfterModalClose(): void {
  if (activeLockScrollTop == null) return;
  restorePageScrollPosition(activeLockScrollTop);
}

export function lockPageScroll(): () => void {
  const container = document.getElementById(SCROLL_CONTAINER_ID);

  if (container) {
    const scrollTop = container.scrollTop;
    activeLockScrollTop = scrollTop;

    const saved = {
      position: container.style.position,
      top: container.style.top,
      left: container.style.left,
      right: container.style.right,
      width: container.style.width,
      overflow: container.style.overflow,
      paddingRight: container.style.paddingRight,
    };

    const scrollbarWidth = container.offsetWidth - container.clientWidth;

    container.style.position = "fixed";
    container.style.top = `-${scrollTop}px`;
    container.style.left = "0";
    container.style.right = "0";
    container.style.width = "100%";
    container.style.overflow = "hidden";

    if (scrollbarWidth > 0) {
      container.style.paddingRight = `${scrollbarWidth}px`;
    }

    return () => {
      container.style.position = saved.position;
      container.style.top = saved.top;
      container.style.left = saved.left;
      container.style.right = saved.right;
      container.style.width = saved.width;
      container.style.overflow = saved.overflow;
      container.style.paddingRight = saved.paddingRight;

      restoreScrollPosition(container, scrollTop);
      activeLockScrollTop = null;
    };
  }

  const scrollY = window.scrollY;
  activeLockScrollTop = scrollY;

  const savedBody = {
    position: document.body.style.position,
    top: document.body.style.top,
    left: document.body.style.left,
    right: document.body.style.right,
    width: document.body.style.width,
    overflow: document.documentElement.style.overflow,
    bodyOverflow: document.body.style.overflow,
  };

  document.body.style.position = "fixed";
  document.body.style.top = `-${scrollY}px`;
  document.body.style.left = "0";
  document.body.style.right = "0";
  document.body.style.width = "100%";
  document.documentElement.style.overflow = "hidden";
  document.body.style.overflow = "hidden";

  return () => {
    document.body.style.position = savedBody.position;
    document.body.style.top = savedBody.top;
    document.body.style.left = savedBody.left;
    document.body.style.right = savedBody.right;
    document.body.style.width = savedBody.width;
    document.documentElement.style.overflow = savedBody.overflow;
    document.body.style.overflow = savedBody.bodyOverflow;

    restoreScrollPosition(null, scrollY);
    activeLockScrollTop = null;
  };
}
