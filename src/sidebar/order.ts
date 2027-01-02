const storageKey = "t3-usage-sidebar:order";

/** Reads a saved order of drivers. It is empty if there is none that makes sense. @internal Exported for its test. */
export function savedOrder(text: string | null): string[] {
  try {
    const order: unknown = JSON.parse(text ?? "[]");
    return Array.isArray(order) ? [...new Set(order.filter((driver) => typeof driver === "string"))] : [];
  } catch {
    return [];
  }
}

export function loadOrder() {
  try {
    return savedOrder(localStorage.getItem(storageKey));
  } catch {
    return [];
  }
}

export function saveOrder(order: string[]) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(order));
  } catch {
    // Without storage, the order lasts until T3 reloads.
  }
}

/** Sorts providers by the saved order. New ones come last, in the order they had. */
export function orderProviders<T extends { driver: string }>(providers: T[], saved: string[]) {
  const place = ({ driver }: T) => (saved.includes(driver) ? saved.indexOf(driver) : saved.length);
  return providers.toSorted((a, b) => place(a) - place(b));
}

/** Moves a provider to the place of another: after it on the way down, before it on the way up. */
export function moveProvider(order: string[], fromDriver: string, toDriver: string) {
  const from = order.indexOf(fromDriver);
  const to = order.indexOf(toDriver);
  return from === -1 || to === -1 ? order : order.toSpliced(from, 1).toSpliced(to, 0, fromDriver);
}

export function stepProvider(order: string[], driver: string, delta: number) {
  const to = order[order.indexOf(driver) + delta];
  return to === undefined ? order : moveProvider(order, driver, to);
}

/** Puts the order you see into the saved one, where a provider that isn't shown now keeps its place. */
export function mergeOrder(saved: string[], shown: string[]) {
  const rest = [...shown];
  const merged = saved.map((driver) => (shown.includes(driver) ? (rest.shift() ?? driver) : driver));
  return [...merged, ...rest];
}
