const isMac = (platform = typeof navigator === "undefined" ? "" : navigator.platform) => platform.startsWith("Mac");

/** Label shown on the refresh button: Cmd+Shift+U on macOS, Alt+Shift+U elsewhere (avoiding Linux Ctrl+Shift+U). */
export const refreshKeyLabel = (platform?: string) => (isMac(platform) ? "⇧⌘U" : "Alt+Shift+U");

/** ARIA keyshortcuts value matching `isRefreshKey`. */
export const refreshAriaKey = (platform?: string) => (isMac(platform) ? "Meta+Shift+U" : "Alt+Shift+U");

/** Matches letter U on Latin and non-Latin keyboard layouts. */
const isLetterU = (event: Pick<KeyboardEvent, "key" | "code">) =>
  event.key.toLowerCase() === "u" || (event.code === "KeyU" && !/^[a-z]$/i.test(event.key));

/** Whether `event` is the usage refresh shortcut and should fire (mirrors T3's `!terminalFocus` on `usage.open`). */
export function isRefreshKey(
  event: Pick<KeyboardEvent, "key" | "code" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey" | "isComposing" | "target">,
  platform?: string,
) {
  if (event.isComposing || !event.shiftKey || !isLetterU(event)) return false;
  const modifiers = isMac(platform)
    ? event.metaKey && !event.ctrlKey && !event.altKey
    : event.altKey && !event.ctrlKey && !event.metaKey;
  if (!modifiers) return false;
  const target = typeof Element !== "undefined" && event.target instanceof Element ? event.target : null;
  return target === null || target.closest("[data-terminal-owner]") === null;
}
