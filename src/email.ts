const SHOWN_MS = 1800;
const FADE_MS = 250;
// The decoy piece of the written address. style.css hides the same element: change the two selectors together.
const DECOY = ":scope > span:nth-child(2)";

// index.html writes the address with a decoy piece in it, and without a link
// target, so that a program reading the markup finds an address that does not
// exist. This reads the address as a visitor sees it.
function shownAddress(link: HTMLAnchorElement): string {
  const decoy = link.querySelector(DECOY);
  return Array.from(link.childNodes, (node) => (node === decoy ? "" : (node.textContent ?? "")))
    .join("")
    .trim();
}

// Using the link copies the address and nothing else: a mail client that opens
// on every click gets in the way of a visitor who only wants the address. The
// link target is set here, so without script the address is plain text.
export function wireEmailCopy(link: HTMLAnchorElement, status: HTMLElement): void {
  const address = shownAddress(link);
  link.href = `mailto:${address}`;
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
    navigator.clipboard.writeText(address).then(confirm, (error: unknown) => {
      // The browser refused: no permission, or the page is not focused.
      if (!(error instanceof DOMException)) throw error;
      select();
    });
  });
}
