import { NavLink, Popover, ScrollArea, Text, TextInput } from "@mantine/core";
import { useState } from "react";
import { ToolButton } from "../app/ToolButton";
import type { Project } from "./media";
import { PHOTOGRAPHY } from "./Shelf";

interface MoveToProps {
  projects: Project[];
  open: string;
  /** Why nothing can move, such as an empty selection. */
  problem: string | null;
  /** Why the selection cannot go to Photography. */
  photographyProblem: string | null;
  onMove: (to: string) => void;
}

/** Moves the selection without dragging: a searchable list of every other project. */
export function MoveTo({ projects, open, problem, photographyProblem, onMove }: MoveToProps) {
  const [opened, setOpened] = useState(false);
  const [search, setSearch] = useState("");
  const places = [
    { heading: "Main", items: projects.filter((project) => project.place === "main") },
    { heading: "Photography", items: [{ id: PHOTOGRAPHY, title: "Photography" }] },
    { heading: "Archive", items: projects.filter((project) => project.place === "archive") },
  ];
  const matches = ({ id, title }: { id: string; title: string }) =>
    id !== open && title.toLowerCase().includes(search.trim().toLowerCase());
  const close = () => {
    setOpened(false);
    setSearch("");
  };
  return (
    <Popover opened={opened} onChange={(next) => !next && close()} position="bottom-end" trapFocus>
      <Popover.Target>
        <ToolButton problem={problem} onClick={() => setOpened(!opened)}>
          Move to…
        </ToolButton>
      </Popover.Target>
      <Popover.Dropdown p="xs" w={320}>
        <TextInput
          size="xs"
          placeholder="Search projects"
          aria-label="Search projects"
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
        />
        <ScrollArea.Autosize mah={360} mt="xs">
          {places.map(({ heading, items }) => {
            const shown = items.filter(matches);
            if (!shown.length) return null;
            return (
              <div key={heading}>
                <Text size="xs" fw={700} c="dimmed" mt={4}>
                  {heading}
                </Text>
                {shown.map(({ id, title }) => {
                  const refused = id === PHOTOGRAPHY ? photographyProblem : null;
                  return (
                    <NavLink
                      key={id}
                      component="button"
                      py={5}
                      label={title}
                      description={refused}
                      disabled={!!refused}
                      onClick={() => {
                        close();
                        onMove(id);
                      }}
                    />
                  );
                })}
              </div>
            );
          })}
        </ScrollArea.Autosize>
      </Popover.Dropdown>
    </Popover>
  );
}
