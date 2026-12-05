const SHOWN_MS = 1800;
const FADE_MS = 250;

// Using the link copies the address and nothing else: a mail client that opens
// on every click gets in the way of a visitor who only wants the address. The
// href stays a mailto for visitors without script.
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

  // Where the browser cannot copy, the address is left selected, ready to copy by hand.
  const select = (): void => {
    window.getSelection()?.selectAllChildren(link);
  };

  link.addEventListener("click", (event) => {
    event.preventDefault();
    if (!("clipboard" in navigator)) {
      select();
      return;
    }
    navigator.clipboard.writeText(link.text.trim()).then(confirm, (error: unknown) => {
      // The browser refused: no permission, or the page is not focused.
      if (!(error instanceof DOMException)) throw error;
      select();
    });
  });
}
