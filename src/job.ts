// Runs `update` every five minutes in the background.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

import { asNode, findExecutable, windowsHome } from "./t3.ts";

const name = "t3-sidebar";
const folder = join(homedir(), ".local/share", name);
const cli = join(folder, "cli.mjs");

export function installJob() {
  // npx deletes its copy one day, so the job runs its own.
  cpSync(import.meta.dirname, folder, { recursive: true });
  if (process.platform === "darwin") launchd.install();
  else systemd.install();
}

export function removeJob() {
  if (process.platform === "darwin") launchd.remove();
  else systemd.remove();
  rmSync(folder, { recursive: true, force: true });
}

const launchd = {
  plist: join(homedir(), "Library/LaunchAgents", `${name}.plist`),
  domain: `gui/${process.getuid?.()}`,
  install() {
    this.stop();
    const log = join(folder, "update.log");
    const job = {
      Label: name,
      // Started by launchd itself, T3's executable logs an error about its parent each time. A shell avoids that.
      ProgramArguments: ["/bin/sh", "-c", '"$0" "$@"; exit $?', findExecutable(), cli, "update"],
      EnvironmentVariables: asNode,
      RunAtLoad: true,
      StartInterval: 300,
      StandardOutPath: log,
      StandardErrorPath: log,
    };
    mkdirSync(dirname(this.plist), { recursive: true });
    execFileSync("plutil", ["-convert", "xml1", "-o", this.plist, "-"], { input: JSON.stringify(job) });
    execFileSync("launchctl", ["bootstrap", this.domain, this.plist]);
  },
  stop() {
    spawnSync("launchctl", ["bootout", `${this.domain}/${name}`]); // Fails if there is no job yet.
  },
  remove() {
    this.stop();
    rmSync(this.plist, { force: true });
  },
};

const systemd = {
  units: join(homedir(), ".config/systemd/user"),
  install() {
    const quote = (text: string) => JSON.stringify(text).replaceAll("%", "%%");
    const files = {
      service: `[Unit]
Description=Add the usage sidebar to the installed T3 Code

[Service]
Type=oneshot
${windowsHome ? `Environment=${quote(`T3_WINDOWS_HOME=${windowsHome}`)}\n` : ""}ExecStart=${[process.execPath, cli, "update"].map(quote).join(" ")}
`,
      timer: `[Unit]
Description=Check for a new T3 Code every five minutes

[Timer]
OnStartupSec=45s
OnUnitActiveSec=5min

[Install]
WantedBy=timers.target
`,
    };
    mkdirSync(this.units, { recursive: true });
    for (const [type, text] of Object.entries(files)) writeFileSync(join(this.units, `${name}.${type}`), text);
    execFileSync("systemctl", ["--user", "daemon-reload"]);
    execFileSync("systemctl", ["--user", "enable", "--now", `${name}.timer`]);
  },
  remove() {
    spawnSync("systemctl", ["--user", "disable", "--now", `${name}.timer`]);
    for (const type of ["service", "timer"]) rmSync(join(this.units, `${name}.${type}`), { force: true });
  },
};
