// Works out which files of T3's web client change, and what they become.
import process from "node:process";

import { Effect, FileSystem, Path } from "effect";

import { T3Changed } from "../errors.ts";
import { run } from "../run.ts";
import { findPlace } from "./find.ts";
import { mainModule } from "./main-module.ts";
import { sidebarModule } from "./sidebar-module.ts";

const script = "t3-usage-sidebar.js";
const styles = "t3-usage-sidebar.css";

/** T3's page, with the sidebar's stylesheet. */
const page = Effect.fnUntraced(function* (index: string) {
  const { start } = yield* findPlace(/<\/head>/g, index);
  return `${index.slice(0, start)}<link rel="stylesheet" href="/assets/${styles}">\n${index.slice(start)}`;
});

/** A broken module must never reach T3. */
const checkSyntax = (code: string) =>
  run(process.execPath, ["--input-type=module", "--check"], { input: code }).pipe(
    Effect.catchTag("ProgramFailed", () => new T3Changed({ message: "the patched code can't be parsed" })),
  );

/** The new content of each file that differs from T3's own. `dist` holds the built sidebar. */
export const patchedFiles = Effect.fn("patchedFiles")(function* (client: string, dist: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const assets = yield* fs.readDirectory(path.join(client, "assets"));

  const findAsset = Effect.fnUntraced(function* (prefix: string) {
    const files = assets.filter((file) => file.startsWith(prefix) && file.endsWith(".js"));
    const [file] = files;
    if (file === undefined || files.length > 1) {
      return yield* new T3Changed({ message: `${files.length} files named ${prefix}*.js` });
    }
    return { file, code: yield* fs.readFileString(path.join(client, "assets", file)) };
  });

  const main = yield* findAsset("main-");
  const chatView = yield* findAsset("ChatView-");
  const newMain = yield* mainModule(main.code, script);
  const newSidebar = yield* sidebarModule(chatView.code, yield* fs.readFileString(path.join(dist, "sidebar.cjs")));
  yield* Effect.forEach([newMain, newSidebar], checkSyntax, { concurrency: 2 });

  return {
    [`assets/${main.file}`]: newMain,
    [`assets/${script}`]: newSidebar,
    [`assets/${styles}`]: yield* fs.readFileString(path.join(dist, "sidebar.css")),
    "index.html": yield* page(yield* fs.readFileString(path.join(client, "index.html"))),
  };
});
