import { Button, Checkbox, Group, Stack, TextInput, Title } from "@mantine/core";
import { useState } from "react";
import { PLACE_PAGE } from "../../shared/library";
import { CropBox } from "../app/CropBox";
import { LibraryPicker } from "../media/LibraryPicker";
import type { Project } from "./media";

interface CoverEditorProps {
  project: Project;
  edit: (values: Partial<Project>) => void;
}

/** The picture behind the project's title on its own page. */
export function CoverEditor({ project, edit }: CoverEditorProps) {
  const [picking, setPicking] = useState(false);
  // The strip is 71em wide on a 1440 px screen, and 5em high unless the project says more.
  const height = Number.parseFloat(project.headerMinHeight ?? "") || (project.hero ? 8 : 5);
  return (
    <Stack gap="xs" role="group" aria-label="Cover">
      <Title order={5}>Cover</Title>
      {project.cover && (
        <CropBox
          label="Cover crop"
          src={project.cover}
          position={project.coverPosition}
          box={{ width: 568, height: height * 8 }}
          cssSize={project.coverSize}
          onChange={(coverPosition) => edit({ coverPosition })}
        />
      )}
      <Group align="flex-end">
        <TextInput
          w={340}
          readOnly
          label="Cover picture"
          placeholder="None"
          value={project.cover}
        />
        <Button variant="default" onClick={() => setPicking(true)}>
          Choose from library
        </Button>
        <Checkbox
          label="Hero"
          description="A taller header with a darker shade"
          checked={project.hero}
          onChange={(event) => edit({ hero: event.currentTarget.checked })}
        />
      </Group>
      <LibraryPicker
        page={PLACE_PAGE[project.place]}
        opened={picking}
        single
        images
        taken={[]}
        onClose={() => setPicking(false)}
        onPick={([cover]) => edit({ cover, coverPosition: "50% 50%" })}
      />
    </Stack>
  );
}
