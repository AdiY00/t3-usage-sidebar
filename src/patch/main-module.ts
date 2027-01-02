// Adds the sidebar to T3's main module, above the buttons of the footer.
import { Effect } from "effect";

import { T3Changed } from "../errors.ts";
import { findNames, findPlace } from "./find.ts";

// registry.get(environments.serverConfigsAtom), but not the `options.registry.get(…)` of a helper
const serverConfigs = /(?<![$\w.])(?<registry>[$\w]+)\.get\((?<environments>[$\w]+)\.serverConfigsAtom\)/g;
// <SidebarFooter className="@container">{[ …
const footerContent = /(?<![$\w])(?<jsx>[$\w]+)\.jsxs\)?\((?<component>[$\w]+),\{className:`@container`,children:\[/g;
// function SidebarFooter(…) { … "data-slot": "sidebar-footer"
const footerSlot = /"data-slot":`sidebar-footer`/g;

/** The component around a position is the last one that starts before it. */
const componentAt = (position: number, main: string) =>
  [...main.slice(0, position).matchAll(/function ([$\w]+)\(/g)].at(-1)?.[1];

/** Several modules import React. The name used most is the one for this module. */
const reactIn = (main: string) => {
  const uses = new Map<string, number>();
  for (const [, name = ""] of main.matchAll(/(?<![$\w])([$\w]+)\.useSyncExternalStore/g)) {
    uses.set(name, (uses.get(name) ?? 0) + 1);
  }
  const [most] = [...uses].toSorted(([, a], [, b]) => b - a);
  return most?.[0];
};

/** `module` is the file name of the sidebar's own module. */
export const mainModule = Effect.fnUntraced(function* (main: string, module: string) {
  const { registry, environments } = yield* findNames(serverConfigs, main);
  const { jsx, component } = yield* findNames(footerContent, main);
  const { end } = yield* findPlace(footerContent, main);
  const slot = yield* findPlace(footerSlot, main);
  const react = reactIn(main);
  if (react === undefined || component !== componentAt(slot.start, main)) {
    return yield* new T3Changed({ message: "the footer of the sidebar is built in another way" });
  }

  const props = `{react:${react},jsx:${jsx},registry:${registry},serverConfigsAtom:${environments}.serverConfigsAtom,presentationsWithProvidersAtom:${environments}.presentationsWithProvidersAtom}`;
  // A function of its own, because a variable in the footer can have the same short name as one of these.
  return `${main.slice(0, end)}t3UsageSidebarElement(),${main.slice(end)}
import t3UsageSidebar from "./${module}";
function t3UsageSidebarElement(){return(0,${jsx}.jsx)(t3UsageSidebar(${props}),{})}
`;
});
