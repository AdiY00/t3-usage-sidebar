import { defineCodingKitConfig } from "coding-kit";

export default defineCodingKitConfig({
  runtime: ["node"],
  style: "effect",
  kind: "cli",
  packages: {
    // T3 provides React, and an Effect runtime would only make the page heavier.
    "src/sidebar": { runtime: ["browser"], style: "plain", schema: "none", frontend: "react", kind: "library" },
  },
});
