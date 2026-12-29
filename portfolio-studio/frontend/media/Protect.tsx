import { Box, NativeSelect, Text, Tooltip } from "@mantine/core";
import type { Corner, FileChoices, Protection } from "../../backend/api/api";
import {
  CORNER_LABELS,
  CORNERS,
  DEFAULT_CORNER,
  MISSING_REASONS,
  PROTECTION_HINTS,
  PROTECTION_LABELS,
  PROTECTIONS,
} from "../../shared/protections";
import { Choice, Choices, Hint, recommended } from "../app/Choices";

const ALREADY = "Nonfunctional: this video already has the mark in its picture.";

interface ProtectProps {
  /** What the finished file was asked to have, and what it has. */
  file: { protect: Protection[]; protections: Protection[] };
  /** What the owner wants now, which the file may not follow yet. */
  protect: Protection[];
  corner?: Corner;
  /** Visible marks that Studio drew on the chosen file earlier. */
  already?: Protection[];
  busy?: boolean;
  onChange: (choice: Pick<FileChoices, "protect" | "corner">) => void;
}

/**
 * One switch for each protection of this one file, which starts as Settings has it, and the corner
 * for the corner watermark.
 */
export function Protect({
  file,
  protect,
  corner = DEFAULT_CORNER,
  already = [],
  busy,
  onChange,
}: ProtectProps) {
  return (
    <Choices label="Protect with" rec="on">
      {PROTECTIONS.map((each) => {
        const there = already.includes(each);
        const on = there || protect.includes(each);
        const missing = file.protect.includes(each) && !file.protections.includes(each);
        const reason = on && missing && MISSING_REASONS[each];
        return (
          <Choice
            key={each}
            label={PROTECTION_LABELS[each]}
            checked={on}
            problem={there && ALREADY}
            busy={busy}
            onChange={(checked) =>
              onChange({
                protect: PROTECTIONS.filter((other) =>
                  other === each ? checked : protect.includes(other),
                ),
              })
            }
          >
            <Hint kind="info" about={PROTECTION_LABELS[each]} text={PROTECTION_HINTS[each]} />
            {each === "corner" && (
              <Tooltip
                label={there ? ALREADY : "Nonfunctional: the corner watermark is off."}
                disabled={on && !there}
              >
                <Box>
                  <NativeSelect
                    size="xs"
                    styles={{ input: { fontSize: "var(--mantine-font-size-sm)" } }}
                    aria-label="Watermark corner"
                    data={CORNERS.map((value) => ({
                      value,
                      label: recommended(CORNER_LABELS[value], value === DEFAULT_CORNER),
                    }))}
                    value={corner}
                    disabled={!on || there}
                    onChange={(event) =>
                      !busy && onChange({ corner: event.currentTarget.value as Corner })
                    }
                  />
                </Box>
              </Tooltip>
            )}
            {reason && (
              <Text size="sm" c="var(--mantine-color-warning)">
                {reason}
              </Text>
            )}
          </Choice>
        );
      })}
    </Choices>
  );
}
