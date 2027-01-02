import {
  Badge,
  Box,
  Button,
  Checkbox,
  Chip,
  Group,
  Modal,
  Stack,
  Text,
  TextInput,
  Tooltip,
} from "@mantine/core";
import { useState } from "react";
import type { Catalogs } from "../../backend/api/api";
import { useEditor } from "../app/editor";
import { siteImage } from "../app/portfolio";
import { filesToPick, usedIn, type FileFilter, type GalleryFile } from "./gallery";

const FILTERS: [FileFilter, string][] = [
  ["all", "All"],
  ["photos", "Photos"],
  ["videos", "Videos"],
  ["unused", "Not used yet"],
];

interface LibraryPickerProps {
  title: string;
  opened: boolean;
  /** Picks exactly one file, as when replacing one. */
  single?: boolean;
  /** Leaves out videos, where only an image can show. */
  images?: boolean;
  /** Why a file cannot be picked here, or null; it stays in view, dimmed. */
  problem?: (src: string) => string | null;
  /** Brings files that are not in the app yet. The ones it returns are picked; nothing closes the gallery. */
  importing?: { label: string; run: () => Promise<string[] | undefined> | void };
  onClose: () => void;
  onPick: (sources: string[]) => void;
}

/** A gallery of every file in the app, newest first, to pick one or several from. */
export function LibraryPicker(props: LibraryPickerProps) {
  const { title, opened, onClose, ...gallery } = props;
  const catalogs = useEditor((state) => state.catalogs);
  return (
    <Modal opened={opened} onClose={onClose} title={title} size="min(1100px, 94vw)" centered>
      {/* Mounted only while open, so it always starts with nothing picked. */}
      {catalogs && <Gallery catalogs={catalogs} onClose={onClose} {...gallery} />}
    </Modal>
  );
}

type GalleryProps = Omit<LibraryPickerProps, "title" | "opened"> & { catalogs: Catalogs };

function Gallery(props: GalleryProps) {
  const { catalogs, single, images, problem, importing, onClose, onPick } = props;
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FileFilter>("all");
  const [chosen, setChosen] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const files = filesToPick(catalogs, { search, filter, images });

  function toggle(src: string) {
    if (single) return setChosen([src]);
    setChosen(chosen.includes(src) ? chosen.filter((each) => each !== src) : [...chosen, src]);
  }

  function pick(sources: string[]) {
    onPick(sources);
    onClose();
  }

  async function bringIn() {
    setError(null);
    try {
      const imported = await importing!.run();
      if (!imported) return onClose();
      setSearch("");
      setFilter("all");
      setChosen((before) => (single ? imported.slice(0, 1) : [...before, ...imported]));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    }
  }

  return (
    <Stack gap="sm">
      <Group gap="xs">
        <TextInput
          data-autofocus
          w={230}
          placeholder="Search"
          aria-label="Search file names, descriptions and projects"
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
        />
        <Chip.Group value={filter} onChange={(value) => setFilter(value as FileFilter)}>
          {FILTERS.filter(([value]) => !(images && value === "videos")).map(([value, label]) => (
            <Chip key={value} value={value} icon={null}>
              {label}
            </Chip>
          ))}
        </Chip.Group>
        {importing && (
          <Button variant="default" ml="auto" onClick={() => void bringIn()}>
            {importing.label}
          </Button>
        )}
      </Group>
      {error && <Text c="red">{error}</Text>}
      <Box
        role="group"
        aria-label="Files"
        style={{ height: "min(480px, calc(100dvh - 260px))", overflowY: "auto", padding: 4 }}
      >
        <Box
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(136px, 1fr))",
            gap: 8,
          }}
        >
          {files.map((file) => (
            <File
              key={file.src}
              file={file}
              picked={chosen.includes(file.src)}
              problem={problem?.(file.src) ?? null}
              single={!!single}
              onToggle={() => toggle(file.src)}
              // The two clicks of a double click have undone each other.
              onPick={() => pick([...chosen.filter((src) => src !== file.src), file.src])}
            />
          ))}
        </Box>
        {files.length === 0 && (
          <Text size="sm" c="dimmed">
            No files match.
          </Text>
        )}
      </Box>
      <Group justify="space-between">
        <Text size="sm" c="dimmed">
          {!single && chosen.length > 0 && `${chosen.length} selected`}
        </Text>
        <Group gap="xs">
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={chosen.length === 0} onClick={() => pick(chosen)}>
            {single ? "Use" : `Add ${chosen.length || ""}`}
          </Button>
        </Group>
      </Group>
    </Stack>
  );
}

interface FileProps {
  file: GalleryFile;
  picked: boolean;
  problem: string | null;
  single: boolean;
  onToggle: () => void;
  onPick: () => void;
}

const FILL = { width: "100%", height: "100%", objectFit: "cover", display: "block" } as const;

function File({ file, picked, problem, single, onToggle, onPick }: FileProps) {
  const { src, name, video, still } = file;
  return (
    <Tooltip label={`${name}. ${problem ?? usedIn(file)}`} position="bottom" multiline maw={320}>
      <Box
        component="button"
        type="button"
        aria-label={name}
        aria-pressed={picked}
        aria-disabled={!!problem}
        onClick={() => !problem && onToggle()}
        onDoubleClick={() => !problem && onPick()}
        bg="var(--mantine-color-default-hover)"
        style={{
          position: "relative",
          height: 112,
          padding: 0,
          border: 0,
          borderRadius: 4,
          cursor: problem ? "default" : "pointer",
          opacity: problem ? 0.35 : 1,
          outline: picked ? "3px solid var(--mantine-primary-color-filled)" : undefined,
        }}
      >
        <Box h="100%" style={{ overflow: "hidden", borderRadius: 4 }}>
          {still ? (
            <img src={siteImage(still)} alt="" loading="lazy" draggable={false} style={FILL} />
          ) : (
            <video src={`${siteImage(src)}#t=1`} preload="metadata" muted style={FILL} />
          )}
        </Box>
        {video && (
          <Badge size="xs" color="dark" style={{ position: "absolute", top: 6, left: 6 }}>
            Video
          </Badge>
        )}
        {!single && !problem && (
          // The whole picture is the button; this only shows its state.
          <Checkbox
            readOnly
            tabIndex={-1}
            aria-hidden
            size="xs"
            checked={picked}
            style={{ position: "absolute", top: 6, right: 6, pointerEvents: "none" }}
          />
        )}
      </Box>
    </Tooltip>
  );
}
