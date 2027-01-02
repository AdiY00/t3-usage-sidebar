/** The least that is still useful: a provider's name and two of its limits. */
const smallest = 80;

/** Dragging past this point snaps the list closed. @internal Exported for its test. */
export const collapseBelow = smallest / 2;

/** Leaves T3's threads at least 40% of the window, whatever was chosen in a larger one. */
export const largest = (viewport: number) => Math.max(smallest, Math.round(viewport * 0.6));

/** How high the list of providers can get. `chosen` is null until you drag the line above it. */
export function heightIn(viewport: number, chosen: number | null) {
  const height = chosen ?? Math.min(340, viewport * 0.42);
  return Math.round(Math.min(largest(viewport), Math.max(smallest, height)));
}

/** Whether a dragged height should snap closed instead of clamping at `smallest`. */
export const shouldCollapse = (dragged: number) => dragged < collapseBelow;

/** Reads a saved height, or null if there is none that makes sense. */
export function savedHeight(text: string | null) {
  const height = Number(text);
  return Number.isFinite(height) && height > 0 ? height : null;
}
