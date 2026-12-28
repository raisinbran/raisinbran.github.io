import {
  Button,
  Checkbox,
  Group,
  Loader,
  Modal,
  Select,
  Stack,
  TagsInput,
  Text,
  Textarea,
  TextInput,
} from "@mantine/core";
import { useEffect, useState } from "react";
import type { Draft, ImageChange, Page, PortfolioView } from "../../backend/api/api";
import { imageRows } from "../../shared/image-facts";
import { FactsTable } from "../app/FactsTable";
import { ImageSize } from "../media/ImageSize";
import { KeepHidden } from "../media/KeepHidden";
import { Protect } from "../media/Protect";
import { isPhotoOutputFormat, photoBaseNameProblem } from "../../shared/photo-format";
import type { PhotoOutputFormat } from "../../shared/photo-format";
import { catalogNameWithSuffix, FORMAT_CHOICES } from "./naming";

interface BatchAddProps {
  opened: boolean;
  drafts: Draft[];
  view: PortfolioView;
  onClose: () => void;
  /** Saves a draft whose protections or hidden data changed. */
  onRecipe: (draft: Draft) => void;
  /** Called after each photo is added, with the draft's source id and the saved site. */
  onProgress: (sourceId: string, view: PortfolioView) => void;
  /** Called once, after the last photo is added. */
  onDone: (view: PortfolioView, pages: Page[]) => void;
}

/** Adds every draft with its saved edits: shared pages, tags and format, a name and description each. */
export function BatchAdd({
  opened,
  drafts,
  view,
  onClose,
  onRecipe,
  onProgress,
  onDone,
}: BatchAddProps) {
  const [pages, setPages] = useState<Page[]>(["photography"]);
  const [tags, setTags] = useState<string[]>([]);
  const [format, setFormat] = useState<PhotoOutputFormat>("webp");
  const [names, setNames] = useState<Record<string, string>>({});
  const [alts, setAlts] = useState<Record<string, string>>({});
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nameOf = (draft: Draft) =>
    names[draft.source.id] ?? catalogNameWithSuffix(draft.source.name, "_crop");
  // By source id. The key says for which edit and format, so a change to either measures again.
  const [changes, setChanges] = useState<Record<string, { key: string; change: ImageChange }>>({});
  const keyOf = ({ source, recipe }: Draft) => JSON.stringify([source.id, recipe, format]);
  const unmeasured = drafts.find((draft) => changes[draft.source.id]?.key !== keyOf(draft));
  const next = opened && !adding && !error && unmeasured ? keyOf(unmeasured) : null;

  // One after another, because a new image job ends the one before.
  useEffect(() => {
    if (!next) return;
    let stopped = false;
    const [id, recipe, output] = JSON.parse(next) as [string, Draft["recipe"], PhotoOutputFormat];
    void window.portfolio["photos.change"](id, recipe, output).then((result) => {
      if (stopped) return;
      if (result.ok) setChanges((all) => ({ ...all, [id]: { key: next, change: result.value } }));
      else if (result.error.code !== "cancelled") setError(result.error.message);
    });
    return () => {
      stopped = true;
    };
  }, [next]);

  const ready =
    !unmeasured &&
    pages.length > 0 &&
    (!pages.includes("photography") || tags.length > 0) &&
    drafts.every(
      (draft) => !photoBaseNameProblem(nameOf(draft).trim()) && !!alts[draft.source.id]?.trim(),
    );

  function close() {
    setError(null);
    onClose();
  }

  async function addAll() {
    setAdding(true);
    setError(null);
    let revision = view.revision;
    let last: PortfolioView | null = null;
    try {
      for (const draft of drafts) {
        const id = draft.source.id;
        const rendered = await window.portfolio["photos.render"](id, draft.recipe, format);
        if (!rendered.ok) return setError(`${draft.source.name}: ${rendered.error.message}`);
        const added = await window.portfolio["photos.add"]({
          kind: "new",
          revision,
          sourceId: id,
          name: nameOf(draft),
          format,
          alt: alts[id],
          tags: pages.includes("photography") ? tags : [],
          pages,
        });
        // The ones before it stay added; this one and the rest remain drafts to fix and retry.
        if (!added.ok) return setError(`${draft.source.name}: ${added.error.message}`);
        revision = added.value.view.revision;
        onProgress(id, added.value.view);
        last = added.value.view;
      }
      if (last) onDone(last, pages);
      onClose();
    } finally {
      setAdding(false);
    }
  }

  return (
    <Modal
      opened={opened}
      onClose={() => !adding && close()}
      closeOnEscape={!adding}
      title="Add all drafts"
      size="lg"
    >
      <Stack>
        <Checkbox.Group label="Pages" value={pages} onChange={(value) => setPages(value as Page[])}>
          <Group mt={4}>
            <Checkbox value="photography" label="Photography" />
            <Checkbox value="engineering" label="Engineering" />
            <Checkbox value="archive" label="Design" />
          </Group>
        </Checkbox.Group>
        {pages.includes("photography") && (
          <TagsInput
            label="Tags"
            description="Every photo gets these; a new tag also becomes a filter on the site"
            data={view.catalogs.photography.photoTags}
            value={tags}
            onChange={setTags}
          />
        )}
        <Select
          label="Output filetype"
          w={190}
          data={FORMAT_CHOICES}
          value={format}
          allowDeselect={false}
          onChange={(choice) => {
            if (!isPhotoOutputFormat(choice)) return;
            setError(null);
            setFormat(choice);
          }}
        />
        {drafts.map((draft) => (
          <Stack key={draft.source.id} gap={4}>
            <Text size="sm" fw={600}>
              {draft.source.name}
            </Text>
            {changes[draft.source.id] ? (
              <>
                <FactsTable
                  from="Original"
                  columns={["Website image"]}
                  rows={imageRows(changes[draft.source.id].change)}
                />
                <ImageSize
                  file={changes[draft.source.id].change.from}
                  longSide={draft.recipe.longSide}
                  busy={adding}
                  onChange={(longSide) =>
                    onRecipe({ ...draft, recipe: { ...draft.recipe, longSide } })
                  }
                />
                <Protect
                  file={changes[draft.source.id].change}
                  protect={draft.recipe.protect ?? changes[draft.source.id].change.protect}
                  corner={draft.recipe.corner}
                  busy={adding}
                  onChange={(choice) =>
                    onRecipe({ ...draft, recipe: { ...draft.recipe, ...choice } })
                  }
                />
                <KeepHidden
                  file={changes[draft.source.id].change.from}
                  keep={draft.recipe.keep ?? []}
                  busy={adding}
                  onChange={(keep) => onRecipe({ ...draft, recipe: { ...draft.recipe, keep } })}
                />
              </>
            ) : (
              <Loader size="sm" aria-label="Converting" />
            )}
            <TextInput
              label="Name"
              value={nameOf(draft)}
              error={photoBaseNameProblem(nameOf(draft).trim())}
              onChange={(event) =>
                setNames({ ...names, [draft.source.id]: event.currentTarget.value })
              }
            />
            <Textarea
              label="Description"
              description="Also the alt text that screen readers read aloud"
              autosize
              minRows={1}
              value={alts[draft.source.id] ?? ""}
              onChange={(event) =>
                setAlts({ ...alts, [draft.source.id]: event.currentTarget.value })
              }
            />
          </Stack>
        ))}
        {error && <Text c="red">{error}</Text>}
        <Group justify="flex-end">
          <Button variant="default" disabled={adding} onClick={close}>
            Cancel
          </Button>
          <Button disabled={!ready} loading={adding} onClick={() => void addAll()}>
            Add {drafts.length} photos
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
