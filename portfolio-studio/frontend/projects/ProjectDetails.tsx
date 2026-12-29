import { Button, Group, SegmentedControl, Stack, Switch, Text, TextInput } from "@mantine/core";
import { Field } from "../app/Choices";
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
      <Group gap="xl">
        <Field label="Place">
          {(id) => (
            <SegmentedControl
              id={id}
              aria-label="Place"
              data={[
                { value: "main", label: "Main" },
                { value: "archive", label: "Archive" },
              ]}
              value={project.place}
              onChange={(place) => onPlace(place as Place)}
            />
          )}
        </Field>
        <Field label="Active" hint="Shows on the site; its files stay public either way.">
          {(id) => (
            <Switch
              id={id}
              checked={project.visible}
              onChange={(event) => edit({ visible: event.currentTarget.checked })}
            />
          )}
        </Field>
      </Group>
      <TextInput
        w={320}
        label="Title"
        value={project.title}
        onChange={(event) => edit({ title: event.currentTarget.value })}
      />
      <Group>
        <Field label="Heading">
          {(id) => (
            <TextInput
              id={id}
              w={250}
              value={project.heading}
              onChange={(event) => edit({ heading: event.currentTarget.value })}
            />
          )}
        </Field>
        <Field label="Context" hint="The line under the heading, such as the employer.">
          {(id) => (
            <TextInput
              id={id}
              w={330}
              value={project.context}
              onChange={(event) => edit({ context: event.currentTarget.value })}
            />
          )}
        </Field>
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
