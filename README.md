<div align="center">
<img src="https://raw.githubusercontent.com/AdiY00/t3-usage-sidebar/main/assets/t3-usage-sidebar-banner.svg" align="center" alt="banner" />

<h1 align="center">t3-usage-sidebar</h1>

<p align="center">
  See how much is left of every provider limit,<br/>
  right in the T3 Code sidebar.
</p>

<a href="https://opensource.org/licenses/MIT" rel="nofollow"><img src="https://img.shields.io/github/license/AdiY00/t3-usage-sidebar?color=DC343B" alt="License"></a>
<a href="https://www.npmjs.com/package/t3-usage-sidebar" rel="nofollow"><img src="https://img.shields.io/npm/v/t3-usage-sidebar?color=0078D4" alt="npm version"></a>
<a href="https://www.npmjs.com/package/t3-usage-sidebar" rel="nofollow"><img src="https://img.shields.io/npm/dt/t3-usage-sidebar.svg?color=03C03C" alt="npm downloads"></a>
<a href="https://github.com/AdiY00/t3-usage-sidebar" rel="nofollow"><img src="https://img.shields.io/github/stars/AdiY00/t3-usage-sidebar" alt="stars"></a>

</div>

<p align="center">
  <img src="https://raw.githubusercontent.com/AdiY00/t3-usage-sidebar/main/screenshot.png" width="400" alt="Codex, Claude, OpenCode and Antigravity with their limits and reset countdowns" />
</p>

## Highlights ✨

- **Every limit in one place** — Codex, Claude, OpenCode and Antigravity, with the time until each reset
- **Shows if you go too fast** — a line on each bar marks an even pace
- **Several accounts** — one row each, in the color you gave it in T3
- **One menu per provider** — set the effort and the model for all its accounts at once
- **Rebuilds itself** after each T3 update
- **One click refreshes everything** — and you see how old the numbers are
- **Private** — it reads only what T3 already shows, and sends nothing anywhere

## Installation 📦

Requires Node.js 22 or later, and T3 Code. Built for T3 Code 0.1.18.

```bash
npx t3-usage-sidebar
```

| System | Before you run the command |
| --- | --- |
| macOS | Nothing. With more than one T3 app, set `T3_APP=/path/to/T3.app`. |
| Linux | Open T3. An AppImage has files only while it is open. |
| Windows | Open a WSL project in T3. Run the command in WSL with systemd, with `T3_WINDOWS_HOME=/mnt/c/Users/YOU` in front. |

## Quick Start 🚀

1. In T3, choose **View → Use Custom Frontend…**
2. Select the folder that the command printed.
3. Choose **Trust and Use**.

That is all: it rebuilds itself after each T3 update.

## Reading the Sidebar 📖

- **Bar:** how much is left. It follows T3's **Show usage consumed** setting.
- **Line on the bar:** an even pace. If the bar ends before the line, you are using it too fast.
- **Time:** when the limit resets. Two words can stand in its place:
  - **idle:** you haven't used the limit yet. Its time starts with the first use, so there is no reset to count down to.
  - **reset:** the limit was reset after T3 last read it, so the bar is out of date. Refresh to see the new one.
- **Hover a row:** all of its limits, and when it runs out if you keep this pace. A limit for only some models stays here until you use it.
- **Updated 4m ago:** the age of the oldest number. Click it—or press `⇧ ⌘ U` on macOS (`Alt Shift U` elsewhere)—to read the limits of all accounts again. If it stays old, one account can't be read: hover its row to see its age.
- **Order of the providers:** drag a provider's name row up or down. With the keyboard, focus its name and press `Alt` + `↑` or `↓`. The order is remembered.
- **Handle at the top:** drag it to change the height, and the limits scroll if they don't fit. Double-click (or drag all the way down) to collapse and expand it while remembering your height; `Alt` + double-click (or `Home`) brings back the usual height. The arrow keys, `Enter`, and `Space` work too. For the width, drag the edge of T3's sidebar.

### Several accounts

<p align="center">
  <img src="https://raw.githubusercontent.com/AdiY00/t3-usage-sidebar/main/accounts.png" width="400" alt="Four Claude accounts, each with its own session and weekly bar" />
</p>

### The effort and model for every account

Click a provider's name. T3 remembers the effort per account, so without this an account you haven't used yet starts on the model's own default.

<p align="center">
  <img src="https://raw.githubusercontent.com/AdiY00/t3-usage-sidebar/main/menu.png" width="700" alt="The Claude menu with a model and an effort for all four accounts" />
</p>

The provider behind T3's default account also shows its models. That choice becomes T3's default for new threads, also in projects that had the same default. Existing threads don't change.

## If Something Is Wrong 🩹

- **The sidebar is broken:** choose **Restore Bundled Frontend** in T3, or select the build before it, `~/.t3/frontends/sidebar-usage-previous`.
- **Something is off after a T3 update:** run `npx t3-usage-sidebar@latest`.
- **See what the background job did:** `~/.local/share/t3-sidebar/update.log` on macOS, `journalctl --user -u t3-sidebar` on Linux.
- **Remove it:** `npx t3-usage-sidebar uninstall`, then **Restore Bundled Frontend** in T3.

## How It Works 🔧

This is an unofficial patch. It copies T3's web client from your computer, adds the sidebar, and writes the result as a [custom frontend](https://t3.codes/docs/custom-frontends). The installed app stays as it is.

If a T3 update moves something that the patch needs, the patch stops and your current build stays. The background job (launchd or systemd) checks for a new T3 every five minutes. It never downloads anything.

## Development 🛠️

Requires Node.js 26 and [pnpm](https://pnpm.io/installation).

```bash
pnpm install
pnpm verify
node dist/cli.mjs
```

| Part | What it is |
| --- | --- |
| [`src/sidebar`](https://github.com/AdiY00/t3-usage-sidebar/tree/main/src/sidebar) | What you see in T3: ordinary React |
| [`src/patch`](https://github.com/AdiY00/t3-usage-sidebar/tree/main/src/patch) | Finds the right places in T3's code. Look here first when a T3 update breaks something |
| [`src/publish.ts`](https://github.com/AdiY00/t3-usage-sidebar/blob/main/src/publish.ts) | Writes the patched copy, and keeps the build before it |
| [`src/job`](https://github.com/AdiY00/t3-usage-sidebar/tree/main/src/job) | The background job, for launchd and systemd |

The installer uses [Effect](https://effect.website), and [coding-kit](https://github.com/WolfieLeader/coding-kit) sets up the checks.

**To release:** in a pull request, set the version in `package.json` and add `## <version>` to `CHANGELOG.md`. After the merge, a maintainer runs the **Publish** workflow on `main` (Actions → Publish → Run workflow). It publishes to npm, then creates the tag `v<version>` and the GitHub Release.

## Contributions 🤝

- Open an [issue](https://github.com/AdiY00/t3-usage-sidebar/issues) or feature request
- Submit a PR to improve the package
- Star the repo if you find it useful

<div align="center">
<br/>

Crafted carefully by [AdiY00](https://github.com/AdiY00) and [WolfieLeader](https://github.com/WolfieLeader)

This project is licensed under the [MIT License](https://opensource.org/licenses/MIT).

</div>
