const SHOWN_MS = 1800;
const FADE_MS = 250;

// The link stays a plain mailto. It also copies, because mailto does nothing without a mail client.
export function wireEmailCopy(link: HTMLAnchorElement, status: HTMLElement): void {
  let hide = 0;
  let empty = 0;

  const confirm = (): void => {
    window.clearTimeout(hide);
    window.clearTimeout(empty);
    status.textContent = "copied";
    status.classList.add("is-on");
    hide = window.setTimeout(() => {
      status.classList.remove("is-on");
      // Emptied once faded, so a screen reader announces the next copy as well.
      empty = window.setTimeout(() => {
        status.textContent = "";
      }, FADE_MS);
    }, SHOWN_MS);
  };

  link.addEventListener("click", () => {
    if (!("clipboard" in navigator)) return;
    navigator.clipboard.writeText(link.text.trim()).then(confirm, (error: unknown) => {
      // The browser refused (no permission, page not focused): nothing to confirm.
      if (!(error instanceof DOMException)) throw error;
    });
  });
}
