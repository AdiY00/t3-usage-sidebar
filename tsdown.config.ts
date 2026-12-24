import { defineConfig } from "tsdown";

export default defineConfig([
  {
    entry: ["src/cli.ts"],
    target: "node22",
    deps: { onlyImport: [] },
    publint: { strict: true },
    failOnWarn: true,
  },
  {
    // T3 has its own React, so the sidebar is a function that gets its modules from T3.
    entry: ["src/sidebar/sidebar.tsx"],
    format: "cjs",
    platform: "neutral",
    target: "es2024",
    dts: false,
    deps: { neverBundle: ["react", "react/jsx-runtime", "virtual:t3"] },
    copy: ["src/sidebar/sidebar.css"],
    banner: "function createSidebar(modules) {\nconst exports = {}, require = (name) => modules[name];",
    footer: "return exports.Sidebar;\n}",
  },
]);
