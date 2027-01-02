import { Effect } from "effect";

import { T3Changed } from "../errors.ts";

// T3's code is minified, so its names change with each release. What stays is the code around them: property names,
// texts and the order of calls. Each pattern here describes that, with `[$\w]+` for a name that can be anything.
// T3 0.1.18 calls `(0,React.useRef)(…)`, and 0.1.19 calls `React.useRef(…)`. The patterns match both.

/**
 * Reads the names that a pattern captures. It may fit several places if all of them give the same names.
 * Anything else means that T3 changed, and that the patch can't be trusted.
 */
export const findNames = Effect.fnUntraced(function* (pattern: RegExp, code: string) {
  const found = new Map([...code.matchAll(pattern)].map(({ groups = {} }) => [JSON.stringify(groups), groups]));
  const [names] = found.values();
  if (names === undefined || found.size > 1) {
    return yield* new T3Changed({ message: `${found.size} answers for ${pattern.source}` });
  }
  return names;
});

/** Finds where the only match of a pattern starts and ends. */
export const findPlace = Effect.fnUntraced(function* (pattern: RegExp, code: string) {
  const matches = [...code.matchAll(pattern)];
  const [match] = matches;
  if (match === undefined || matches.length > 1) {
    return yield* new T3Changed({ message: `${matches.length} matches for ${pattern.source}` });
  }
  return { start: match.index, end: match.index + match[0].length };
});
