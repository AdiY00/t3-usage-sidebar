// Finds T3 on this computer.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, readlinkSync } from "node:fs";
import { homedir, release } from "node:os";
import { basename, dirname, join } from "node:path";

const { T3_APP: chosenApp, T3_WINDOWS_HOME: windowsHome } = process.env;
export { windowsHome };

/** T3 has to be open, or has to finish an update. The background job tries again later. */
export class NotReady extends Error {}

/** The folder to choose in T3. On Windows it has to be on the Windows side. */
export const frontend = join(windowsHome ?? homedir(), ".t3/frontends/sidebar-usage");

/** T3's web client, or undefined if only T3's own executable can read it. */
export function findClient() {
  if (windowsHome) return windowsClient(windowsHome);
  if (/microsoft/i.test(release())) {
    throw new Error("Set T3_WINDOWS_HOME to your Windows home folder, such as /mnt/c/Users/you.");
  }
  if (!process.versions["electron"]) return undefined;
  const resources = process.platform === "darwin" ? "../Resources" : "resources";
  return join(dirname(process.execPath), resources, "app.asar/apps/server/dist/client");
}

/** On Windows, T3 unpacks its files into WSL. */
function windowsClient(home: string) {
  const file = join(home, "AppData/Local/Programs/t3code/resources/wsl-runtime.tar.gz.sha256");
  const [sha = ""] = readFileSync(file, "utf8").split(/\s/);
  if (!/^[a-f0-9]{64}$/.test(sha)) throw new Error(`No checksum in ${file}`);
  const runtime = join(homedir(), ".t3/wsl-runtime", `sha256-${sha}`);
  if (!existsSync(join(runtime, ".t3code-wsl-runtime-ready"))) {
    throw new NotReady("Open a WSL project in T3 first, so that T3 installs its files in WSL.");
  }
  return join(runtime, "client");
}

/** With this, T3's executable is a Node.js that can read app.asar. */
export const asNode = { ELECTRON_RUN_AS_NODE: "1" };

export function runInT3(...args: string[]) {
  execFileSync(findExecutable(), args, { env: { ...process.env, ...asNode }, stdio: "inherit" });
}

export function findExecutable() {
  if (process.platform === "darwin") {
    const folder = join(macApp(), "Contents/MacOS");
    const [name = ""] = readdirSync(folder);
    return join(folder, name);
  }
  // An AppImage has files only while it is open, so look for the running app.
  const running = readdirSync("/proc").map((pid) => {
    try {
      return readlinkSync(join("/proc", pid, "exe"));
    } catch {
      return ""; // Not a process, or not ours.
    }
  });
  const found = running.find((path) => basename(path) === "t3code");
  if (!found) throw new NotReady("Open T3 Code first.");
  return found;
}

function macApp() {
  if (chosenApp) return chosenApp;
  const [name, ...others] = readdirSync("/Applications").filter((app) => /^T3 Code.*\.app$/.test(app));
  if (!name || others.length > 0) {
    throw new Error(`Found ${name ? others.length + 1 : 0} T3 Code apps. Set T3_APP to the path of yours.`);
  }
  return join("/Applications", name);
}
