import { ActionIcon, Box, Checkbox, Group, Text, Tooltip } from "@mantine/core";
import type { HiddenKind, ImageFacts, VideoFacts } from "../../backend/api/api";
import { HIDDEN_KINDS, HIDDEN_WARNINGS } from "../../shared/hidden";

interface KeepHiddenProps {
  /** The chosen file, or null when it could not be read. */
  file: Pick<ImageFacts | VideoFacts, "hidden" | "keepable"> | null;
  keep: HiddenKind[];
  /** Ignores ticks for now, without greying the boxes, which would lose the keyboard's place. */
  busy?: boolean;
  onChange: (keep: HiddenKind[]) => void;
}

/** One checkbox for each kind of hidden data in the file, with a warning of what it gives away. */
export function KeepHidden({ file, keep, busy, onChange }: KeepHiddenProps) {
  const kinds = HIDDEN_KINDS.filter((kind) => file?.hidden.includes(kind));
  if (!kinds.length) return null;
  return (
    <Group gap="md" role="group" aria-label="Keep hidden data">
      <Text size="sm" c="dimmed">
        Keep hidden data
      </Text>
      {kinds.map((kind) => {
        const usable = file!.keepable.includes(kind);
        return (
          <Group key={kind} gap={4} wrap="nowrap">
            <Tooltip
              label="Nonfunctional: Studio cannot copy this from the way the file stores it."
              disabled={usable}
            >
              <Box>
                <Checkbox
                  size="xs"
                  label={kind.charAt(0).toUpperCase() + kind.slice(1)}
                  checked={usable && keep.includes(kind)}
                  disabled={!usable}
                  onChange={(event) =>
                    !busy &&
                    onChange(
                      HIDDEN_KINDS.filter((each) =>
                        each === kind ? event.currentTarget.checked : keep.includes(each),
                      ),
                    )
                  }
                />
              </Box>
            </Tooltip>
            {usable && <Warning text={HIDDEN_WARNINGS[kind]} />}
          </Group>
        );
      })}
    </Group>
  );
}

/** A button only so that the keyboard reaches it; its tooltip is all it does. */
function Warning({ text }: { text: string }) {
  return (
    <Tooltip
      label={text}
      multiline
      maw={260}
      events={{ hover: true, focus: true, touch: true }}
      openDelay={0}
    >
      <ActionIcon variant="transparent" size={20} aria-label={`Warning: ${text}`}>
        <svg viewBox="0 0 20 20" width={18} height={18} aria-hidden>
          <path
            d="M10 2 19 18H1Z"
            fill="var(--mantine-color-yellow-5)"
            stroke="var(--mantine-color-yellow-8)"
            strokeLinejoin="round"
          />
          <path
            d="M10 8v4.5M10 15v.2"
            stroke="var(--mantine-color-dark-9)"
            strokeWidth={1.8}
            strokeLinecap="round"
          />
        </svg>
      </ActionIcon>
    </Tooltip>
  );
}
