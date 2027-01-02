import { knipConfig } from "coding-kit";

export default knipConfig({
  // verify.ts starts the other checks by their path, and CI starts one.
  entry: ["scripts/*.ts"],
  // With `--production`, Knip skips what has a `!` at both ends: nothing of it is in the package.
  project: ["**/*.{ts,tsx,mts}!", "!scripts/**!"],
});
