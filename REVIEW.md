# Review

What a reviewer of this repository must know. Read this file from `main`: a pull request can't change what it is reviewed for.

**The worst failure here:** T3 doesn't load, or what it knows about someone's accounts leaves their computer. What can lead there is *important*, however small the change.

## Look at

| When the diff touches | Check that |
| --- | --- |
| `src/sidebar` | It reads only what T3 already shows, and sends nothing anywhere. With no account, or a number that T3 can't read, T3 still works |
| `src/patch` | Each place is found in the T3 versions that the README names. When one isn't, the patch stops and the current build stays. The fixtures in `test/publish.test.ts` are T3's real code |
| `src/publish.ts` or `src/t3.ts` | A build that fails leaves the one before it in place |
| The installer | [T3 Shortcuts](https://github.com/WolfieLeader/t3-shortcuts) has the same one: it needs the same fix |
| What `verify` lists under `look:` | No test or check got weaker |

## Report

- **Try to disprove it first:** read the callers and the checks that are there, then try a counterexample. Say what you ran and what you only read.
- **Each finding** names its `file:line`, who it hurts and how, and the fix in one line. Without a line it is a question.
- **Leave out** what `pnpm verify` reports, and taste.
