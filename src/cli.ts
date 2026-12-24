#!/usr/bin/env node
import { execFileSync } from "node:child_process";

import { installJob, removeJob } from "./job.ts";
import { publish } from "./patch.ts";
import { findClient, frontend, NotReady, runInT3, windowsHome } from "./t3.ts";

function update() {
  const client = findClient();
  if (!client) {
    runInT3(import.meta.filename, "update");
  } else if (publish(client, frontend, import.meta.dirname)) {
    console.log(`Built ${frontend}`);
  }
}

function install() {
  update();
  installJob();
  console.log(`
The sidebar is ready, and it rebuilds itself after each T3 update.
In T3, choose View > Use Custom Frontend and select this folder:

  ${windowsHome ? execFileSync("wslpath", ["-w", frontend], { encoding: "utf8" }).trim() : frontend}
`);
}

function uninstall() {
  removeJob();
  console.log("Removed the updates. In T3, choose View > Restore bundled frontend.");
}

const commands = new Map([
  ["install", install],
  ["update", update],
  ["uninstall", uninstall],
]);
const [name = "install"] = process.argv.slice(2);
try {
  const command = commands.get(name);
  if (!command) throw new Error("Usage: t3-usage-sidebar [install | update | uninstall]");
  command();
} catch (error) {
  // Another program that fails, such as launchctl, prints the reason itself.
  const printed = error instanceof Error && "status" in error && error.status !== null;
  if (!printed) console.error(error instanceof Error ? error.message : error);
  if (!(name === "update" && error instanceof NotReady)) process.exitCode = 1;
}
