import { Button, Group, Modal, MultiSelect, Stack, Text } from "@mantine/core";
import { useEffect, useRef, useState } from "react";
import { useEditor } from "../app/editor";
import type { Measured } from "../projects/contents";

interface TagsWindowProps {
  /** The photos that will join Photography; none closes the window. */
  sources: string[];
  onClose: () => void;
  onAdd: (measured: Measured, tags: string[]) => void;
}

/** Asks for the tags that the gallery filters by, before photos join Photography. */
export function TagsWindow({ sources, onClose, onAdd }: TagsWindowProps) {
  const known = useEditor((state) => state.catalogs?.photography.photoTags ?? []);
  const [tags, setTags] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  // Counts the windows that closed, so that an Add still measuring then does nothing.
  const closed = useRef(0);
  useEffect(() => () => void closed.current++, [sources]);

  async function add() {
    const opened = closed.current;
    const measured: Measured = {};
    for (const src of sources) {
      const result = await window.portfolio["photos.measure"](src);
      if (closed.current !== opened) return;
      if (!result.ok) return setError(result.error.message);
      measured[src] = result.value;
    }
    setError(null);
    onAdd(measured, tags);
    setTags([]);
    onClose();
  }

  return (
    <Modal
      opened={sources.length > 0}
      onClose={onClose}
      title={
        sources.length > 1 ? `Add ${sources.length} photos to Photography` : "Add to Photography"
      }
      centered
    >
      <Stack>
        <MultiSelect
          label="Tags"
          description="At least one; the gallery filters by tag"
          data={known}
          value={tags}
          onChange={setTags}
        />
        {error && <Text c="red">{error}</Text>}
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={tags.length === 0} onClick={() => void add()}>
            Add
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
