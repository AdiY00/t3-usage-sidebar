import { expect, test } from "vitest";

import { collapseBelow, heightIn, savedHeight, shouldCollapse } from "./height.ts";

test("the height follows the window until you choose one", () => {
  expect([500, 700, 1200].map((viewport) => heightIn(viewport, null))).toStrictEqual([210, 294, 340]);
});

test("a chosen height stays between a useful minimum and most of the window", () => {
  expect([10, 200, 5000].map((chosen) => heightIn(1000, chosen))).toStrictEqual([80, 200, 600]);
  // The same choice in a smaller window, and in one that is smaller than any sidebar.
  expect([400, 100].map((viewport) => heightIn(viewport, 600))).toStrictEqual([240, 80]);
});

test("dragging below the collapse threshold snaps closed", () => {
  expect([0, collapseBelow - 1, collapseBelow, 80].map(shouldCollapse)).toStrictEqual([true, true, false, false]);
});

test("a saved height that makes no sense counts as none", () => {
  expect(["240", null, "", "tall", "-5", "Infinity"].map(savedHeight)).toStrictEqual([
    240,
    null,
    null,
    null,
    null,
    null,
  ]);
});
