import { ActionIcon, Group, Stack, Text, Tooltip } from "@mantine/core";
import { useId, type ReactNode } from "react";

const ICONS = {
  info: { color: "dimmed", path: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5M12 8v.01" },
};

interface HintProps {
  kind: keyof typeof ICONS;
  /** What the hint is about, for screen readers. */
  about: string;
  /** One sentence. */
  text: string;
}

/** A small icon that explains its neighbor. A button only so that the keyboard reaches it. */
export function Hint({ kind, about, text }: HintProps) {
  const { color, path } = ICONS[kind];
  return (
    <Tooltip
      label={text}
      multiline
      maw={260}
      events={{ hover: true, focus: true, touch: true }}
      openDelay={0}
    >
      <ActionIcon variant="transparent" size={22} aria-label={`About ${about}: ${text}`}>
        <svg
          viewBox="0 0 24 24"
          width={16}
          height={16}
          fill="none"
          stroke={`var(--mantine-color-${color})`}
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d={path} />
        </svg>
      </ActionIcon>
    </Tooltip>
  );
}

interface FieldProps {
  label: string;
  /** One sentence behind an (i). A description under one label would push it out of line with its neighbors. */
  hint?: string;
  /** Gets the id that the label points at. */
  children: (id: string) => ReactNode;
}

/** A label above its control. Fields in one row keep their labels on one line and their controls on another. */
export function Field({ label, hint, children }: FieldProps) {
  const id = useId();
  return (
    <Stack gap={2}>
      <Group gap={2} h={22} wrap="nowrap">
        <Text component="label" htmlFor={id} size="sm" fw={500}>
          {label}
        </Text>
        {hint && <Hint kind="info" about={label} text={hint} />}
      </Group>
      {/* A switch is lower than a field, and stands in the middle of the field's height. */}
      <Group h={36} gap="xs" wrap="nowrap">
        {children(id)}
      </Group>
    </Stack>
  );
}
