import { Data } from "effect";
import { CliError } from "effect/cli";

/** T3 has to be open, or has to finish an update. The background job tries again later. */
export class NotReady extends Data.TaggedError("NotReady")<{ readonly message: string }> {
  override get [CliError.userMessage]() {
    return this.message;
  }
}

/** The installed T3 no longer looks the way the patch expects. */
export class T3Changed extends Data.TaggedError("T3Changed")<{ readonly message: string }> {
  override get [CliError.userMessage]() {
    return `T3 changed: ${this.message}`;
  }
}

/** Something that the person who runs the command has to change first. */
export class NeedsYou extends Data.TaggedError("NeedsYou")<{ readonly message: string }> {
  override get [CliError.userMessage]() {
    return this.message;
  }
}
