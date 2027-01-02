import { oxfmtConfig } from "coding-kit";

// The kit's copy stays as it is, so that scripts/check-drift.ts can compare it.
export default oxfmtConfig({ ignorePatterns: [".github/actionlint.yaml"] });
