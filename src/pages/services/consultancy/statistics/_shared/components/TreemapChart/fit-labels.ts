// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * The names on the leaves of the treemap.
 *
 * Carbon writes a name on one line and cuts it at the edge of its leaf. Here
 * a name is broken at its words into lines no longer than its leaf is wide.
 * A name that does not fit even so is left as Carbon wrote it, and the style
 * sheet hides every name that is not in lines (TreemapChart.scss): a leaf
 * carries its whole name or none. The tooltip and the table of the chart
 * name them all.
 */

/** From one line to the next, at the 12 px type of the chart. */
const LINE = 16;
/** What the last line needs below its baseline. */
const BELOW = 5;

/**
 * Breaks the names of a drawn treemap into lines. It reads the size the
 * leaves have at that moment, so it is called again whenever they are drawn.
 */
export function fitLabels(chart: Element): void {
  for (const text of chart.querySelectorAll<SVGTextElement>('[data-name="leaf"] text')) {
    const leaf = text.parentElement?.querySelector('rect');
    const name = text.textContent ?? '';
    // Where Carbon starts the name. The same distance is held at the right edge.
    const x = Number(text.getAttribute('x'));
    const y = Number(text.getAttribute('y'));
    const room = Number(leaf?.getAttribute('width')) - 2 * x;
    const fits = (line: string) => {
      text.textContent = line.trimEnd();
      return text.getComputedTextLength() <= room;
    };

    // A line ends after a space, a hyphen or a slash, and keeps it.
    const lines: string[] = [];
    for (const word of name.match(/[^\s/-]*[\s/-]?/g) ?? []) {
      const longer = (lines.at(-1) ?? '') + word;
      if (lines.length > 0 && fits(longer)) lines[lines.length - 1] = longer;
      else if (word !== '') lines.push(word);
    }

    const height = y + (lines.length - 1) * LINE + BELOW;
    const whole = height <= Number(leaf?.getAttribute('height')) && lines.every(fits);
    text.textContent = name;
    if (!whole) continue;
    text.replaceChildren(
      ...lines.map((line, index) => {
        const span = document.createElementNS(text.namespaceURI, 'tspan');
        span.setAttribute('x', String(x));
        span.setAttribute('y', String(y + index * LINE));
        span.textContent = line;
        return span;
      })
    );
  }
}
