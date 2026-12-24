import { Data, Effect, Runtime, Stream } from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";

/** The program printed its own reason, so this only sets the exit code. */
class ProgramFailed extends Data.TaggedError("ProgramFailed")<{ readonly program: string; readonly code: number }> {
  override readonly [Runtime.errorReported] = false;
}

interface Options {
  readonly env?: Record<string, string>;
  readonly input?: string;
  /** Hides what the program prints. */
  readonly quiet?: boolean;
}

/** Runs a program, shows what it prints, and fails if it does. */
export const run = Effect.fn("run")(function* (program: string, args: readonly string[], options: Options = {}) {
  const output = options.quiet === true ? "ignore" : "inherit";
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const code = yield* spawner.exitCode(
    ChildProcess.make(program, args, {
      env: options.env,
      extendEnv: true,
      stdin: options.input === undefined ? "ignore" : Stream.make(options.input).pipe(Stream.encodeText),
      stdout: output,
      stderr: output,
    }),
  );
  if (code !== 0) return yield* new ProgramFailed({ program, code });
});
