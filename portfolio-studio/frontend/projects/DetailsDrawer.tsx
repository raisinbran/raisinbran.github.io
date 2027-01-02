import { Drawer } from "@mantine/core";
import { useState } from "react";
import type { Catalogs, PortfolioView } from "../../backend/api/api";
import { describeSource, photoSrc } from "../../shared/library";
import { useEditor } from "../app/editor";
import { siteImage } from "../app/portfolio";
import { RichText } from "../app/RichText";
import { LibraryPicker } from "../media/LibraryPicker";
import { PhotoFields } from "../photography/PhotoFields";
import { fromLibrary } from "./contents";
import { MediaEditor } from "./MediaEditor";
import { ProjectDetails } from "./ProjectDetails";
import { replaceSource, type Item, type Place, type Project } from "./media";

type Photo = Catalogs["photography"]["photos"][number];

/** What a new text holds until something is typed. */
export const NEW_TEXT = "<p>New text</p>";

interface DetailsDrawerProps {
  /** The open project's own fields, or those of the one selected item. */
  shown: "details" | "edit" | null;
  /** Unset while Photography is open. */
  project?: Project;
  item?: Item;
  photo?: Photo;
  photoTags: string[];
  onClose: () => void;
  onPlace: (place: Place) => void;
  onEditProject: (change: (project: Project) => Project) => void;
  onEditItem: (change: (item: Item) => Item) => void;
  onRemoveProject: () => void;
  onEditImage: (photoKey: string) => void;
  onPhotoSaved: (view: PortfolioView, deleted: boolean, warning?: string) => void;
}

/** Slides over the contents, so that the bookmarks and tiles keep their places behind it. */
export function DetailsDrawer(props: DetailsDrawerProps) {
  const { shown, project, item, photo, photoTags, onClose } = props;
  const [replacing, setReplacing] = useState(false);
  // An undo can close the drawer under the picker, which must not open again for the next item.
  if (replacing && shown !== "edit") setReplacing(false);
  const title =
    shown === "details"
      ? "Project details"
      : photo
        ? "Photo"
        : item && { text: "Text", image: "Photo", video: "Video" }[item.kind];
  return (
    <Drawer
      opened={shown === "details" ? !!project : shown === "edit" && !!(item ?? photo)}
      onClose={onClose}
      // The gallery over the drawer closes alone; the drawer's own handling would close both.
      closeOnEscape={false}
      onKeyDown={(event) => {
        const inside = event.currentTarget.contains(event.target as Node);
        if (event.key === "Escape" && inside) onClose();
      }}
      position="right"
      size={700}
      title={title}
    >
      {shown === "details" && project && (
        <ProjectDetails
          key={project.id}
          project={project}
          onPlace={props.onPlace}
          onEdit={props.onEditProject}
          onRemove={props.onRemoveProject}
        />
      )}
      {shown === "edit" && item?.kind === "text" && (
        <RichText
          label="Text"
          value={item.html}
          selected={item.html === NEW_TEXT}
          // An empty first text is no item at all, so it keeps a paragraph while it is edited.
          onChange={(html) =>
            props.onEditItem((current) => ({ ...current, html: html || "<p></p>" }) as Item)
          }
        />
      )}
      {shown === "edit" && item && item.kind !== "text" && project && (
        <>
          <MediaEditor
            media={item}
            onReplace={() => setReplacing(true)}
            onChange={(values) =>
              props.onEditItem((current) =>
                current.kind === "text" ? current : { ...current, ...values },
              )
            }
          />
          <LibraryPicker
            title="Replace with"
            opened={replacing}
            single
            onClose={() => setReplacing(false)}
            onPick={([src]) =>
              props.onEditItem((current) =>
                current.kind === "text"
                  ? current
                  : replaceSource(
                      current,
                      fromLibrary(useEditor.getState().catalogs, src),
                      describeSource(useEditor.getState().catalogs, src),
                    ),
              )
            }
          />
        </>
      )}
      {shown === "edit" && photo && (
        <PhotoFields
          key={photo.file}
          photo={photo}
          photoTags={photoTags}
          imageUrl={siteImage(photoSrc(photo))}
          onEditImage={() => props.onEditImage(photo.file)}
          onRename={(_, view, warning) => props.onPhotoSaved(view, false, warning)}
          onDelete={(view, warning) => props.onPhotoSaved(view, true, warning)}
        />
      )}
    </Drawer>
  );
}
