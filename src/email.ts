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

// Using the address copies it and nothing else: a mail client that opens on
// every click gets in the way of a visitor who only wants the address. So the
// address becomes a button and not a link: a browser shows a link's target on
// hover, and a `mailto:` there would promise that mail client. Hover and
// keyboard focus say "copy" instead. Without script the address is plain text.
export function wireEmailCopy(link: HTMLAnchorElement, status: HTMLElement): void {
  const address = shownAddress(link);
  let hide = 0;
  let empty = 0;

  // Says what using the address does. A screen reader gets it as the button's
  // description; style.css shows it beside the address on hover and on focus.
  const hint = document.createElement("span");
  hint.id = "copy-hint";
  hint.className = "hint";
  hint.textContent = "copy";
  hint.setAttribute("aria-hidden", "true");
  status.after(hint);

  link.setAttribute("role", "button");
  link.setAttribute("aria-describedby", hint.id);
  link.tabIndex = 0;

  // Shown by script, not by a CSS sibling rule: WebKit did not restyle the
  // hint from `.email:hover ~ ...`. A touch has no hover, so only a mouse counts.
  let pointer = false;
  let focused = false;
  const showHint = (): void => {
    hint.classList.toggle("is-on", pointer || focused);
  };
  link.addEventListener("pointerenter", (event) => {
    pointer = event.pointerType === "mouse";
    showHint();
  });
  link.addEventListener("pointerleave", () => {
    pointer = false;
    showHint();
  });
  link.addEventListener("focus", () => {
    focused = link.matches(":focus-visible");
    showHint();
  });
  link.addEventListener("blur", () => {
    focused = false;
    showHint();
  });

  const confirm = (): void => {
    window.clearTimeout(hide);
    window.clearTimeout(empty);
    // "copied" takes the hint's place; the hint is out of the layout meanwhile.
    hint.hidden = true;
    status.textContent = "copied";
    status.classList.add("is-on");
    hide = window.setTimeout(() => {
      status.classList.remove("is-on");
      // Emptied once faded, so a screen reader announces the next copy as well.
      empty = window.setTimeout(() => {
        status.textContent = "";
        hint.hidden = false;
      }, FADE_MS);
    }, SHOWN_MS);
  };

  // Where the browser cannot copy, the address is left selected, ready to copy by hand.
  const select = (): void => {
    window.getSelection()?.selectAllChildren(link);
  };

  const copy = (): void => {
    if (!("clipboard" in navigator)) {
      select();
      return;
    }
    navigator.clipboard.writeText(address).then(confirm, (error: unknown) => {
      // The browser refused: no permission, or the page is not focused.
      if (!(error instanceof DOMException)) throw error;
      select();
    });
  };

  link.addEventListener("click", copy);
  // A button answers to Enter and to Space. Space would otherwise scroll the page.
  link.addEventListener("keydown", (event) => {
    if (event.repeat || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    copy();
  });
}
