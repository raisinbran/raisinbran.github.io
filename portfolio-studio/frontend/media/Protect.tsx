import { Checkbox, Group, Text } from "@mantine/core";
import type { Protection } from "../../backend/api/api";
import { MISSING_REASONS, PROTECTION_LABELS, PROTECTIONS } from "../../shared/protections";

interface ProtectProps {
  /** What the finished file was asked to have, and what it has. */
  file: { protect: Protection[]; protections: Protection[] };
  /** What the owner wants now, which the file may not follow yet. */
  protect: Protection[];
  /** Ignores ticks for now, without greying the boxes, which would lose the keyboard's place. */
  busy?: boolean;
  onChange: (protect: Protection[]) => void;
}

/** One checkbox for each protection of this one file, which starts as Settings has it. */
export function Protect({ file, protect, busy, onChange }: ProtectProps) {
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
                onChange(
                  PROTECTIONS.filter((other) =>
                    other === each ? event.currentTarget.checked : protect.includes(other),
                  ),
                )
              }
            />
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
