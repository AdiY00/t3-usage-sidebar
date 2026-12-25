// Finds T3 on this computer.
import { homedir, release } from "node:os";
import process from "node:process";

import { Config, Effect, FileSystem, Option, Path } from "effect";

import { NeedsYou, NotReady } from "./errors.ts";
import { run } from "./run.ts";

/** With this, T3's executable is a Node.js that can read app.asar. */
export const asNode = { ELECTRON_RUN_AS_NODE: "1" };

const chosenApp = Config.NonEmptyString("T3_APP").pipe(Config.option);

/** Your home folder on the Windows side. Only set in WSL. */
export const windowsHome = Config.NonEmptyString("T3_WINDOWS_HOME").pipe(Config.option);

/** The folder to choose in T3. For T3 on Windows it has to be on the Windows side. */
export const frontendFolder = Effect.gen(function* () {
  const path = yield* Path.Path;
  const home = Option.getOrElse(yield* windowsHome, homedir);
  return path.join(home, ".t3/frontends/sidebar-usage");
});

/** T3's web client, or none if only T3's own executable can read it. */
export const findClient = Effect.gen(function* () {
  const path = yield* Path.Path;
  const home = yield* windowsHome;
  if (Option.isSome(home)) return Option.some(yield* windowsClient(home.value));
  if (/microsoft/i.test(release())) {
    return yield* new NeedsYou({
      message: "Set T3_WINDOWS_HOME to your Windows home folder, such as /mnt/c/Users/you.",
    });
  }
  if (process.versions["electron"] === undefined) return Option.none();
  const resources = process.platform === "darwin" ? "../Resources" : "resources";
  return Option.some(path.join(path.dirname(process.execPath), resources, "app.asar/apps/server/dist/client"));
});

/** On Windows, T3 unpacks its files into WSL, in a folder named after their checksum. */
const windowsClient = Effect.fn("windowsClient")(function* (home: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const file = path.join(home, "AppData/Local/Programs/t3code/resources/wsl-runtime.tar.gz.sha256");
  const [checksum = ""] = (yield* fs.readFileString(file)).split(/\s/);
  if (!/^[a-f0-9]{64}$/.test(checksum)) return yield* new NeedsYou({ message: `No checksum in ${file}` });
  const runtime = path.join(homedir(), ".t3/wsl-runtime", `sha256-${checksum}`);
  if (!(yield* fs.exists(path.join(runtime, ".t3code-wsl-runtime-ready")))) {
    return yield* new NotReady({ message: "Open a WSL project in T3 first, so that T3 installs its files in WSL." });
  }
  return path.join(runtime, "client");
});

export const findExecutable = Effect.gen(function* () {
  return process.platform === "darwin" ? yield* macExecutable : yield* linuxExecutable;
});

export const runInT3 = Effect.fn("runInT3")(function* (script: string, ...args: readonly string[]) {
  yield* run(yield* findExecutable, [script, ...args], { env: asNode });
});

const macExecutable = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const folder = path.join(yield* macApp, "Contents/MacOS");
  const [name = ""] = yield* fs.readDirectory(folder);
  return path.join(folder, name);
});

const macApp = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const chosen = yield* chosenApp;
  if (Option.isSome(chosen)) return chosen.value;
  const apps = (yield* fs.readDirectory("/Applications")).filter((name) => /^T3 Code.*\.app$/.test(name));
  const [name] = apps;
  if (name === undefined || apps.length > 1) {
    return yield* new NeedsYou({ message: `Found ${apps.length} T3 Code apps. Set T3_APP to the path of yours.` });
  }
  return `/Applications/${name}`;
});

/** An AppImage has files only while it is open, so this looks for the running app. */
const linuxExecutable = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const processes = yield* fs.readDirectory("/proc");
  const programs = yield* Effect.forEach(
    processes,
    // Not every entry is a process, and not every process is ours to read.
    (id) => fs.readLink(`/proc/${id}/exe`).pipe(Effect.orElseSucceed(() => "")),
    { concurrency: 16 },
  );
  const found = programs.find((program) => path.basename(program) === "t3code");
  return found ?? (yield* new NotReady({ message: "Open T3 Code first." }));
});
