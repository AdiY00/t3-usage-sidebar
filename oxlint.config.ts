import { defineCodingKitConfig } from "coding-kit";

export default defineCodingKitConfig({
  runtime: ["node"],
  style: "effect",
  kind: "cli",
  packages: {
    // The kit's own checks, in the style that they are written in.
    scripts: { runtime: ["node"], style: "plain", schema: "none", kind: "cli" },
    // T3 provides React, and an Effect runtime would only make the page heavier.
    "src/sidebar": { runtime: ["browser"], style: "plain", schema: "none", frontend: "react", kind: "library" },
  },
});
