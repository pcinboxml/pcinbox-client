export function scrollToPaginationAnchor(anchorId: string, offset = 12): void {
  const el = document.getElementById(anchorId);
  if (!el) {
    window.scrollTo({ top: 0, behavior: "auto" });
    return;
  }

  const top = el.getBoundingClientRect().top + window.scrollY - offset;
  window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
}
