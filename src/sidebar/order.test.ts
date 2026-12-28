import { afterEach, expect, test, vi } from "vitest";

import { loadOrder, mergeOrder, moveProvider, orderProviders, saveOrder, savedOrder, stepProvider } from "./order.ts";

const order = ["codex", "claudeAgent", "opencode"];

afterEach(() => {
  vi.unstubAllGlobals();
});

test("a saved order that makes no sense counts as none", () => {
  expect([null, "", "{", "null", '{"a":1}', '"codex"', "[1,null]"].map(savedOrder)).toStrictEqual(
    Array.from({ length: 7 }, () => []),
  );
  expect(savedOrder('["codex",7,"opencode","codex"]')).toStrictEqual(["codex", "opencode"]);
});

test("the order survives a reload, and blocked storage is no order", () => {
  const items = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => items.set(key, value),
  });
  expect(loadOrder()).toStrictEqual([]);
  saveOrder(order);
  expect(loadOrder()).toStrictEqual(order);
  expect([...items.keys()]).toStrictEqual(["t3-usage-sidebar:order"]);

  const blocked = () => {
    throw new Error("blocked");
  };
  vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
  expect(loadOrder()).toStrictEqual([]);
  expect(() => saveOrder(order)).not.toThrow();
});

test("providers follow the saved order, with new ones at the end as they came", () => {
  const providers = ["new", "codex", "other", "opencode"].map((driver) => ({ driver }));
  const drivers = (saved: string[]) => orderProviders(providers, saved).map(({ driver }) => driver);
  expect(drivers([])).toStrictEqual(["new", "codex", "other", "opencode"]);
  expect(drivers(["opencode", "gone", "codex"])).toStrictEqual(["opencode", "codex", "new", "other"]);
});

test("a moved provider takes the place of the other one", () => {
  expect(moveProvider(order, "codex", "opencode")).toStrictEqual(["claudeAgent", "opencode", "codex"]);
  expect(moveProvider(order, "opencode", "codex")).toStrictEqual(["opencode", "codex", "claudeAgent"]);
  expect(moveProvider(order, "codex", "codex")).toStrictEqual(order);
  expect(moveProvider(order, "gone", "codex")).toStrictEqual(order);
  expect(moveProvider(order, "codex", "gone")).toStrictEqual(order);
});

test("a step stops at the ends", () => {
  expect(stepProvider(order, "claudeAgent", -1)).toStrictEqual(["claudeAgent", "codex", "opencode"]);
  expect(stepProvider(order, "claudeAgent", 1)).toStrictEqual(["codex", "opencode", "claudeAgent"]);
  expect(stepProvider(order, "codex", -1)).toStrictEqual(order);
  expect(stepProvider(order, "opencode", 1)).toStrictEqual(order);
  expect(stepProvider(order, "gone", 1)).toStrictEqual(order);
});

test("a provider that isn't shown now keeps its place", () => {
  expect(mergeOrder(["codex", "gone", "opencode"], ["opencode", "codex", "new"])).toStrictEqual([
    "opencode",
    "gone",
    "codex",
    "new",
  ]);
  expect(mergeOrder([], order)).toStrictEqual(order);
});
