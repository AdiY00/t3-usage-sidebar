import { expect, test } from "vitest";

import { isRefreshKey, refreshAriaKey, refreshKeyLabel } from "./refresh-key.ts";

const key = (overrides: Partial<Parameters<typeof isRefreshKey>[0]> = {}) => ({
  key: "U",
  code: "KeyU",
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  shiftKey: true,
  isComposing: false,
  target: null,
  ...overrides,
});

test("uses Cmd+Shift+U on macOS and Alt+Shift+U elsewhere", () => {
  expect(refreshKeyLabel("MacIntel")).toBe("⇧⌘U");
  expect(refreshAriaKey("MacIntel")).toBe("Meta+Shift+U");
  expect(refreshKeyLabel("Linux x86_64")).toBe("Alt+Shift+U");
  expect(refreshAriaKey("Linux x86_64")).toBe("Alt+Shift+U");
});

test("matches the refresh shortcut on macOS and ignores other modifiers", () => {
  expect(isRefreshKey(key({ metaKey: true }), "MacIntel")).toBe(true);
  expect(isRefreshKey(key({ metaKey: true, key: "ו", code: "KeyU" }), "MacIntel")).toBe(true);
  expect(isRefreshKey(key({ metaKey: true, altKey: true }), "MacIntel")).toBe(false);
  expect(isRefreshKey(key({ ctrlKey: true }), "MacIntel")).toBe(false);
  expect(isRefreshKey(key({ metaKey: true, shiftKey: false }), "MacIntel")).toBe(false);
  expect(isRefreshKey(key({ metaKey: true, isComposing: true }), "MacIntel")).toBe(false);
});

test("matches Alt+Shift+U outside macOS", () => {
  expect(isRefreshKey(key({ altKey: true }), "Linux x86_64")).toBe(true);
  expect(isRefreshKey(key({ ctrlKey: true }), "Linux x86_64")).toBe(false);
  expect(isRefreshKey(key({ metaKey: true }), "Linux x86_64")).toBe(false);
  expect(isRefreshKey(key({ altKey: true, ctrlKey: true }), "Linux x86_64")).toBe(false);
});
