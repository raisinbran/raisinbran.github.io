import { Badge, Box, Text } from "@mantine/core";
import type { KeyboardEvent, MouseEvent, PointerEvent } from "react";
import type { Catalogs } from "../../backend/api/api";
import { photoSrc } from "../../shared/library";
import { siteImage } from "../app/portfolio";
import type { Item } from "./media";

export interface Tile {
  key: string;
  /** The item's place in the whole list, which a search can leave gaps in. */
  index: number;
  /** What a screen reader calls it. */
  label: string;
  image?: string;
  /** A video without a poster shows a frame of its own, one second in because many fade in from black. */
  video?: string;
  text?: string;
  caption?: string;
  badges?: { label: string; color: string }[];
  locked?: boolean;
}

/** The words of an HTML text, for a tile that shows its start. */
const wordsOf = (html: string) =>
  new DOMParser()
    .parseFromString(html.replace(/<(br|\/p|\/li)>/g, "$& "), "text/html")
    .body.textContent.replace(/[\u00ad\u200b]/g, "")
    .replace(/\s+/g, " ")
    .trim();

export function tileOf(item: Item, key: string, index: number): Tile {
  if (item.kind === "text") return { key, index, label: "Text", text: wordsOf(item.html) };
  const video = item.kind === "video";
  const name = item.caption || item.alt || item.src.slice(item.src.lastIndexOf("/") + 1);
  return {
    key,
    index,
    label: `${video ? "Video" : "Photo"}: ${name}`,
    image: video ? item.poster : item.src,
    video: video && !item.poster ? item.src : undefined,
    caption: item.caption,
    badges: [
      ...(video ? [{ label: "Video", color: "dark" }] : []),
      ...(item.sound ? [{ label: "Sound", color: "gray" }] : []),
      ...(!video && !item.alt.trim() ? [{ label: "No description", color: "yellow" }] : []),
    ],
  };
}

export const photoTile = (
  photo: Catalogs["photography"]["photos"][number],
  index: number,
): Tile => ({
  key: photo.file,
  index,
  label: `Photo: ${photo.alt}`,
  image: photoSrc(photo),
  locked: photo.locked,
  badges: [
    ...(photo.visible ? [] : [{ label: "Inactive", color: "gray" }]),
    ...(photo.locked ? [{ label: "Locked", color: "orange" }] : []),
  ],
});

interface ContentsGridProps {
  label: string;
  tiles: Tile[];
  /** How many items the whole list has; a drop below the last tile goes there. */
  count: number;
  selected: number[];
  /** The selected items are being dragged, so they show dimmed. */
  dragging: boolean;
  /** A drop would land before the item at this place. */
  spot: number | null;
  onSelect: (indexes: number[]) => void;
  onPress: (event: PointerEvent, index: number) => void;
  onEdit: () => void;
  onRemove: () => void;
  onShift: (direction: -1 | 1) => void;
}

