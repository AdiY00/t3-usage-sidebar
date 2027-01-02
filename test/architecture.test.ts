import { checkArchitecture } from "coding-kit/architecture";
import { expect, it } from "vitest";

// The installer needs Node, and T3's page has none. What runs in T3 is a build of its own.
it("keeps the installer and the code that runs in T3 apart", () => {
  expect(checkArchitecture({ modules: ["src", "src/sidebar"], roots: ["test"], entries: [] })).toStrictEqual([]);
});
