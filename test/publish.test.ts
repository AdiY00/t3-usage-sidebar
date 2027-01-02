import { join } from "node:path";
import { pathToFileURL } from "node:url";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, layer } from "@effect/vitest";
import { Effect, FileSystem, PlatformError } from "effect";
import { CliError } from "effect/cli";

import { publish } from "../src/publish.ts";

const dist = join(import.meta.dirname, "../dist");

// The code around the helpers that the patch borrows from T3, with stand-ins for the helpers themselves.
const chatView = `import{b as gs,c as Es,d as Icon,e as Tc,f as Mo,g as $a,h as Do}from"./shared.js";
function Usage(){let e=Es(read),t=(0,Z.useRef)(null),n=tick(),r=Date.parse(n);return(0,Q.jsx)(Icon,{driverKind:a})}
Tc(Mo(new Map([[id,p]])),now);$a.getState().stickyOptionsByModelByProvider;let save=Do(gs.updateSettings,\`save\`);`;

const main = `import React from "${import.meta.resolve("react")}";
import Q from "${import.meta.resolve("react/jsx-runtime")}";
import { renderToStaticMarkup } from "${import.meta.resolve("react-dom/server")}";
import{i as Reg,j as Atom,k as PresentationsAtom}from"./shared.js";
const Z={...React,useSyncExternalStore:(_,read)=>read()},A={serverConfigsAtom:Atom,presentationsWithProvidersAtom:PresentationsAtom};
const policy=(id)=>Reg.get(A.serverConfigsAtom).get(id),other=(options)=>options.registry.get(options.serverConfigsAtom);
globalThis.window={innerHeight:800};globalThis.localStorage={getItem:()=>null};
function $f(e){Z.useSyncExternalStore(()=>{},()=>0);return(0,Q.jsx)(\`footer\`,{"data-slot":\`sidebar-footer\`,...e})}
const footer=(Reg,A)=>(0,Q.jsxs)($f,{className:\`@container\`,children:[(0,Q.jsx)(\`a\`,{children:\`Usage\`})]});
const html=renderToStaticMarkup(footer());
export const text=html.replaceAll(/<[^>]+>/g," ").split(/\\s+/).filter(Boolean).join(" ");`;

const shared = `const account=(key,displayName)=>({key,driver:"claudeAgent",displayName,limits:{checkedAt:new Date(Date.now()-[5,184.5][key]*60_000)}});
const window=(kind,usedPercent)=>({id:kind,kind,label:kind,usedPercent,windowDurationMins:300});
const single=(label,kind,usedPercent)=>({members:[{account:{...account("0"),driver:"antigravity"},window:{...window(kind,usedPercent),id:label,label}}]});
const members=(kind,...used)=>({members:used.map((percent,i)=>({account:account(\`\${i}\`,["Work","Home"][i]),window:window(kind,percent)}))});
const b={updateSettings:{},refreshProviders:{}},c=(select)=>select({usageLimitsShowUsed:false}),d=()=>null;
const e=(accounts)=>accounts.length?[{driver:"claudeAgent",windows:[members("session",10,20),members("weekly",30,40)]},{driver:"antigravity",windows:[single("Claude and GPT session","session",0),single("Claude and GPT weekly","weekly",100)]}]:[],f=(envs)=>[...envs.values()].some(({serverConfig})=>serverConfig.providers?.length)?[account("0"),account("1")]:[];
const g=(select)=>select({stickyOptionsByModelByProvider:{}}),h=()=>()=>{};
const i={get:(atom)=>atom===k?new Map([["server",{serverConfig:{providers:[{instanceId:"claude",driver:"claudeAgent",enabled:true,models:[]}],settings:{}}}]]):new Map([["server",{settings:{}}]]),subscribe:()=>()=>{}},j={},k={};
export{b,c,d,e,f,g,h,i,j,k};`;

/** T3 0.1.19 is minified in another way: it calls `Q.jsx(…)` where 0.1.18 has `(0,Q.jsx)(…)`. */
const since0119 = (code: string) =>
  code.replaceAll("return(", "return (").replaceAll(/\(0,(?<name>[$\w]+\.\w+)\)\(/g, "$<name>(");

/** A small T3 in a temporary folder, and the ways to change it and to build from it. */
const setup = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const root = yield* fs.makeTempDirectoryScoped({ prefix: "t3-usage-sidebar-" });
  const client = join(root, "client");
  const frontend = join(root, "frontends/sidebar-usage");
  const write = (path: string, text: string) => fs.writeFileString(join(client, path), text);
  yield* fs.makeDirectory(join(client, "assets"), { recursive: true });
  yield* write("package.json", '{"type":"module"}');
  yield* write("index.html", '<head><script type="module" src="/assets/main-1.js"></script></head>');
  yield* write("assets/ChatView-1.js", chatView);
  yield* write("assets/main-1.js", main);
  yield* write("assets/shared.js", shared);
  return {
    frontend,
    write,
    build: publish({ client, dist, frontend }),
    read: (path: string) => fs.readFileString(join(frontend, path)),
  };
});

