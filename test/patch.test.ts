import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { pathToFileURL } from "node:url";

import { renderToStaticMarkup } from "react-dom/server";

import { publish } from "../src/patch.ts";

const dist = join(import.meta.dirname, "../dist");

// The shapes that the patch looks for in T3, around stand-ins for the helpers it borrows.
const chatView = `import{a as Cr,b as gs,c as Es,d as Icon,e as Tc,f as Mo,g as $a,h as Do}from"./shared.js";
function Usage(){let e=pick(Cr(gs.providersValueAtom(id))??none,id),t=Es(read),n=(0,Z.useRef)(null),r=tick(),i=Date.parse(e.at),o=one(a,b,c,d,e),s=two(a,b);return(0,Q.jsx)(Icon,{driverKind:a,displayName:b,iconClassName:c})}
Tc(Mo(new Map([[id,{entry:{target:{label:\`\`}},serverConfig:{providers:p}}]])),now);
$a.getState().stickyOptionsByModelByProvider;let save=Do(gs.updateSettings,\`save\`);`;

const main = `import React from "${import.meta.resolve("react")}";
import Q from "${import.meta.resolve("react/jsx-runtime")}";
import{i as Reg,j as Atom}from"./shared.js";
const Z={...React,useSyncExternalStore:(_,read)=>read()},A={};
const app={registry:Reg,connectedEnvironmentIdsAtom:A.connectedEnvironmentIdsAtom,serverConfigsAtom:Atom,watchEnvironment:0};
function $f(e){Z.useSyncExternalStore(()=>{},()=>0);return(0,Q.jsx)(\`footer\`,{"data-slot":\`sidebar-footer\`,...e})}
export const App=()=>(0,Q.jsxs)($f,{className:\`@container\`,children:[(0,Q.jsx)(\`a\`,{children:\`Usage\`})]});`;

const shared = `const account=(key,displayName)=>({key,driver:"claudeAgent",displayName});
const window=(kind,usedPercent)=>({id:kind,kind,label:kind,usedPercent});
const members=(kind,...used)=>({members:used.map((percent,i)=>({account:account(\`\${i}\`,["Work","Home"][i]),window:window(kind,percent)}))});
const a=0,b={updateSettings:{}},c=(select)=>select({usageLimitsShowUsed:false}),d=()=>null;
const e=()=>[{driver:"claudeAgent",windows:[members("session",10,20),members("weekly",30,40)]}],f=()=>[account("0"),account("1")];
const g=(select)=>select({stickyOptionsByModelByProvider:{}}),h=()=>()=>{};
const i={get:()=>new Map([["server",{providers:[],settings:{}}]]),subscribe:()=>()=>{}},j={};
export{a,b,c,d,e,f,g,h,i,j};`;

function setup(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "t3-usage-sidebar-"));
  t.after(() => rmSync(root, { recursive: true }));
  const [client, dest] = [join(root, "client"), join(root, "frontends/sidebar-usage")];
  mkdirSync(join(client, "assets"), { recursive: true });
  const write = (path: string, text: string) => writeFileSync(join(client, path), text);
  write("package.json", '{"type":"module"}');
  write("index.html", '<head><script type="module" src="/assets/main-1.js"></script></head>');
  write("assets/ChatView-1.js", chatView);
  write("assets/main-1.js", main);
  write("assets/shared.js", shared);
  return {
    dest,
    write,
    run: () => publish(client, dest, dist),
    read: (path: string) => readFileSync(join(dest, path), "utf8"),
  };
}

test("the patched client shows a row per account above T3's own footer", async (t) => {
  const { dest, read, run } = setup(t);
  assert.equal(run(), true);
  const { App } = await import(pathToFileURL(join(dest, "assets/main-1.js")).href);
  const html = renderToStaticMarkup(App());
  const text = html
    .replaceAll(/<[^>]+>/g, " ")
    .replaceAll(/\s+/g, " ")
    .trim();
  assert.equal(text, "Claude session weekly Work 90% 70% Home 80% 60% Usage");
  assert.match(read("index.html"), /<link rel="stylesheet" href="\/assets\/t3-usage-sidebar\.css">\n<\/head>/);
  assert.equal(read("assets/t3-usage-sidebar.css"), readFileSync(join(dist, "sidebar.css"), "utf8"));
});

test("a new T3 is built once, and the build before it is kept", (t) => {
  const { read, run, write } = setup(t);
  run();
  const first = read(".sidebar-version");
  assert.equal(run(), false);
  write("assets/new-chunk.js", "");
  assert.equal(run(), true);
  assert.notEqual(read(".sidebar-version"), first);
  assert.equal(read("../sidebar-usage-previous/.sidebar-version"), first);
  write("assets/another-chunk.js", "");
  assert.equal(run(), true);
});

test("a T3 that the patch does not know leaves the current build alone", (t) => {
  const { read, run, write } = setup(t);
  run();
  const current = read(".sidebar-version");
  write("assets/new-chunk.js", "");
  write("assets/ChatView-1.js", chatView.replace("driverKind", "kind"));
  assert.throws(run, /T3 changed: 0 matches for .*driverKind/);
  write("assets/ChatView-1.js", `${chatView}other.getState().stickyOptionsByModelByProvider;`);
  assert.throws(run, /T3 changed: 2 matches for .*stickyOptions/);
  assert.equal(read(".sidebar-version"), current);
});

test("a folder that is not a sidebar build is never replaced", (t) => {
  const { dest, read, run } = setup(t);
  mkdirSync(dest, { recursive: true });
  writeFileSync(join(dest, "mine.txt"), "mine");
  assert.throws(run, /is not a sidebar build/);
  assert.equal(read("mine.txt"), "mine");
});
