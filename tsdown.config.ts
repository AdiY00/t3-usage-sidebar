import { defineConfig } from "tsdown";

export default defineConfig([
  {
    entry: ["src/cli.ts"],
    target: "node22",
    minify: true,
    // Everything is in the file, so npx downloads one small package and nothing else.
    deps: { onlyImport: [], onlyBundle: ["effect", "@effect/platform-node", "@effect/platform-node-shared"] },
    // Effect's license asks for a copy of it next to its code.
    copy: [{ from: "node_modules/effect/LICENSE", to: "dist", rename: "effect.LICENSE" }],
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
