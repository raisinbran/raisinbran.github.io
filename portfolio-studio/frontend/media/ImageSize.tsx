import type { ImageFacts } from "../../backend/api/api";
import { DEFAULT_IMAGE_SIZE, IMAGE_SIZES } from "../../shared/sizes";
import { Choices } from "../app/Choices";
import { Limit } from "./Limit";

interface ImageSizeProps {
  /** The original, or null when it could not be read. */
  file: ImageFacts | null;
  longSide: number | null | undefined;
  busy?: boolean;
  onChange: (longSide: number | null) => void;
}

/** How large the website image may be. */
export function ImageSize({ file, longSide, busy, onChange }: ImageSizeProps) {
  return (
    <Choices label="Resolution">
      <Limit
        {...{ label: "Resolution", what: "size", unit: "px", busy, onChange }}
        values={IMAGE_SIZES}
        standard={DEFAULT_IMAGE_SIZE}
        own={file && Math.max(file.width, file.height)}
        value={longSide}
      />
    </Choices>
  );
}
