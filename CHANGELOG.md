# Changelog

## 0.3.2

- **Keeps working when T3's app gets a new name on macOS:** an update can turn `T3 Code (Beta)` into `T3 Code (Nightly)`. The background job looked for the old name and stopped, and now it finds the new one. Run `npx t3-usage-sidebar@latest` once to get this.

## 0.3.1

- **Works with T3 Code 0.1.19:** T3 builds its web client in a new way, and the patch now finds its places in both. Checked with the nightly of January 2, 2027. T3 Code 0.1.18 still works.

## 0.3.0

- **Reorder providers:** drag any provider header to change its order in the sidebar, or focus a header and press `Alt ↑` / `Alt ↓`. Your order is saved across reloads and keeps hidden providers' places.

## 0.2.0

Built for T3 Code 0.1.18 (and still works with 0.1.17).

- **Works with T3 Code 0.1.18:** updated the main-module patch to find `serverConfigsAtom` in 0.1.18 and avoid name shadowing in the sidebar footer.
- **Resize and collapse the usage list:** drag the handle above the limits (or use the arrow keys) to adjust its height between 80px and 60% of the window; double-click (or drag past the bottom) to collapse and expand while remembering your height, and `Alt`+double-click (or `Home`) to reset to the default height.
- **Explain missing countdowns:** limits whose window hasn't started yet show `idle`, and stale limits past their reset time show `reset`, with explanatory tooltips.
- **Refresh shortcut:** press `⇧ ⌘ U` on macOS (`Alt Shift U` elsewhere) to refresh usage limits for all accounts, shown next to the refresh button.
- **Cleaner layout and grouping:** all bars in a section align to the same right edge, and long scoped limits (such as "Claude and GPT session" / "Claude and GPT weekly") group under a shared heading as Session and Weekly.

## 0.1.0

The first npm release, built for T3 Code 0.1.17.

- **Every limit in the T3 sidebar:** Codex, Claude, OpenCode and Antigravity, with the time until each reset.
- **Several accounts:** one row for each, in the color you gave it in T3.
- **A line on each bar** marks an even pace, so you see when you go too fast.
- **Refresh all accounts with one click:** below the limits you see how old they are.
- **A menu for each provider** sets the effort and the model for all its accounts at once.
- **`npx t3-usage-sidebar` installs it** on macOS, Linux and Windows (in WSL), and a background job builds it again after each T3 update.
