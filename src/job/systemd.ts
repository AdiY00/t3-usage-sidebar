import { homedir } from "node:os";
import process from "node:process";

import { Effect, FileSystem, Option } from "effect";

import { run } from "../run.ts";
import { windowsHome } from "../t3.ts";
import type { Job } from "./index.ts";

const folder = `${homedir()}/.config/systemd/user`;

const files = (name: string) => ({ service: `${folder}/${name}.service`, timer: `${folder}/${name}.timer` });

/** In a unit file, `%` starts a specifier. */
const quote = (text: string) => JSON.stringify(text).replaceAll("%", "%%");

const service = (script: string, home: Option.Option<string>) => {
  const environment = Option.match(home, {
    onNone: () => "",
    onSome: (value) => `Environment=${quote(`T3_WINDOWS_HOME=${value}`)}\n`,
  });
  return `[Unit]
Description=Add the usage sidebar to the installed T3 Code

[Service]
Type=oneshot
${environment}ExecStart=${[process.execPath, script, "update"].map(quote).join(" ")}
`;
};

const timer = `[Unit]
Description=Check for a new T3 Code every five minutes

[Timer]
OnStartupSec=45s
OnUnitActiveSec=5min

[Install]
WantedBy=timers.target
`;

export const install = Effect.fn("systemd.install")(function* ({ name, script }: Job) {
  const fs = yield* FileSystem.FileSystem;
  const file = files(name);
  yield* fs.makeDirectory(folder, { recursive: true });
  yield* fs.writeFileString(file.service, service(script, yield* windowsHome));
  yield* fs.writeFileString(file.timer, timer);
  yield* run("systemctl", ["--user", "daemon-reload"]);
  yield* run("systemctl", ["--user", "enable", "--now", `${name}.timer`]);
});

export const remove = Effect.fn("systemd.remove")(function* (name: string) {
  const fs = yield* FileSystem.FileSystem;
  // Fails if there is no timer yet, which is fine.
  yield* run("systemctl", ["--user", "disable", "--now", `${name}.timer`], { quiet: true }).pipe(Effect.ignore);
  yield* Effect.forEach(Object.values(files(name)), (file) => fs.remove(file, { force: true }), { discard: true });
});
