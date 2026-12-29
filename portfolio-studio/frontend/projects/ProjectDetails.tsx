import { Button, Group, SegmentedControl, Stack, Switch, Text, TextInput } from "@mantine/core";
import { BookmarkEditor } from "./BookmarkEditor";
import type { Place, Project } from "./media";

interface ProjectDetailsProps {
  project: Project;
  onPlace: (place: Place) => void;
  onEdit: (change: (project: Project) => Project) => void;
  onRemove: () => void;
}

/** Everything about a project that is not its contents. */
export function ProjectDetails({ project, onPlace, onEdit, onRemove }: ProjectDetailsProps) {
  const edit = (values: Partial<Project>) => onEdit((current) => ({ ...current, ...values }));
  return (
    <Stack>
      <Group align="flex-end">
        <Stack gap={4}>
          <Text size="sm" fw={500}>
            Place
          </Text>
          <SegmentedControl
            data={[
              { value: "main", label: "Main" },
              { value: "archive", label: "Archive" },
            ]}
            value={project.place}
            onChange={(place) => onPlace(place as Place)}
          />
        </Stack>
        <Switch
          label="Active"
          description="Shows on the site; its files stay public either way"
          checked={project.visible}
          onChange={(event) => edit({ visible: event.currentTarget.checked })}
        />
      </Group>
      <TextInput
        w={320}
        label="Title"
        value={project.title}
        onChange={(event) => edit({ title: event.currentTarget.value })}
      />
      <Group align="flex-end">
        <TextInput
          w={250}
          label="Heading"
          value={project.heading}
          onChange={(event) => edit({ heading: event.currentTarget.value })}
        />
        <TextInput
          w={330}
          label="Context"
          description="The line under the heading, such as the employer"
          value={project.context}
          onChange={(event) => edit({ context: event.currentTarget.value })}
        />
      </Group>
      <BookmarkEditor project={project} onEdit={onEdit} />
      <Text size="sm" c="dimmed">
        Page anchor: #{project.id}
      </Text>
      <Group>
        <Button color="red" variant="light" onClick={onRemove}>
          Remove project
        </Button>
        <Text size="sm" c="dimmed">
          Removing never deletes the files.
        </Text>
      </Group>
    </Stack>
  );
}
