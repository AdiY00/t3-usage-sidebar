// Writes the sidebar as a module of its own, which borrows what it needs from T3.
import { Effect } from "effect";

import { T3Changed } from "../errors.ts";
import { findNames } from "./find.ts";

/** How T3's chat view uses each helper that the sidebar borrows. A group has T3's own name for the helper. */
const helpers = [
  // const save = useAtomCommand(serverEnvironment.updateSettings, …)
  /=(?<useAtomCommand>[$\w]+)\((?<serverEnvironment>[$\w]+)\.updateSettings,/g,
  // const showUsed = useClientSettings(…), ref = useRef(null), now = useNow(), at = Date.parse(…)
  /(?<![$\w])(?<useClientSettings>[$\w]+)\([$\w]+\),[$\w]+=(?:\(0,)?[$\w]+\.useRef\)?\(null\),[$\w]+=[$\w]+\(\),[$\w]+=Date\.parse\(/g,
  // <ProviderInstanceIcon driverKind={…} />
  /\.jsx\)?\((?<ProviderInstanceIcon>[$\w]+),\{driverKind:/g,
  // collectLimitPools(collectLimitAccounts(new Map(…
  /(?<![$\w])(?<collectLimitPools>[$\w]+)\((?<collectLimitAccounts>[$\w]+)\(new Map\(/g,
  // useComposerDraftStore.getState().stickyOptionsByModelByProvider
  /(?<![$\w])(?<useComposerDraftStore>[$\w]+)\.getState\(\)\.stickyOptionsByModelByProvider/g,
];

/** What a file imports: for each local name, the name that the other file exports and the path of that file. */
const importsOf = (code: string) => {
  const imports = new Map<string, { exported: string; path: string }>();
  for (const [, list = "", path = ""] of code.matchAll(/\{([^{}]*)\}from"([^"]+)"/g)) {
    for (const item of list.split(",")) {
      const [exported = "", local = exported] = item.split(" as ");
      if (!imports.has(local)) imports.set(local, { exported, path });
    }
  }
  return imports;
};

/** `sidebar` is the built sidebar, which declares `createSidebar`. */
export const sidebarModule = Effect.fnUntraced(function* (chatView: string, sidebar: string) {
  const names = yield* Effect.forEach(helpers, (pattern) => findNames(pattern, chatView));
  const imports = importsOf(chatView);
  const borrowed = yield* Effect.forEach(names.flatMap(Object.entries<string>), ([name, minified]) => {
    const from = imports.get(minified);
    return from
      ? Effect.succeed({ name, statement: `import { ${from.exported} as ${name} } from "${from.path}";` })
      : new T3Changed({ message: `the chat view doesn't import ${name}` });
  });
  return `${borrowed.map(({ statement }) => statement).join("\n")}
let Sidebar;
export default ({ react, jsx, ...main }) =>
  (Sidebar ??= createSidebar({
    react,
    "react/jsx-runtime": jsx,
    "virtual:t3": { ...main, ${borrowed.map(({ name }) => name).join(", ")} },
  }));
${sidebar}`;
});
