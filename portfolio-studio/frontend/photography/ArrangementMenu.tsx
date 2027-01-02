import { Button, Menu, Text } from "@mantine/core";
import { useState } from "react";
import type { Catalogs } from "../../backend/api/api";
import { editCatalogs } from "../app/editor";
import {
  arrangePhotos,
  reverseUnlocked,
  suggestArrangement,
  type ArrangementStrategy,
} from "./arrangement";

type Photography = Catalogs["photography"];

const ARRANGEMENTS: { value: ArrangementStrategy | "tags"; label: string }[] = [
  { value: "balanced", label: "Balanced" },
  { value: "color", label: "Color harmony" },
  { value: "themes", label: "Thematic groups" },
  { value: "contrast", label: "Visual contrast" },
  { value: "tags", label: "Tags + alternating shapes" },
];

function editPhotography(change: (photography: Photography) => Photography) {
  editCatalogs((catalogs) => ({ ...catalogs, photography: change(catalogs.photography) }));
}

/** Suggests an order for the whole gallery. Locked photos keep their places. */
export function ArrangementMenu({ disabled }: { disabled: boolean }) {
  const [arranging, setArranging] = useState(false);
  const [arrangementError, setArrangementError] = useState<string | null>(null);

  async function applyArrangement(strategy: ArrangementStrategy | "tags", reverse: boolean) {
    setArrangementError(null);
    setArranging(true);
    try {
      const appearances =
        strategy === "tags" ? null : await window.portfolio["photos.appearance"]();
      if (appearances && !appearances.ok) throw new Error(appearances.error.message);
      editPhotography((photography) => {
        const ordered =
          strategy === "tags"
            ? suggestArrangement(photography.photos, photography.photoTags)
            : arrangePhotos(photography.photos, strategy, appearances!.value);
        return { ...photography, photos: reverse ? reverseUnlocked(ordered) : ordered };
      });
    } catch (error) {
      setArrangementError(error instanceof Error ? error.message : String(error));
    } finally {
      setArranging(false);
    }
  }

  return (
    <>
      <Menu withinPortal>
        <Menu.Target>
          <Button variant="default" disabled={disabled || arranging} loading={arranging}>
            Arrangement
          </Button>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Label>Arrange by</Menu.Label>
          {ARRANGEMENTS.map((strategy) => (
            <Menu.Item
              key={strategy.value}
              onClick={() => void applyArrangement(strategy.value, false)}
            >
              {strategy.label}
            </Menu.Item>
          ))}
          <Menu.Divider />
          <Menu.Label>Reverse arrangement</Menu.Label>
          {ARRANGEMENTS.map((strategy) => (
            <Menu.Item
              key={`reverse-${strategy.value}`}
              onClick={() => void applyArrangement(strategy.value, true)}
            >
              {strategy.label} (reverse)
            </Menu.Item>
          ))}
          <Menu.Divider />
          <Menu.Item
            onClick={() =>
              editPhotography((photography) => ({
                ...photography,
                photos: reverseUnlocked(photography.photos),
              }))
            }
          >
            Reverse current order
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>

      {arrangementError && (
        <Text size="xs" c="red">
          {arrangementError}
        </Text>
      )}
    </>
  );
}
