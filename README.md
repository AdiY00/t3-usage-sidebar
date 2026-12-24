# T3 Usage Sidebar

See how much is left of every provider limit, right in the [T3 Code](https://t3.codes) sidebar.

```sh
npx t3-usage-sidebar
```

Then, in T3, choose **View → Use Custom Frontend…**, select the folder that the command prints, and choose **Trust and Use**. That is all: it rebuilds itself after each T3 update.

![Codex, Claude, OpenCode and Antigravity with their limits and reset countdowns](screenshot.png)

- **Bar:** how much is left. It follows T3’s **Show usage consumed** setting.
- **Line on the bar:** an even pace. If the bar ends before the line, you are using it too fast.
- **Time:** when the limit resets.
- **Hover a row:** all of its limits, and when it runs out if you keep this pace. A limit for only some models stays here until you use it.

## Several accounts

Each account gets a row, in the color you gave it in T3.

![Four Claude accounts, each with its own session and weekly bar](accounts.png)

## Set the effort and model for every account

Click a provider’s name. T3 remembers the effort per account, so without this an account you haven’t used yet starts on the model’s own default.

![The Claude menu with a model and an effort for all four accounts](menu.png)

The provider behind T3’s default account also shows its models. That choice becomes T3’s default for new threads, also in projects that had the same default. Existing threads don’t change.

## What you need

Node.js 22 or later, and T3 Code. Built for T3 Code 0.1.17.

| System | Before you run the command |
| --- | --- |
| macOS | Nothing. With more than one T3 app, set `T3_APP=/path/to/T3.app`. |
| Linux | Open T3. An AppImage has files only while it is open. |
| Windows | Open a WSL project in T3. Run the command in WSL with systemd, with `T3_WINDOWS_HOME=/mnt/c/Users/YOU` in front. |

## If something is wrong

- **The sidebar is broken:** choose **Restore bundled frontend** in T3, or select the build before it, `~/.t3/frontends/sidebar-usage-previous`.
- **Something is off after a T3 update:** run `npx t3-usage-sidebar@latest`.
- **See what the background job did:** `~/.local/share/t3-sidebar/update.log` on macOS, `journalctl --user -u t3-sidebar` on Linux.
- **Remove it:** `npx t3-usage-sidebar uninstall`, then **Restore bundled frontend** in T3.

## How it works

This is an unofficial patch. It copies T3’s web client from your computer, adds the sidebar, and writes the result as a [custom frontend](https://t3.codes/docs/custom-frontends). The installed app stays as it is.

T3’s code is minified, so [`src/patch`](src/patch) finds what it needs by the code around it. If a T3 update moves something, the patch stops and your current build stays. The background job (launchd or systemd) checks for a new T3 every five minutes. It never downloads anything.

The sidebar reads only what T3 already shows and sends nothing anywhere.

## Develop

With Node.js 26 and [pnpm](https://pnpm.io/installation):

```sh
pnpm install
pnpm verify
node dist/cli.mjs
```

| Part | What it is |
| --- | --- |
| [`src/sidebar`](src/sidebar) | What you see in T3: ordinary React. T3 provides `react` and `virtual:t3` when it runs. |
| [`src/patch`](src/patch) | Finds the right places in T3’s code. Look here first when a T3 update breaks something. |
| [`src/publish.ts`](src/publish.ts) | Writes the patched copy, and keeps the build before it. |
| [`src/job`](src/job) | The background job, for launchd and systemd. |
| [`src/t3.ts`](src/t3.ts) | Finds T3 on macOS, Linux and Windows. |

The installer uses [Effect](https://effect.website), and [coding-kit](https://github.com/WolfieLeader/coding-kit) sets up the checks that `pnpm verify` runs.
