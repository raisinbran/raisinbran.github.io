import { Box, NativeSelect, Tooltip } from "@mantine/core";
import { below, chosenValue } from "../../shared/sizes";
import { recommended } from "../app/Choices";

interface LimitProps {
  /** For screen readers, such as "Resolution". */
  label: string;
  /** Such as "size", for "Original size". */
  what: string;
  unit: string;
  values: number[];
  standard: number;
  /** The original's own value, which is the most the website's file can have. */
  own: number | null | undefined;
  /** What the owner chose, or missing for the standard. */
  value: number | null | undefined;
  busy?: boolean;
  onChange: (value: number | null) => void;
}

/** The most that the website's file may have of something, or the original's own value. */
export function Limit(props: LimitProps) {
  const { label, what, unit, values, standard, own, value, busy, onChange } = props;
  const lower = below(values, own);
  return (
    <Tooltip
      label={`Nonfunctional: the original's ${what} is already the lowest choice.`}
      disabled={lower.length > 0}
    >
      <Box>
        <NativeSelect
          size="xs"
          styles={{ input: { fontSize: "var(--mantine-font-size-sm)" } }}
          aria-label={label}
          data={[
            { value: "", label: recommended(`Original ${what}`, !lower.includes(standard)) },
            ...lower.map((each) => ({
              value: String(each),
              label: recommended(`Up to ${each} ${unit}`, each === standard),
            })),
          ]}
          value={String(chosenValue(value, standard, own) ?? "")}
          disabled={!lower.length}
          onChange={(event) =>
            !busy && onChange(event.currentTarget.value ? Number(event.currentTarget.value) : null)
          }
        />
      </Box>
    </Tooltip>
  );
}
