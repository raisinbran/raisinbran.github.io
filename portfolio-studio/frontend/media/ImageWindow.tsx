import { Button, Group, Image, Modal, Stack, Table, Text } from "@mantine/core";
import { Fragment, useState } from "react";
import type { ConvertedImage, FileChoices, ImportedMedia } from "../../backend/api/api";
import { colorChanges, imageRows } from "../../shared/image-facts";
import { call, runShowingErrors } from "../app/portfolio";
import { ImageSize } from "./ImageSize";
import { KeepHidden } from "./KeepHidden";
import { Protect } from "./Protect";

interface ImageWindowProps {
  images: ConvertedImage[];
  onAdd: (media: ImportedMedia[]) => void;
  onClose: () => void;
}

/** Shows what importing changed in each image, before any of them enters the website folder. */
export function ImageWindow({ images: converted, onAdd, onClose }: ImageWindowProps) {
  const [images, setImages] = useState(converted);
  const [choices, setChoices] = useState<Record<number, FileChoices>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const color = images.some(({ change }) => colorChanges(change));
  const rows = images.map(({ change }) => imageRows(change, color));

  async function act(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    await runShowingErrors(action, setError);
    setBusy(false);
  }
  const cancel = () =>
    act(async () => {
      await call(window.portfolio["media.discard"]());
      onClose();
    });
  const choose = (at: number, choice: FileChoices) =>
    act(async () => {
      const next = { ...choices[at], ...choice };
      // The box answers at once; the table follows when the image is converted again.
      setChoices({ ...choices, [at]: next });
      try {
        const change = await call(window.portfolio["media.change"](at, next));
        setImages(images.map((image, index) => (index === at ? { ...image, change } : image)));
      } catch (error) {
        setChoices(choices);
        throw error;
      }
    });
  const add = () =>
    act(async () => {
      onAdd(await call(window.portfolio["media.add"]()));
      onClose();
    });

  return (
    <Modal
      opened
      onClose={() => {}}
      withCloseButton={false}
      closeOnEscape={false}
      closeOnClickOutside={false}
      size={1000}
      centered
      attributes={{ content: { "aria-label": "Import images" } }}
    >
      <Stack>
        <Table fz="sm" verticalSpacing={3} withRowBorders={false} style={{ whiteSpace: "nowrap" }}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th colSpan={2}>File</Table.Th>
              {rows[0].map(({ label }) => (
                <Table.Th key={label}>{label}</Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {images.map(({ name, url, change }, at) => (
              <Fragment key={url}>
                <Table.Tr style={{ borderTop: "1px solid var(--mantine-color-default-border)" }}>
                  <Table.Td rowSpan={2} w={220}>
                    <Group gap="xs" wrap="nowrap">
                      <Image src={url} w={56} h={56} fit="contain" alt="" />
                      <Text size="sm" style={{ overflowWrap: "anywhere", whiteSpace: "normal" }}>
                        {name}
                      </Text>
                    </Group>
                  </Table.Td>
                  <Table.Td c="dimmed">Chosen file</Table.Td>
                  {rows[at].map((row) => (
                    <Table.Td key={row.label}>{row.from}</Table.Td>
                  ))}
                </Table.Tr>
                <Table.Tr>
                  <Table.Td c="dimmed">Website image</Table.Td>
                  {rows[at].map((row) => (
                    <Table.Td
                      key={row.label}
                      {...(row.to[0] === row.from ? { c: "dimmed" } : { fw: 600 })}
                    >
                      {row.to[0]}
                    </Table.Td>
                  ))}
                </Table.Tr>
                <Table.Tr>
                  <Table.Td />
                  <Table.Td colSpan={rows[at].length + 1}>
                    <Stack gap="xs">
                      <ImageSize
                        file={change.from}
                        longSide={choices[at]?.longSide}
                        busy={busy}
                        onChange={(longSide) => void choose(at, { longSide })}
                      />
                      <Protect
                        file={change}
                        protect={choices[at]?.protect ?? change.protect}
                        corner={choices[at]?.corner}
                        busy={busy}
                        onChange={(choice) => void choose(at, choice)}
                      />
                      <KeepHidden
                        file={change.from}
                        keep={choices[at]?.keep ?? []}
                        busy={busy}
                        onChange={(keep) => void choose(at, { keep })}
                      />
                    </Stack>
                  </Table.Td>
                </Table.Tr>
              </Fragment>
            ))}
          </Table.Tbody>
        </Table>
        {error && <Text c="red">{error}</Text>}
        <Group justify="flex-end">
          <Button variant="default" disabled={busy} onClick={() => void cancel()}>
            Cancel
          </Button>
          <Button disabled={busy} onClick={() => void add()}>
            {images.length === 1 ? "Add image" : `Add ${images.length} images`}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
