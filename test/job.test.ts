import { spawnSync } from "node:child_process";
import { join } from "node:path";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, layer } from "@effect/vitest";
import { Effect, FileSystem } from "effect";

import { programArguments } from "../src/job/launchd.ts";

const executable = (name: string) => `${name}.app/Contents/MacOS/${name}`;

/** A job that was installed for T3 Code (Beta), and a folder for apps that say what started. */
const setup = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const apps = yield* fs.makeTempDirectoryScoped({ prefix: "t3-job-" });
  const addApp = Effect.fnUntraced(function* (name: string) {
    yield* fs.makeDirectory(join(apps, `${name}.app/Contents/MacOS`), { recursive: true });
    const program = `#!/bin/sh\necho "${name}: $*"\nexit 3\n`;
    yield* fs.writeFileString(join(apps, executable(name)), program, { mode: 0o755 });
  });
  const startJob = () => {
    const [shell = "", ...args] = programArguments(join(apps, executable("T3 Code (Beta)")), "my cli.mjs");
    const { status, stdout, stderr } = spawnSync(shell, args, { encoding: "utf8" });
    return { status, stdout, stderr };
  };
  return { fs, apps, addApp, startJob };
});

layer(NodeServices.layer)("the launchd job", (it) => {
  it.effect("starts the T3 that it was installed for, also next to another one", () =>
    Effect.gen(function* () {
      const { addApp, startJob } = yield* setup;
      yield* addApp("T3 Code (Alpha)");
      yield* addApp("T3 Code (Beta)");
      expect(startJob()).toStrictEqual({ status: 3, stdout: "T3 Code (Beta): my cli.mjs update\n", stderr: "" });
    }),
  );

  it.effect("finds T3 again after an update gave it another name", () =>
    Effect.gen(function* () {
      const { fs, apps, addApp, startJob } = yield* setup;
      yield* addApp("T3 Code (Nightly)");
      const nightly = { status: 3, stdout: "T3 Code (Nightly): my cli.mjs update\n", stderr: "" };
      expect(startJob()).toStrictEqual(nightly);
      // T3's own updater can also leave the folder its old name.
      yield* fs.rename(join(apps, "T3 Code (Nightly).app"), join(apps, "T3 Code (Beta).app"));
      expect(startJob()).toStrictEqual(nightly);
    }),
  );

  it.effect("starts nothing when it isn't clear which app is T3, or there is none", () =>
    Effect.gen(function* () {
      const { addApp, startJob } = yield* setup;
      expect(startJob()).toMatchObject({ status: 127, stdout: "" });
      yield* addApp("T3 Code (Nightly)");
      yield* addApp("T3 Code");
      const unclear = startJob();
      expect(unclear).toMatchObject({ status: 1, stdout: "" });
      expect(unclear.stderr).toContain("more than one T3 Code app");
    }),
  );
});
