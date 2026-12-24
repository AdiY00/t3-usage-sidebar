// Adds the sidebar to a copy of T3's web client.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";

const asset = "t3-usage-sidebar";
const marker = ".sidebar-version";

const read = (...path: string[]) => readFileSync(join(...path), "utf8");
const escape = (name: string) => name.replaceAll("$", String.raw`\$`);

/** Finds the only match. In a pattern, `@` stands for a minified name. */
function one(pattern: string, code: string) {
  const [hit, ...others] = code.matchAll(
    new RegExp(
      pattern.replaceAll("@", () => String.raw`[$\w]+`),
      "g",
    ),
  );
  if (!hit || others.length > 0) {
    throw new Error(`T3 changed: ${others.length + (hit ? 1 : 0)} matches for ${pattern}`);
  }
  return { start: hit.index, end: hit.index + hit[0].length, names: hit.groups ?? {} };
}

/** T3's own helpers, found by the code around them in ChatView. Returns the imports that load them. */
function borrow(chat: string) {
  const usage = one(
    String.raw`@\(@\((?<serverEnvironment>@)\.providersValueAtom\(@\)\)\?\?@,@\),@=(?<useClientSettings>@)\(@\),@=\(0,@\.useRef\)\(null\),@=@\(\),@=Date.parse\(.{1,30}?\),@=@\(@,@,@,@,@\),@=@\(@,@\)`,
    chat,
  );
  const names = {
    ...usage.names,
    ...one(
      String.raw`\.jsx\)\((?<ProviderInstanceIcon>@),\{driverKind:@,displayName:@,iconClassName:`,
      chat.slice(usage.end, usage.end + 3000),
    ).names,
    ...one(
      String.raw`(?<collectLimitPools>@)\((?<collectLimitAccounts>@)\(new Map\(\[\[@,\{entry:\{target:\{label:${"``"}\}\},serverConfig:\{providers:`,
      chat,
    ).names,
    ...one(String.raw`(?<useComposerDraftStore>@)\.getState\(\)\.stickyOptionsByModelByProvider`, chat).names,
    ...one(String.raw`=(?<useAtomCommand>@)\(${escape(usage.names["serverEnvironment"] ?? "")}\.updateSettings,`, chat)
      .names,
  };
  const imports = chat.slice(0, usage.start);
  const lines = Object.entries(names).map(([name, minified]) => {
    const found = one(`(?<symbol>@) as ${escape(minified)}[,}]`, imports);
    const from = one(String.raw`^[^"]*from"(?<path>[^"]+)"`, imports.slice(found.end));
    return `import { ${found.names["symbol"]} as ${name} } from "${from.names["path"]}";`;
  });
  return { names: Object.keys(names), lines };
}

/** The sidebar as a module of its own, next to T3's. */
function sidebarModule(chat: string, sidebar: string) {
  const { names, lines } = borrow(chat);
  return `${lines.join("\n")}
let Sidebar;
export default ({ react, jsx, ...main }) =>
  (Sidebar ??= createSidebar({
    react,
    "react/jsx-runtime": jsx,
    "virtual:t3": { ...main, ${names.join(", ")} },
  }));
${sidebar}`;
}

