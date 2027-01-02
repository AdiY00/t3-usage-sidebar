# AGENTS.md

Provider usage limits in the T3 Code sidebar, as an unofficial patch of its web client. The [README](README.md) says what it does and where the code is.

- `pnpm verify` checks what you changed, and the pre-push hook runs it again. `pnpm verify --full` checks everything, as CI does after a merge. Neither opens T3, so also run `node dist/cli.mjs`, select the folder in T3, and look at the sidebar.
- **Change T3's code as little as possible.** Find the place in `src/patch`, and do the rest in `src/sidebar`. When a place isn't found, the patch stops and the current build stays.
- **It stays private:** it reads only what T3 already shows, and sends nothing anywhere.
- This repository is public: no private names, paths, ticket numbers or secrets. The pre-push hook looks for local paths and, with `betterleaks`, for secrets.
- **To release,** a pull request sets the version in `package.json` and adds `## <version>` to `CHANGELOG.md`. After the merge, a maintainer runs the **Publish** workflow on `main` (`workflow_dispatch`). It publishes to npm via OIDC and creates the tag and GitHub Release. Never trigger Publish or run `npm publish` yourself.
- **[T3 Shortcuts](https://github.com/WolfieLeader/t3-shortcuts) has the same installer:** `src/run.ts`, `src/errors.ts`, `src/job`, and most of `src/cli.ts`, `src/publish.ts` and `src/t3.ts`. Fix a bug in both.
- **The checks come from [coding-kit](https://github.com/WolfieLeader/coding-kit) v0.7.0.** `.coding-kit.json` lists the files that stay the kit's, and `verify` fails when one is edited without an override that says why. The workflows and `tools/tools.tsv` are adapted: merge those by hand in an upgrade.
- [`REVIEW.md`](REVIEW.md) says what a reviewer looks at.
