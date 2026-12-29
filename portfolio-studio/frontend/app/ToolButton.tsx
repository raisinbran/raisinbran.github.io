import { Box, Button, Tooltip, type ButtonProps } from "@mantine/core";
import type { ReactNode, Ref } from "react";

interface ToolButtonProps extends ButtonProps {
  /** Why the button cannot be used now, in one sentence; it is greyed out and says so on hover. */
  problem?: string | null;
  onClick: () => void;
  children: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

/** A toolbar button that keeps its place when it cannot be used. */
export function ToolButton({ problem, children, ref, ...button }: ToolButtonProps) {
  return (
    <Tooltip label={`Unavailable: ${problem}`} disabled={!problem}>
      {/* A disabled button gets no pointer events, so the tooltip belongs to the box around it. */}
      <Box ref={ref}>
        <Button variant="default" {...button} disabled={!!problem}>
          {children}
        </Button>
      </Box>
    </Tooltip>
  );
}
