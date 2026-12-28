import { Box, Checkbox, Group, NativeSelect, Text, Tooltip } from "@mantine/core";
import type { Corner, FileChoices, Protection } from "../../backend/api/api";
import {
  CORNER_LABELS,
  CORNERS,
  DEFAULT_CORNER,
  MISSING_REASONS,
  PROTECTION_LABELS,
  PROTECTIONS,
} from "../../shared/protections";

interface ProtectProps {
  /** What the finished file was asked to have, and what it has. */
  file: { protect: Protection[]; protections: Protection[] };
  /** What the owner wants now, which the file may not follow yet. */
  protect: Protection[];
  corner?: Corner;
  /** Ignores ticks for now, without greying the boxes, which would lose the keyboard's place. */
  busy?: boolean;
  onChange: (choice: Pick<FileChoices, "protect" | "corner">) => void;
}

/**
 * One checkbox for each protection of this one file, which starts as Settings has it, and the corner
 * for the corner watermark.
 */
export function Protect({ file, protect, corner = DEFAULT_CORNER, busy, onChange }: ProtectProps) {
  return (
    <Group gap="md" role="group" aria-label="Protect with">
      <Text size="sm" c="dimmed">
        Protect with
      </Text>
      {PROTECTIONS.map((each) => {
        const on = protect.includes(each);
        const missing = file.protect.includes(each) && !file.protections.includes(each);
        const reason = on && missing && MISSING_REASONS[each];
        return (
          <Group key={each} gap={6} wrap="nowrap">
            <Checkbox
              size="xs"
              label={PROTECTION_LABELS[each]}
              checked={on}
              onChange={(event) =>
                !busy &&
                onChange({
                  protect: PROTECTIONS.filter((other) =>
                    other === each ? event.currentTarget.checked : protect.includes(other),
                  ),
                })
              }
            />
            {each === "corner" && (
              <Tooltip label="Nonfunctional: the corner watermark is off." disabled={on}>
                <Box>
                  <NativeSelect
                    size="xs"
                    aria-label="Watermark corner"
                    data={CORNERS.map((value) => ({ value, label: CORNER_LABELS[value] }))}
                    value={corner}
                    disabled={!on}
                    onChange={(event) =>
                      !busy && onChange({ corner: event.currentTarget.value as Corner })
                    }
                  />
                </Box>
              </Tooltip>
            )}
            {reason && (
              <Text size="xs" c="orange">
                {reason}
              </Text>
            )}
          </Group>
        );
      })}
    </Group>
  );
}
