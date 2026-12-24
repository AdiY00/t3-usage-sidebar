# T3 Usage Sidebar

See your provider limits above the original **Usage** button in T3 Code. Each row shows a percentage, a pace marker, and the time until reset. Hover a row for the details. If you are using a limit faster than it resets, the tooltip also says when it runs out.

![T3 sidebar showing Codex, Claude, OpenCode and Antigravity usage with reset countdowns](screenshot.png)

Several accounts of one provider get a row each. What is left has the color you gave the account in T3; what is used has the provider’s color.

![Four Claude accounts, each with its own session and weekly bar](accounts.png)

A limit that covers only some models stays in the tooltip until you use it.

Click a provider’s name to set the effort for all its accounts at once. T3 remembers effort per account, so without this an account you haven’t used yet starts on the model’s own default. The provider behind T3’s default account also shows its models: that choice becomes T3’s default for new threads. Projects follow if they had the same default. Existing threads don’t change.

![The Claude menu with a model and an effort for all four accounts](menu.png)

The sidebar follows T3’s **Show usage consumed** setting. It reads the provider data already available to T3 and refreshes the countdowns every 30 seconds.

## How it works

This unofficial patch builds a [custom desktop frontend](https://t3.codes/docs/custom-frontends) from your local T3 installation. It leaves the installed app intact. A systemd user timer (launchd on macOS) checks for changes every five minutes and keeps one previous build.

Developed against T3 Code 0.1.17. The patch depends on internal JavaScript names and patterns that can change between releases. If matching or syntax checks fail, the current build stays in place. A successful build can still have runtime issues. Review the code before trusting a custom frontend.

## Install on macOS

You need Python 3 (`xcode-select --install`). T3 itself does the syntax check, so Node.js is not required.

```sh
./install-macos.sh
```

The script adds a launchd agent that rebuilds the frontend within five minutes of a T3 update. Its log is `~/.local/share/t3-sidebar/update.log`. If you have more than one T3 app, set `T3_APP=/path/to/T3.app` first. Then select `~/.t3/frontends/sidebar-usage` as described below. To stop updates, run `launchctl bootout gui/$(id -u)/t3-sidebar` and delete `~/Library/LaunchAgents/t3-sidebar.plist`.

## Install on Linux or Windows

Use Linux or WSL with systemd user services, Python 3, and Node.js. Run these commands from the repository root. This installs the updater under your user account and replaces any earlier copy of these scripts and units.

```sh
mkdir -p ~/.local/share/t3-sidebar ~/.config/systemd/user
cp update.py source.js view.js ~/.local/share/t3-sidebar/
cp t3-sidebar.service t3-sidebar.timer ~/.config/systemd/user/
printf 'T3_SIDEBAR_NODE="%s"\n' "$(command -v node)" > ~/.config/t3-sidebar.env
```

**Linux AppImage** — Launch T3 from `~/.local/share/t3code/T3-Code.AppImage`. For another location, add `T3_APPIMAGE=/absolute/path/to/T3-Code.AppImage` to `~/.config/t3-sidebar.env`. The updater reads the mounted AppImage while the desktop is running.

**Windows with WSL** — Open a WSL environment in T3 so it installs the matching runtime. Add your Windows profile directory to the configuration, replacing `YOUR_NAME` below. The updater expects the standard per-user installation under `AppData/Local/Programs/t3code`.

```sh
echo 'T3_WINDOWS_HOME="/mnt/c/Users/YOUR_NAME"' >> ~/.config/t3-sidebar.env
```

**Both platforms** — Build the frontend and enable updates.

```sh
systemctl --user daemon-reload
systemctl --user start t3-sidebar.service
systemctl --user enable --now t3-sidebar.timer
journalctl --user -u t3-sidebar.service -n 10 --no-pager
```

After the first successful build, open **View → Use Custom Frontend…** in T3 Code. Select the folder for your platform and choose **Trust and Use**.

| Platform | Folder |
| --- | --- |
| macOS | `~/.t3/frontends/sidebar-usage` |
| Linux | `~/.t3/frontends/sidebar-usage` |
| Windows | `C:\Users\YOUR_NAME\.t3\frontends\sidebar-usage` |

## Updates and recovery

The timer tracks your local T3 installation while the user service manager is running. It does not download code from GitHub. To update this patch, pull the repository, copy the scripts and units again, reload systemd, and restart the service.

If a build breaks, choose **Restore bundled frontend** in T3 or select the sibling `sidebar-usage-previous` folder if available. To stop automatic updates, run `systemctl --user disable --now t3-sidebar.timer`.

Run `python3 -m unittest` to test build rotation and protection of unmanaged folders, and `node --test` to test how the menu saves its choices.
