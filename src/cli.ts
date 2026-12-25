#!/usr/bin/env node
import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { Console, Effect, Option } from "effect";
import { CliError, Command } from "effect/cli";
import type { PlatformError } from "effect/PlatformError";
import { ChildProcess, ChildProcessSpawner } from "effect/process";

import manifest from "../package.json" with { type: "json" };
import { installJob, removeJob } from "./job/index.ts";
import { publish } from "./publish.ts";
import { findClient, frontendFolder, runInT3, windowsHome } from "./t3.ts";

const dist = import.meta.dirname;

/** Builds the sidebar if T3 or this program changed. */
const build = Effect.gen(function* () {
  const client = yield* findClient;
  if (Option.isNone(client)) return yield* runInT3(import.meta.filename, "update");
  const frontend = yield* frontendFolder;
  if (yield* publish({ client: client.value, dist, frontend })) yield* Console.log(`Built ${frontend}`);
});

/** The frontend folder the way T3 shows it, which on Windows is a Windows path. */
const folderToSelect = Effect.gen(function* () {
  const frontend = yield* frontendFolder;
  if (Option.isNone(yield* windowsHome)) return frontend;
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  return (yield* spawner.string(ChildProcess.make("wslpath", ["-w", frontend]))).trim();
});

const install = Effect.gen(function* () {
  yield* build;
  yield* installJob(dist);
  yield* Console.log(`
The sidebar is ready, and it rebuilds itself after each T3 update.
In T3, choose View > Use Custom Frontend and select this folder:

  ${yield* folderToSelect}
`);
});

const update = build.pipe(Effect.catchTag("NotReady", ({ message }) => Console.log(message)));

const uninstall = removeJob.pipe(
  Effect.andThen(Console.log("Removed the updates. In T3, choose View > Restore bundled frontend.")),
);

/** A failed file operation says what went wrong in one line. Nobody needs its stack trace. */
const command = <E, R>(name: string, description: string, effect: Effect.Effect<void, E | PlatformError, R>) =>
  Command.make(name, {}, () =>
    effect.pipe(Effect.catchTag("PlatformError", (cause) => new CliError.UserError({ cause }))),
  ).pipe(Command.withDescription(description));

command(
  "t3-usage-sidebar",
  "Show your usage limits in the T3 Code sidebar, and keep them there after T3 updates.",
  install,
).pipe(
  Command.withSubcommands([
    command("update", "Build the sidebar for the installed T3. The background job runs this.", update),
    command("uninstall", "Stop the updates and remove their files.", uninstall),
  ]),
  Command.run({ version: manifest.version }),
  Effect.provide(NodeServices.layer),
  NodeRuntime.runMain,
);
