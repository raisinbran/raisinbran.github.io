import { Paper, Portal, Text } from "@mantine/core";
import type { Catalogs } from "../../backend/api/api";
import { photoSrc } from "../../shared/library";
import { siteImage } from "../app/portfolio";
import { contentsOf } from "./contents";
import type { Drag, Dragged } from "./drag";
import { PHOTOGRAPHY } from "./Shelf";

interface DragLabelProps {
  drag: Drag;
  catalogs: Catalogs;
  /** Why a drop here is refused. */
  problem: string | null;
}

/** What is being dragged, beside the pointer. */
export function DragLabel({ drag, catalogs, problem }: DragLabelProps) {
  const { picture, text } = described(drag.what, catalogs);
  return (
    <Portal>
      <Paper
        withBorder
        shadow="md"
        p={6}
        style={{
          position: "fixed",
          left: Math.min(drag.x + 14, window.innerWidth - 200),
          top: drag.y + 14,
          zIndex: 1000,
          display: "flex",
          alignItems: "center",
          gap: 8,
          maxWidth: 190,
          pointerEvents: "none",
        }}
      >
        {picture && (
          <img src={picture} alt="" width={52} height={40} style={{ objectFit: "cover" }} />
        )}
        <Text size="sm" fw={600} c={problem ? "red" : undefined}>
          {problem ?? text}
        </Text>
      </Paper>
    </Portal>
  );
}

function described(what: Dragged, catalogs: Catalogs): { picture?: string; text: string } {
  const { projects } = catalogs.projects;
  if (what.kind === "project")
    return { text: projects.find((each) => each.id === what.id)?.title ?? "" };
  const count = what.indexes.length;
  return {
    text: count === 1 ? "1 item" : `${count} items`,
    picture: pictureOf(catalogs, what.from, what.indexes[0]),
  };
}

function pictureOf(catalogs: Catalogs, from: string, index: number): string | undefined {
  if (from === PHOTOGRAPHY) return siteImage(photoSrc(catalogs.photography.photos[index]));
  const project = catalogs.projects.projects.find((each) => each.id === from);
  const item = project && contentsOf(project)[index];
  if (!item || item.kind === "text") return undefined;
  const still = item.kind === "video" ? item.poster : item.src;
  return still && siteImage(still);
}
