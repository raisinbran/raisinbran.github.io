import type { HiddenKind, ImageFacts, VideoFacts } from "../../backend/api/api";
import { HIDDEN_KINDS, HIDDEN_WARNINGS } from "../../shared/hidden";
import { Choice, Choices, Hint } from "../app/Choices";

interface KeepHiddenProps {
  /** The chosen file, or null when it could not be read. */
  file: Pick<ImageFacts | VideoFacts, "hidden" | "keepable"> | null;
  keep: HiddenKind[];
  busy?: boolean;
  onChange: (keep: HiddenKind[]) => void;
}

/** One switch for each kind of hidden data in the file, with a warning of what it gives away. */
export function KeepHidden({ file, keep, busy, onChange }: KeepHiddenProps) {
  const kinds = HIDDEN_KINDS.filter((kind) => file?.hidden.includes(kind));
  if (!kinds.length) return null;
  return (
    <Choices label="Keep hidden data" rec="off">
      {kinds.map((kind) => {
        const usable = file!.keepable.includes(kind);
        return (
          <Choice
            key={kind}
            label={kind.charAt(0).toUpperCase() + kind.slice(1)}
            checked={usable && keep.includes(kind)}
            problem={
              !usable && "Nonfunctional: Studio cannot copy this from the way the file stores it."
            }
            busy={busy}
            onChange={(on) =>
              onChange(HIDDEN_KINDS.filter((each) => (each === kind ? on : keep.includes(each))))
            }
          >
            {usable && <Hint kind="warning" about={kind} text={HIDDEN_WARNINGS[kind]} />}
          </Choice>
        );
      })}
    </Choices>
  );
}
