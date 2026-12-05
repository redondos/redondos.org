// Resolves once the element's web font is usable, or after `patienceMs`:
// the letters are sampled from that font, but must not wait for it forever.
export function fontSettled(element: HTMLElement, patienceMs: number): Promise<void> {
  const style = getComputedStyle(element);
  const loading = document.fonts.load(`${style.fontWeight} 1em ${style.fontFamily}`, element.textContent ?? "");
  const patience = new Promise<void>((resolve) => window.setTimeout(resolve, patienceMs));
  return Promise.race([loading, patience]).then(
    () => undefined,
    (error: unknown) => {
      // The font failed to load: the fallback face gets sampled instead.
      if (!(error instanceof DOMException)) throw error;
    },
  );
}
