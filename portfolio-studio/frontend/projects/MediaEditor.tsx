import { Button, Group, SegmentedControl, Select, Stack, TextInput } from "@mantine/core";
import { setAlt } from "../../shared/library";
import { CropBox } from "../app/CropBox";
import { editCatalogs } from "../app/editor";
import { siteImage } from "../app/portfolio";
import type { Media } from "./media";

const PROMINENCES = [
  { value: "low", label: "Low" },
  { value: "normal", label: "Normal" },
  { value: "portraitBoost", label: "Portrait boost" },
  { value: "featured", label: "Featured" },
];

/** A square item's shape on the site. An item with its natural shape is not cropped, so it has no crop to move. */
const MEDIA_BOX = { width: 200, height: 200 };

interface MediaEditorProps {
  media: Media;
  onChange: (values: Partial<Media>) => void;
  onReplace: () => void;
  onRemove: () => void;
}

export function MediaEditor({ media, onChange, onReplace, onRemove }: MediaEditorProps) {
  const video = media.kind === "video";
  const still = video ? media.poster : media.src;
  return (
    <Group align="flex-start">
      <Stack w={MEDIA_BOX.width} style={{ flex: "none" }}>
        {media.cropMode === "square" ? (
          <CropBox
            label="Media crop"
            src={still || media.src}
            video={video && !still}
            position={media.position ?? "50% 50%"}
            box={MEDIA_BOX}
            onChange={(position) => onChange({ position })}
          />
        ) : (
          still && (
            <img
              src={siteImage(still)}
              alt=""
              style={{ maxWidth: "100%", maxHeight: MEDIA_BOX.height, objectFit: "contain" }}
            />
          )
        )}
      </Stack>
      <Stack gap="xs" flex={1} miw={250}>
        <Group align="flex-end" gap="xs">
          <SegmentedControl
            data={[
              { value: "image", label: "Image" },
              { value: "video", label: "Video" },
            ]}
            value={media.kind}
            // Images have no poster and no sound.
            onChange={(kind) =>
              onChange(
                kind === "image"
                  ? { kind: "image", poster: undefined, sound: undefined }
                  : { kind: "video" },
              )
            }
          />
          <Select
            w={140}
            label="Crop mode"
            data={[
              { value: "natural", label: "Natural shape" },
              { value: "square", label: "Square" },
            ]}
            value={media.cropMode ?? "natural"}
            allowDeselect={false}
            // The gallery reads the shape from displayRatio, so square sets 1 and natural clears it.
            onChange={(value) =>
              value === "square"
                ? onChange({ cropMode: "square", displayRatio: 1 })
                : onChange({ cropMode: "natural", displayRatio: null })
            }
          />
          <Select
            w={140}
            label="Prominence"
            description="Space in the gallery"
            data={PROMINENCES}
            value={media.prominence ?? "normal"}
            allowDeselect={false}
            onChange={(value) => value && onChange({ prominence: value as Media["prominence"] })}
          />
        </Group>
        <Group align="flex-end" gap="xs">
          <TextInput
            w={240}
            readOnly
            label={video ? "Video path" : "Image path"}
            value={media.src}
          />
          <Button variant="default" onClick={onReplace}>
            Replace from library
          </Button>
        </Group>
        {video ? (
          <TextInput
            maw={520}
            label="Poster path"
            description="The image shown before the video plays"
            value={media.poster ?? ""}
            onChange={(event) => onChange({ poster: event.currentTarget.value || undefined })}
          />
        ) : (
          <TextInput
            maw={520}
            label="Alt text"
            description="Read aloud by screen readers; the same on every page that uses this file"
            value={media.alt}
            onChange={(event) =>
              editCatalogs((catalogs) => setAlt(catalogs, media.src, event.currentTarget.value))
            }
          />
        )}
        <Group gap="xs">
          <TextInput
            w={250}
            label="Caption"
            value={media.caption}
            onChange={(event) => onChange({ caption: event.currentTarget.value })}
          />
          <TextInput
            w={170}
            label="Credit"
            value={media.credit}
            onChange={(event) => onChange({ credit: event.currentTarget.value })}
          />
        </Group>
        <Group>
          <Button color="red" variant="light" onClick={onRemove}>
            Remove from project
          </Button>
        </Group>
      </Stack>
    </Group>
  );
}