/** The open project's items as tiles, in page order. */
export function ContentsGrid(props: ContentsGridProps) {
  const { label, tiles, count, selected, dragging, spot } = props;
  const { onSelect, onPress, onEdit, onRemove, onShift } = props;
  const last = tiles.at(-1)?.index;

  function click(event: MouseEvent, index: number) {
    if (event.shiftKey && selected.length) {
      const [from, to] = [selected[0], index].sort((a, b) => a - b);
      const between = tiles.map((tile) => tile.index).filter((at) => at >= from && at <= to);
      // The first one stays first, so another Shift-click still counts from it.
      return onSelect([selected[0], ...between.filter((at) => at !== selected[0])]);
    }
    if (event.ctrlKey || event.metaKey) return onSelect(toggled(selected, index));
    onSelect([index]);
  }

  function key(event: KeyboardEvent<HTMLElement>, index: number) {
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key] as -1 | 1 | undefined;
    if (direction && event.altKey) onShift(direction);
    else if (event.key.startsWith("Arrow")) focusBeside(event.currentTarget, event.key);
    else if (event.key === " ") onSelect(toggled(selected, index));
    else if (event.key === "Enter") {
      onSelect([index]);
      onEdit();
    } else if (event.key === "Delete" || event.key === "Backspace") onRemove();
    else if (event.key === "a" && (event.ctrlKey || event.metaKey))
      onSelect(tiles.map((tile) => tile.index));
    else return;
    event.preventDefault();
  }

  return (
    <Box
      role="listbox"
      aria-label={label}
      aria-multiselectable
      data-drop="contents"
      data-drop-value={count}
      data-drop-scroll
      onClick={(event) => !(event.target as Element).closest("[role=option]") && onSelect([])}
      style={{ flex: "1 1 0", minHeight: 0, overflowY: "auto", padding: 4 }}
    >
      <Box
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(144px, 1fr))",
          gap: 8,
        }}
      >
        {tiles.map((tile) => {
          const on = selected.includes(tile.index);
          const line =
            spot === tile.index
              ? "left"
              : tile.index === last && spot !== null && spot > last
                ? "right"
                : null;
          return (
            <Box
              key={tile.key}
              role="option"
              tabIndex={tile.index === (selected.at(-1) ?? tiles[0].index) ? 0 : -1}
              aria-label={tile.label}
              aria-selected={on}
              data-drop="item"
              data-drop-value={tile.index}
              onClick={(event) => click(event, tile.index)}
              onDoubleClick={onEdit}
              onPointerDown={(event) => !tile.locked && onPress(event, tile.index)}
              onKeyDown={(event) => key(event, tile.index)}
              style={{
                position: "relative",
                height: 122,
                borderRadius: 4,
                cursor: tile.locked ? "default" : "grab",
                userSelect: "none",
                touchAction: "none",
                opacity: on && dragging ? 0.4 : 1,
                outline: on ? "3px solid var(--mantine-primary-color-filled)" : undefined,
              }}
            >
              <TileFace tile={tile} />
              {line && (
                <Box
                  style={{
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    [line]: -6,
                    width: 4,
                    borderRadius: 2,
                    background: "var(--mantine-color-orange-6)",
                  }}
                />
              )}
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}

const toggled = (selected: number[], index: number) =>
  selected.includes(index) ? selected.filter((at) => at !== index) : [...selected, index];

/** Moves the focus to the tile beside, above or below this one. */
function focusBeside(tile: HTMLElement, key: string) {
  const tiles = [...tile.parentElement!.children] as HTMLElement[];
  const columns = tiles.filter((each) => each.offsetTop === tiles[0].offsetTop).length;
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[key] ?? 0;
  tiles[tiles.indexOf(tile) + step]?.focus();
}

const FILL = { width: "100%", height: "100%", objectFit: "cover", display: "block" } as const;

function TileFace({ tile }: { tile: Tile }) {
  if (tile.text !== undefined)
    return (
      <Box
        p="6px 10px"
        h="100%"
        style={{
          overflow: "hidden",
          borderRadius: 4,
          border: "1px solid var(--mantine-color-default-border)",
          background: "var(--mantine-color-body)",
        }}
      >
        <Text size="xs" fw={700}>
          Text
        </Text>
        <Text size="xs" lineClamp={5}>
          {tile.text}
        </Text>
      </Box>
    );
  return (
    <Box
      h="100%"
      bg="var(--mantine-color-default-hover)"
      style={{ overflow: "hidden", borderRadius: 4 }}
    >
      {tile.image && (
        <img src={siteImage(tile.image)} alt="" loading="lazy" draggable={false} style={FILL} />
      )}
      {tile.video && (
        <video src={`${siteImage(tile.video)}#t=1`} preload="metadata" muted style={FILL} />
      )}
      {tile.badges && (
        <Box style={{ position: "absolute", top: 5, left: 5, display: "flex", gap: 4 }}>
          {tile.badges.map((badge) => (
            <Badge key={badge.label} size="xs" color={badge.color}>
              {badge.label}
            </Badge>
          ))}
        </Box>
      )}
      {tile.caption && (
        <Text
          size="11px"
          lh={1.3}
          c="white"
          truncate
          style={{
            position: "absolute",
            inset: "auto 0 0",
            padding: "14px 7px 4px",
            borderRadius: "0 0 4px 4px",
            background: "linear-gradient(0deg, #0a1217ee 30%, #0a121700)",
          }}
        >
          {tile.caption}
        </Text>
      )}
    </Box>
  );
}
