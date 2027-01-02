import { homedir } from "node:os";
import process from "node:process";

import { Effect, FileSystem, Path } from "effect";

import { run } from "../run.ts";
import { asNode, findExecutable } from "../t3.ts";
import type { Job } from "./index.ts";

const domain = `gui/${process.getuid?.() ?? 0}`;

const plistFile = (name: string) => `${homedir()}/Library/LaunchAgents/${name}.plist`;

/**
 * Starts the T3 that the job was installed for. An update can rename the app, such as from "T3 Code (Beta)" to
 * "T3 Code (Nightly)", and nobody runs the installer again then, so this looks for it in the same folder.
 *
 * Started by launchd itself, T3's executable logs an error about its parent each time. A shell avoids that, and the
 * `exit` keeps it from handing over to T3.
 */
const start = `app=$0
if [ ! -x "$app" ]; then
  app=
  for found in "\${0%/*.app/*}/T3 Code"*.app/Contents/MacOS/*; do
    if [ -n "$app" ]; then
      echo "Found more than one T3 Code app. Run the installer again, with T3_APP set to the path of yours." >&2
      exit 1
    fi
    app=$found
  done
fi
"$app" "$@"
exit $?`;

/** @internal Exported for its test. */
export const programArguments = (executable: string, script: string) => [
  "/bin/sh",
  "-c",
  start,
  executable,
  script,
  "update",
];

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
    ProgramArguments: programArguments(yield* findExecutable, script),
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