/** T3's main module, with the sidebar above the buttons of its footer. */
function mainModule(main: string) {
  const { registry, atom } = one(
    String.raw`registry:(?<registry>@),connectedEnvironmentIdsAtom:@\.connectedEnvironmentIdsAtom,serverConfigsAtom:(?<atom>@),watchEnvironment:`,
    main,
  ).names;
  const slot = one('"data-slot":`sidebar-footer`', main);
  const footer = [...main.slice(0, slot.start).matchAll(/function ([$\w]+)\(/g)].at(-1)?.[1] ?? "";
  const children = one(
    String.raw`\(0,(?<jsx>@)\.jsxs\)\(${escape(footer)},\{className:${"`.container`"},children:\[`,
    main,
  );
  const { jsx } = children.names;
  // Several modules import React. The name used most is the one for this file.
  const uses = new Map<string, number>();
  for (const [, name = ""] of main.matchAll(/(?<![$\w])([$\w]+)\.useSyncExternalStore/g)) {
    uses.set(name, (uses.get(name) ?? 0) + 1);
  }
  const [[react] = []] = [...uses].toSorted((a, b) => b[1] - a[1]);
  if (!react) throw new Error("T3 changed: no React in the main module");
  const element = `(0,${jsx}.jsx)(t3UsageSidebar({react:${react},jsx:${jsx},registry:${registry},serverConfigsAtom:${atom}}),{}),`;
  return `${main.slice(0, children.end)}${element}${main.slice(children.end)}
import t3UsageSidebar from "./${asset}.js";
`;
}

/** T3's page, with the sidebar's stylesheet. */
function page(index: string) {
  const end = one("</head>", index).start;
  return `${index.slice(0, end)}<link rel="stylesheet" href="/assets/${asset}.css">\n${index.slice(end)}`;
}

/** The files that differ from T3's own. */
function build(client: string, dist: string) {
  const files = readdirSync(join(client, "assets"));
  const find = (prefix: string) => {
    const [name, ...others] = files.filter((file) => file.startsWith(prefix) && file.endsWith(".js"));
    if (!name || others.length > 0) throw new Error(`T3 changed: expected one ${prefix}*.js`);
    return name;
  };
  const main = find("main-");
  const code = {
    [`assets/${main}`]: mainModule(read(client, "assets", main)),
    [`assets/${asset}.js`]: sidebarModule(read(client, "assets", find("ChatView-")), read(dist, "sidebar.cjs")),
  };
  for (const input of Object.values(code)) {
    execFileSync(process.execPath, ["--input-type=module", "--check"], { input });
  }
  return {
    ...code,
    [`assets/${asset}.css`]: read(dist, "sidebar.css"),
    "index.html": page(read(client, "index.html")),
  };
}

/** T3's asset names contain content hashes, so they identify a build of T3. */
function versionOf(client: string, dist: string) {
  const hash = createHash("sha256").update(read(client, "index.html"));
  for (const name of readdirSync(join(client, "assets")).toSorted()) hash.update(name);
  for (const file of [import.meta.filename, join(dist, "sidebar.cjs"), join(dist, "sidebar.css")])
    hash.update(read(file));
  return hash.digest("hex");
}

/** Copies file by file, because Electron cannot copy a folder out of app.asar. */
function copy(from: string, to: string) {
  mkdirSync(to);
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const [source, target] = [join(from, entry.name), join(to, entry.name)];
    if (entry.isDirectory()) copy(source, target);
    else writeFileSync(target, readFileSync(source));
  }
}

/**
 * Writes `client` with the sidebar from `dist` to `dest`, and keeps the build before it.
 * Returns false if `dest` is already up to date. If it fails, `dest` stays as it was.
 */
export function publish(client: string, dest: string, dist: string) {
  const version = versionOf(client, dist);
  const replacing = existsSync(dest);
  if (replacing && !existsSync(join(dest, marker)))
    throw new Error(`${dest} is not a sidebar build. Move it away first.`);
  if (replacing && read(dest, marker) === version) return false;
  const backup = `${dest}-previous`;
  if (existsSync(backup) && !existsSync(join(backup, marker))) {
    throw new Error(`${backup} is not a sidebar build. Move it away first.`);
  }

  const files = build(client, dist);
  mkdirSync(dirname(dest), { recursive: true });
  const folder = mkdtempSync(join(dirname(dest), ".sidebar-stage-"));
  try {
    const stage = join(folder, basename(dest));
    copy(client, stage);
    for (const [path, text] of Object.entries(files)) writeFileSync(join(stage, path), text);
    writeFileSync(join(stage, marker), version);
    if (replacing) {
      rmSync(backup, { recursive: true, force: true });
      renameSync(dest, backup);
    }
    try {
      renameSync(stage, dest);
    } catch (error) {
      if (replacing) renameSync(backup, dest);
      throw error;
    }
    // T3 reloads when the time of index.html changes.
    utimesSync(join(dest, "index.html"), new Date(), new Date());
    return true;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
