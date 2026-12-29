import { Button, Group, Modal, TextInput } from "@mantine/core";
import { useState } from "react";
import type { Place } from "./media";

interface NewProjectProps {
  /** The group that the project joins; null closes the window. */
  place: Place | null;
  onClose: () => void;
  onAdd: (title: string, place: Place) => void;
}

/** Asks for the title of a new project. */
export function NewProject({ place, onClose, onAdd }: NewProjectProps) {
  const [title, setTitle] = useState("");
  const close = () => {
    setTitle("");
    onClose();
  };
  return (
    <Modal opened={place !== null} onClose={close} title="New project" centered>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!title.trim()) return;
          onAdd(title.trim(), place!);
          close();
        }}
      >
        <TextInput
          data-autofocus
          label="Title"
          value={title}
          onChange={(event) => setTitle(event.currentTarget.value)}
        />
        <Group justify="flex-end" mt="md">
          <Button variant="default" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" disabled={!title.trim()}>
            Add
          </Button>
        </Group>
      </form>
    </Modal>
  );
}
