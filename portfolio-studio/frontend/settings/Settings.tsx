import {
  Button,
  Group,
  SegmentedControl,
  Stack,
  Switch,
  Table,
  Text,
  Textarea,
  TextInput,
  Title,
  useMantineColorScheme,
} from "@mantine/core";
import { useEffect, useState } from "react";
import type { AppInfo, ImageSettings, PortfolioView, Protection } from "../../backend/api/api";
import { PROTECTION_HINTS, PROTECTION_LABELS, PROTECTIONS } from "../../shared/protections";
import { confirmDiscard } from "../app/editor";
import { Hint } from "../app/Choices";
import { call, runShowingErrors } from "../app/portfolio";

interface SettingsProps {
  view: PortfolioView | null;
  onFolderChosen: (view: PortfolioView) => void;
}

export function Settings({ view, onFolderChosen }: SettingsProps) {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [images, setImages] = useState<ImageSettings | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    void runShowingErrors(
      async () => setInfo(await call(window.portfolio["app.info"]())),
      setError,
    );
    void runShowingErrors(
      async () => setImages(await call(window.portfolio["settings.get"]())),
      setError,
    );
  }, []);

  const rights = (values: Partial<ImageSettings["rights"]>) => {
    setSaved(false);
    setImages((current) => current && { ...current, rights: { ...current.rights, ...values } });
  };
  const watermark = (text: string) => {
    setSaved(false);
    setImages((current) => current && { ...current, watermark: { text } });
  };
  const protect = (files: "images" | "videos", each: Protection, on: boolean) => {
    setSaved(false);
    setImages((current) => {
      if (!current) return current;
      const chosen = PROTECTIONS.filter((other) =>
        other === each ? on : current.protect[files].includes(other),
      );
      return { ...current, protect: { ...current.protect, [files]: chosen } };
    });
  };

  async function saveImageSettings() {
    await runShowingErrors(async () => {
      const { rights, watermark, protect } = await call(window.portfolio["settings.set"](images!));
      setImages({ rights, watermark, protect });
      setSaved(true);
    }, setError);
  }

  async function chooseFolder() {
    if (!confirmDiscard()) return;
    await runShowingErrors(async () => {
      const chosen = await call(window.portfolio["portfolio.choose"]());
      if (chosen) onFolderChosen(chosen);
    }, setError);
  }

  return (
    <Stack maw={640}>
      <Title order={2}>Settings</Title>
      <Stack gap={4}>
        <Text size="sm" fw={600}>
          Appearance
        </Text>
        <SegmentedControl
          aria-label="Appearance"
          data={[
            { label: "Light", value: "light" },
            { label: "Dark", value: "dark" },
            { label: "System", value: "auto" },
          ]}
          value={colorScheme}
          onChange={(choice) => {
            if (choice === "light" || choice === "dark" || choice === "auto") {
              setColorScheme(choice);
            }
          }}
        />
        <Text size="xs" c="dimmed">
          Applies to the entire app and is remembered on this computer.
        </Text>
      </Stack>
      <Group justify="space-between">
        <Text>{view ? view.folder : "Choose the website folder to start."}</Text>
        <Button onClick={chooseFolder}>Choose folder</Button>
      </Group>
      {error && <Text c="red">{error}</Text>}
      {images && (
        <>
          <Title order={3}>Protections</Title>
          <Text size="sm" c="dimmed">
            Every image the app adds or replaces starts with these, including Edit Image of older
            photos.
          </Text>
          <TextInput
            label="Author"
            value={images.rights.author}
            onChange={(event) => rights({ author: event.currentTarget.value })}
          />
          <TextInput
            label="Copyright"
            value={images.rights.copyright}
            onChange={(event) => rights({ copyright: event.currentTarget.value })}
          />
          <Textarea
            label="Usage terms"
            description="Written with the AI notice, which says that AI training is not allowed"
            autosize
            value={images.rights.usageTerms}
            onChange={(event) => rights({ usageTerms: event.currentTarget.value })}
          />
          <TextInput
            label="Watermark text"
            value={images.watermark.text}
            onChange={(event) => watermark(event.currentTarget.value)}
          />
          <Table w="fit-content" withRowBorders={false} aria-label="Protections on new files">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Protections on new files (rec: on)</Table.Th>
                <Table.Th>Images</Table.Th>
                <Table.Th>Videos</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {PROTECTIONS.map((each) => (
                <Table.Tr key={each}>
                  <Table.Td>
                    <Group gap={4} wrap="nowrap">
                      {PROTECTION_LABELS[each]}
                      <Hint
                        kind="info"
                        about={PROTECTION_LABELS[each]}
                        text={PROTECTION_HINTS[each]}
                      />
                    </Group>
                  </Table.Td>
                  {(["images", "videos"] as const).map((files) => (
                    <Table.Td key={files}>
                      <Switch
                        aria-label={`${PROTECTION_LABELS[each]} on ${files}`}
                        checked={images.protect[files].includes(each)}
                        onChange={(event) => protect(files, each, event.currentTarget.checked)}
                      />
                    </Table.Td>
                  ))}
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
          <Group>
            <Button onClick={saveImageSettings}>Save settings</Button>
            {saved && <Text c="dimmed">Saved</Text>}
          </Group>
        </>
      )}
      {info && (
        <Table>
          <Table.Tbody>
            <Table.Tr>
              <Table.Td>Portfolio Studio</Table.Td>
              <Table.Td>{info.app}</Table.Td>
            </Table.Tr>
            <Table.Tr>
              <Table.Td>Electron</Table.Td>
              <Table.Td>{info.electron}</Table.Td>
            </Table.Tr>
            <Table.Tr>
              <Table.Td>Sharp</Table.Td>
              <Table.Td>{info.sharp}</Table.Td>
            </Table.Tr>
            <Table.Tr>
              <Table.Td>libvips</Table.Td>
              <Table.Td>{info.libvips}</Table.Td>
            </Table.Tr>
            <Table.Tr>
              <Table.Td>FFmpeg (GNU GPL)</Table.Td>
              <Table.Td>{info.ffmpeg ?? "Missing"}</Table.Td>
            </Table.Tr>
          </Table.Tbody>
        </Table>
      )}
    </Stack>
  );
}
