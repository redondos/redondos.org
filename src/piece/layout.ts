export type Box = { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
export type Glyph = { readonly char: string; readonly x: number; readonly y: number };

export type NameLayout = {
  readonly glyphs: readonly Glyph[];
  readonly box: Box;
  readonly lines: number;
  readonly unit: number;
  readonly font: { readonly weight: string; readonly family: string };
};

// Reads where the browser put each letter of the (invisible) heading, relative
// to the canvas. CSS stays in charge of size, wrapping and position; the
// particles only follow it.
export function measureName(name: HTMLElement, canvas: DOMRect): NameLayout | undefined {
  const style = getComputedStyle(name);
  const unit = Number.parseFloat(style.fontSize);
  const glyphs: Glyph[] = [];
  const tops = new Set<number>();
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;

  const range = document.createRange();
  const walker = document.createTreeWalker(name, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.nodeValue ?? "";
    for (let index = 0; index < text.length; index++) {
      const char = text.charAt(index);
      if (char.trim() === "") continue;
      range.setStart(node, index);
      range.setEnd(node, index + 1);
      const rect = range.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      glyphs.push({ char, x: rect.left - canvas.left, y: rect.top - canvas.top });
      tops.add(Math.round(rect.top));
      left = Math.min(left, rect.left);
      top = Math.min(top, rect.top);
      right = Math.max(right, rect.right);
      bottom = Math.max(bottom, rect.bottom);
    }
  }

  if (glyphs.length === 0 || !(unit > 0)) return undefined;
  return {
    glyphs,
    box: { x: left - canvas.left, y: top - canvas.top, width: right - left, height: bottom - top },
    lines: tops.size,
    unit,
    font: { weight: style.fontWeight, family: style.fontFamily },
  };
}
