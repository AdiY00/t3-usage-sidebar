// Runs `update` every five minutes in the background.
import { homedir } from "node:os";
import process from "node:process";

import { Effect, FileSystem, Path } from "effect";

import * as launchd from "./launchd.ts";
import * as systemd from "./systemd.ts";

export interface Job {
  readonly name: string;
  /** Where the job keeps its files. */
  readonly folder: string;
  /** The program that the job runs. */
  readonly script: string;
}

const name = "t3-sidebar";
const folder = `${homedir()}/.local/share/${name}`;
const system = process.platform === "darwin" ? launchd : systemd;

/** `dist` holds this program. npx deletes its copy one day, so the job gets its own. */
export const installJob = Effect.fn("installJob")(function* (dist: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  yield* fs.makeDirectory(folder, { recursive: true });
  yield* fs.copy(dist, folder, { overwrite: true });
  yield* system.install({ name, folder, script: path.join(folder, "cli.mjs") });
});

export const removeJob = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  yield* system.remove(name);
  yield* fs.remove(folder, { recursive: true, force: true });
});