layer(NodeServices.layer)("publish", (it) => {
  it.effect("shows the limits above T3's own footer, in T3 0.1.18 and 0.1.19", () =>
    Effect.gen(function* () {
      for (const codeOf of [(code: string) => code, since0119]) {
        const { frontend, read, build, write } = yield* setup;
        yield* write("assets/ChatView-1.js", codeOf(chatView));
        yield* write("assets/main-1.js", codeOf(main));
        expect(yield* build).toBe(true);
        const page: unknown = yield* Effect.promise(
          () => import(pathToFileURL(join(frontend, "assets/main-1.js")).href),
        );
        const refreshKey = navigator.platform.startsWith("Mac") ? "⇧⌘U" : "Alt+Shift+U";
        expect(page).toHaveProperty(
          "text",
          "Claude session weekly Work 90% 70% Home 80% 60% " +
            `Antigravity Claude and GPT Session 100% idle Weekly 0% Updated 3h 5m ago ${refreshKey} Usage`,
        );
        const version = /css\?v=(\w+)">\n<\/head>/.exec(yield* read("index.html"))?.[1];
        const address = (file: string): [string, string] => [`/assets/${file}`, `/assets/${file}?v=${version}`];
        const imports = Object.fromEntries(["main-1.js", "t3-usage-sidebar.js"].map(address));
        // T3 loads these late, and a module script before an import map doesn't use it.
        expect(yield* read("index.html")).toBe(
          `<head><script type="importmap">${JSON.stringify({ imports })}</script>` +
            '<script type="module" src="/assets/main-1.js"></script>' +
            `<link rel="stylesheet" href="${address("t3-usage-sidebar.css")[1]}">\n</head>`,
        );
        const fs = yield* FileSystem.FileSystem;
        expect(yield* read("assets/t3-usage-sidebar.css")).toBe(yield* fs.readFileString(join(dist, "sidebar.css")));
      }
    }),
  );

  it.effect("builds a new T3 once, and keeps the build before it", () =>
    Effect.gen(function* () {
      const { read, build, write } = yield* setup;
      yield* build;
      const first = yield* read(".sidebar-version");
      expect(yield* build).toBe(false);
      yield* write("assets/new-chunk.js", "");
      expect(yield* build).toBe(true);
      expect(yield* read(".sidebar-version")).not.toBe(first);
      expect(yield* read("index.html")).not.toBe(yield* read("../sidebar-usage-previous/index.html"));
      expect(yield* read("../sidebar-usage-previous/.sidebar-version")).toBe(first);
      yield* write("assets/another-chunk.js", "");
      expect(yield* build).toBe(true);
    }),
  );

  it.effect("brings the current build back when the new one can't take its place", () =>
    Effect.gen(function* () {
      const { frontend, read, build, write } = yield* setup;
      yield* build;
      const current = yield* read(".sidebar-version");
      yield* write("assets/new-chunk.js", "");
      const fs = yield* FileSystem.FileSystem;
      const refused = PlatformError.systemError({ _tag: "PermissionDenied", module: "FileSystem", method: "rename" });
      const rename: typeof fs.rename = (from, to) =>
        to === frontend && from.endsWith("next") ? Effect.fail(refused) : fs.rename(from, to);
      const error = yield* Effect.flip(build.pipe(Effect.provideService(FileSystem.FileSystem, { ...fs, rename })));
      expect(error).toBe(refused);
      expect(yield* read(".sidebar-version")).toBe(current);
    }),
  );

  it.effect("keeps the current build when T3 changed in a way that the patch doesn't know", () =>
    Effect.gen(function* () {
      const { read, build, write } = yield* setup;
      yield* build;
      const current = yield* read(".sidebar-version");
      yield* write("assets/new-chunk.js", "");
      const changes = [
        ["T3 changed: 0 answers", chatView.replace("driverKind", "kind")],
        ["T3 changed: 2 answers", `${chatView}other.getState().stickyOptionsByModelByProvider;`],
        ["T3 changed: the chat view doesn't import useComposerDraftStore", chatView.replace("g as $a,", "")],
        ["T3 changed: the patched code can't be parsed", chatView.replace("b as gs", "b b as gs")],
      ] as const;
      for (const [reason, chat] of changes) {
        yield* write("assets/ChatView-1.js", chat);
        const error = yield* Effect.flip(build);
        expect(CliError.getUserMessage(error)).toContain(reason);
        expect(yield* read(".sidebar-version")).toBe(current);
      }
    }),
  );

  it.effect("never replaces a folder that is not a sidebar build", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const { frontend, read, build } = yield* setup;
      yield* fs.makeDirectory(frontend, { recursive: true });
      yield* fs.writeFileString(join(frontend, "mine.txt"), "mine");
      const error = yield* Effect.flip(build);
      expect(CliError.getUserMessage(error)).toContain("is not a sidebar build");
      expect(yield* read("mine.txt")).toBe("mine");
    }),
  );
});
