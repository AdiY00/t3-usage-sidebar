import { homedir } from "node:os";
import process from "node:process";

import { Effect, FileSystem, Path } from "effect";

import { run } from "../run.ts";
import { asNode, findExecutable } from "../t3.ts";
import type { Job } from "./index.ts";

const domain = `gui/${process.getuid?.() ?? 0}`;

const plistFile = (name: string) => `${homedir()}/Library/LaunchAgents/${name}.plist`;

/** Fails if there is no job yet, which is fine. */
const stop = (name: string) => run("launchctl", ["bootout", `${domain}/${name}`], { quiet: true }).pipe(Effect.ignore);

export const install = Effect.fn("launchd.install")(function* ({ name, folder, script }: Job) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  yield* stop(name);
  const log = path.join(folder, "update.log");
  const plist = plistFile(name);
  const job = {
    Label: name,
    // Started by launchd itself, T3's executable logs an error about its parent each time. A shell avoids that.
    ProgramArguments: ["/bin/sh", "-c", '"$0" "$@"; exit $?', yield* findExecutable, script, "update"],
    EnvironmentVariables: asNode,
    RunAtLoad: true,
    StartInterval: 300,
    StandardOutPath: log,
    StandardErrorPath: log,
  };
  yield* fs.makeDirectory(path.dirname(plist), { recursive: true });
  yield* run("plutil", ["-convert", "xml1", "-o", plist, "-"], { input: JSON.stringify(job) });
  yield* run("launchctl", ["bootstrap", domain, plist]);
});

export const remove = Effect.fn("launchd.remove")(function* (name: string) {
  const fs = yield* FileSystem.FileSystem;
  yield* stop(name);
  yield* fs.remove(plistFile(name), { force: true });
});
