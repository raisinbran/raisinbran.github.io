import { ActionIcon, Box, Checkbox, Group, Text, Tooltip } from "@mantine/core";
import type { ReactNode } from "react";

interface ChoicesProps {
  /** Stands left of the choices, in a column shared by all rows of a window. */
  label: string;
  children: ReactNode;
}

/** One row of choices of equal standing. Every row has the same text size, box size and spacing. */
export function Choices({ label, children }: ChoicesProps) {
  return (
    <Group gap="md" align="flex-start" wrap="nowrap" role="group" aria-label={label}>
      <Text size="sm" c="dimmed" w={130} style={{ flexShrink: 0 }} lh="28px">
        {label}
      </Text>
      {/* The space between two choices is several times the space inside one. */}
      <Group gap="4px 36px">
        {children}
      </Group>
    </Group>
  );
}

interface ChoiceProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Why the box cannot be used, such as "Nonfunctional: this clip has no sound." */
  problem?: string | false;
  /** Ignores ticks for now, without greying the box, which would lose the keyboard's place. */
  busy?: boolean;
  /** What stands right of the label, such as a `Hint`. */
  children?: ReactNode;
}

export function Choice({ label, checked, onChange, problem, busy, children }: ChoiceProps) {
  return (
    <Group gap={4} wrap="nowrap" mih={28}>
      <Tooltip label={problem} disabled={!problem}>
        <Box>
          <Checkbox
            label={label}
            checked={checked}
            disabled={!!problem}
            styles={{ label: { paddingInlineStart: 8 } }}
            onChange={(event) => !busy && onChange(event.currentTarget.checked)}
          />
        </Box>
      </Tooltip>
      {children}
    </Group>
  );
}

const ICONS = {
  info: { color: "dimmed", path: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5M12 8v.01" },
  warning: { color: "warning", path: "M12 4 2.8 20h18.4ZM12 10v4.5M12 17.2v.01" },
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
      <ActionIcon
        variant="transparent"
        size={22}
        aria-label={`${kind === "info" ? "About" : "Warning about"} ${about}: ${text}`}
      >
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
