import { ActionIcon, Badge, Box, Text, Tooltip } from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import type { PointerEvent, ReactNode } from "react";
import { siteImage } from "../app/portfolio";
import { bookmarkPicture } from "./bookmark";
import type { Spot } from "./drag";
import type { Place, Project } from "./media";
import { GROUP_GAP, SHELF_GAP, shelfLayout } from "./shelf-layout";

/** The Photography bookmark's id. Project ids are page anchors, which cannot hold a colon. */
export const PHOTOGRAPHY = "page:photography";

const PLACE_LABEL: Record<Place, string> = { main: "Main", archive: "Archive" };

interface ShelfProps {
  /** Main projects first, then the archive. */
  projects: Project[];
  /** The site path of the first photo, which the site's own Photography bookmark shows. */
  photo?: string;
  open: string;
  /** Where the dragged thing would land. */
  spot: Spot | null;
  /** A project's bookmark is dragged, so spots are between bookmarks instead of on them. */
  ordering: boolean;
  onOpen: (id: string) => void;
  onAdd: (place: Place) => void;
  onShift: (id: string, direction: -1 | 1) => void;
  onPress: (event: PointerEvent, id: string) => void;
}

/** Every project as a small bookmark, in the site's order, always in view above the open one. */
export function Shelf(props: ShelfProps) {
  const { projects, photo, open, spot, ordering, onOpen, onAdd, onShift, onPress } = props;
  const { ref, width } = useElementSize();
  const inPlace = (place: Place) => projects.filter((project) => project.place === place);
  const layout = shelfLayout(width, inPlace("main").length, inPlace("archive").length);

  const bookmark = (id: string, title: string, picture: ReactNode, project?: Project) => {
    const target = spot?.on === "bookmark" && spot.id === id ? spot : null;
    const line = ordering && target && project ? (target.after ? "right" : "left") : null;
    return (
      <Box
        key={id}
        component="button"
        type="button"
        aria-pressed={open === id}
        data-drop="bookmark"
        data-drop-value={id}
        onClick={() => onOpen(id)}
        onPointerDown={project && ((event: PointerEvent) => onPress(event, id))}
        onKeyDown={(event) => {
          const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key] as -1 | 1 | undefined;
          if (!project || !direction || !event.altKey) return;
          event.preventDefault();
          onShift(id, direction);
        }}
        style={{
          position: "relative",
          width: layout.width,
          height: layout.height,
          padding: 0,
          border: 0,
          borderRadius: 4,
          background: "#0a1217",
          cursor: "pointer",
          touchAction: "none",
          outline: target && !line ? "3px dashed var(--mantine-color-orange-6)" : undefined,
          outlineOffset: 1,
          boxShadow:
            open === id
              ? "0 0 0 2px var(--mantine-color-body), 0 0 0 5px var(--mantine-primary-color-filled)"
              : undefined,
        }}
      >
        <Box style={{ position: "absolute", inset: 0, overflow: "hidden", borderRadius: 4 }}>
          {picture}
          {/* White on a dark shade in both color schemes, as on the site. */}
          <Box
            style={{
              position: "absolute",
              inset: "auto 0 0",
              padding: "14px 7px 4px",
              background: "linear-gradient(0deg, #0a1217ee 45%, #0a121700)",
            }}
          >
            <Text size="11.5px" fw={600} lh={1.2} lineClamp={3} ta="left" c="white">
              {title}
            </Text>
          </Box>
        </Box>
        {project && !project.visible && (
          <Badge size="xs" color="gray" style={{ position: "absolute", top: 4, right: 4 }}>
            Inactive
          </Badge>
        )}
        {line && (
          <Box
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              [line]: -5,
              width: 3,
              background: "var(--mantine-color-orange-6)",
            }}
          />
        )}
      </Box>
    );
  };

  const group = (place: Place) => {
    const columns = layout.columns[place];
    const over = spot?.on === "group" && spot.place === place;
    return (
      <Box
        role="group"
        aria-label={PLACE_LABEL[place]}
        data-drop="group"
        data-drop-value={place}
        style={{ outline: over ? "3px dashed var(--mantine-color-orange-6)" : undefined }}
      >
        <Box style={{ display: "flex", alignItems: "center", gap: 4, height: 22 }}>
          <Text size="xs" fw={700} c="dimmed">
            {PLACE_LABEL[place]}
          </Text>
          <Tooltip label={`New project in ${PLACE_LABEL[place]}`}>
            <ActionIcon
              size={18}
              variant="subtle"
              color="gray"
              aria-label={`New project in ${PLACE_LABEL[place]}`}
              onClick={() => onAdd(place)}
            >
              +
            </ActionIcon>
          </Tooltip>
        </Box>
        <Box
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${columns}, ${layout.width}px)`,
            gap: SHELF_GAP,
            minHeight: layout.height,
          }}
        >
          {inPlace(place).map((project) => {
            const { image, position } = bookmarkPicture(project);
            return bookmark(
              project.id,
              project.bookmark?.title || project.title,
              image && <Picture src={image} position={position} />,
              project,
            );
          })}
        </Box>
      </Box>
    );
  };

  return (
    <Box
      ref={ref}
      role="toolbar"
      aria-label="Projects"
      style={{ display: "flex", gap: GROUP_GAP, flex: "none" }}
    >
      {group("main")}
      <Box role="group" aria-label="Photography">
        <Text size="xs" fw={700} c="dimmed" h={22} lh="22px">
          Photography
        </Text>
        {bookmark(PHOTOGRAPHY, "Photography", photo && <Picture src={photo} position="50% 50%" />)}
      </Box>
      {group("archive")}
    </Box>
  );
}

const Picture = ({ src, position }: { src: string; position: string }) => (
  <img
    src={siteImage(src)}
    alt=""
    draggable={false}
    style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: position }}
  />
);
