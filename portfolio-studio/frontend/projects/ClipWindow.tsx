import {
  Box,
  Button,
  Checkbox,
  Group,
  Modal,
  Progress,
  SimpleGrid,
  Stack,
  Text,
  Tooltip,
} from "@mantine/core";
import { useEffect, useRef, useState } from "react";
import type { ClipHandle, ClipReady, ClipVersion, ImportedMedia } from "../../backend/api/api";
import {
  CLIP_LIMITS,
  clipFile,
  clipProblem,
  clipRows,
  defaultVersion,
  megabytes,
} from "../../shared/clips";
import { FactsTable } from "../app/FactsTable";
import { call, runShowingErrors } from "../app/portfolio";

interface ClipWindowProps {
  clips: ClipHandle[];
  onUse: (media: ImportedMedia) => void;
  /** Called once every clip has been used or cancelled. */
  onClose: () => void;
}

const VERSIONS: { version: ClipVersion; label: string; use: string }[] = [
  { version: "original", label: "Original", use: "Keep original" },
  { version: "smaller", label: "Smaller", use: "Use smaller" },
];
const POLL_MS = 300;

/** Shows each chosen video beside its smaller version, one after another, to pick one of them. */
export function ClipWindow({ clips, onUse, onClose }: ClipWindowProps) {
  const [at, setAt] = useState(0);
  const clip = clips[at];
  const next = () => (at + 1 < clips.length ? setAt(at + 1) : onClose());
  return (
    // Only the buttons close it, so a stray click or Escape does not throw away the conversion.
    <Modal
      opened
      onClose={() => {}}
      withCloseButton={false}
      closeOnEscape={false}
      closeOnClickOutside={false}
      size="xl"
      centered
      aria-label="Import video"
    >
      <ClipChoice
        key={clip.id}
        clip={clip}
        position={clips.length > 1 ? `${at + 1} of ${clips.length}` : ""}
        onUse={(media) => {
          onUse(media);
          next();
        }}
        onSkip={next}
      />
    </Modal>
  );
}

interface ClipChoiceProps {
  clip: ClipHandle;
  position: string;
  onUse: (media: ImportedMedia) => void;
  onSkip: () => void;
}

function ClipChoice({ clip, position, onUse, onSkip }: ClipChoiceProps) {
  const [ready, setReady] = useState<ClipReady | null>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [keepSound, setKeepSound] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let timer: number | undefined;
    let stopped = false;
    const poll = () =>
      runShowingErrors(
        async () => {
          const status = await call(window.portfolio["clips.status"](clip.id));
          if (stopped) return;
          if (status.state === "ready") return setReady(status);
          if (status.state === "failed") throw new Error(status.message);
          setProgress(status.progress);
          timer = window.setTimeout(() => void poll(), POLL_MS);
        },
        (message) => {
          if (stopped) return;
          setError(message);
          setFailed(true);
        },
      );
    void poll();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [clip.id]);

  async function act(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    await runShowingErrors(action, setError);
    setBusy(false);
  }

  const cancel = () =>
    act(async () => {
      await call(window.portfolio["clips.cancel"](clip.id));
      onSkip();
    });
  const use = (version: ClipVersion) =>
    act(async () => onUse(await call(window.portfolio["clips.use"](clip.id, version, keepSound))));

  const long = ready && ready.chosen.duration > CLIP_LIMITS.seconds;
  const main = ready && defaultVersion(ready, keepSound);
  return (
    <Stack>
      <Group justify="space-between" wrap="nowrap">
        <Text fw={600} truncate>
          {clip.name}
        </Text>
        <Text c="dimmed" style={{ whiteSpace: "nowrap" }}>
          {position}
        </Text>
      </Group>
      {failed ? null : ready ? (
        <Players clip={clip} ready={ready} keepSound={keepSound} />
      ) : (
        <Stack gap={4} justify="center" mih={511}>
          <Progress value={progress * 100} aria-label="Making the smaller version" />
          <Text size="sm" c="dimmed" ta="center">
            {Math.round(progress * 100)}%
          </Text>
        </Stack>
      )}
      {ready && (
        <FactsTable
          columns={VERSIONS.map(({ label }) => label)}
          rows={clipRows(
            ready,
            VERSIONS.map(({ version }) => version),
            keepSound,
          )}
        />
      )}
      {ready && (
        <Group justify="space-between">
          <Tooltip label="Nonfunctional: this clip has no sound." disabled={ready.chosen.hasSound}>
            <Box w="fit-content">
              <Checkbox
                label="Keep sound"
                checked={keepSound}
                disabled={!ready.chosen.hasSound || busy}
                onChange={(event) => setKeepSound(event.currentTarget.checked)}
              />
            </Box>
          </Tooltip>
          {long && (
            <Text size="sm" c="orange">
              {Math.round(ready.chosen.duration)} seconds, over {CLIP_LIMITS.seconds}
            </Text>
          )}
        </Group>
      )}
      {error && <Text c="red">{error}</Text>}
      <Group justify="flex-end">
        <Button variant="default" disabled={busy} onClick={() => void cancel()}>
          {failed ? "Close" : "Cancel"}
        </Button>
        {!failed &&
          VERSIONS.map(({ version, use: label }) => {
            const problem = ready
              ? clipProblem(ready, version, keepSound)
              : "Waiting: the smaller version is not finished.";
            return (
              <Tooltip key={version} label={problem} disabled={!problem}>
                <Box>
                  <Button
                    variant={main === version ? "filled" : "default"}
                    disabled={!!problem || busy}
                    onClick={() => void use(version)}
                  >
                    {label}
                  </Button>
                </Box>
              </Tooltip>
            );
          })}
      </Group>
    </Stack>
  );
}

interface PlayersProps {
  clip: ClipHandle;
  ready: ClipReady;
  keepSound: boolean;
}

const FRAME = {
  display: "block",
  width: "100%",
  aspectRatio: "16 / 9",
  objectFit: "contain",
  background: "black",
} as const;

/** Both versions side by side. The smaller one follows the original, to compare the same moment. */
function Players({ clip, ready, keepSound }: PlayersProps) {
  const smaller = useRef<HTMLVideoElement>(null);
  const url = (name: string) => `portfolio://clip/${clip.id}/${name}`;
  const follow = (act: (video: HTMLVideoElement) => void) => () => {
    if (smaller.current) act(smaller.current);
  };
  return (
    <SimpleGrid cols={2}>
      {VERSIONS.map(({ version, label }) => {
        const large = (clipFile(ready, version, keepSound)?.bytes ?? 0) > CLIP_LIMITS.largeBytes;
        const source = url(version + (keepSound && ready.chosen.hasSound ? "-sound" : ""));
        const player = { controls: true, muted: true, autoPlay: true, loop: true, style: FRAME };
        return (
          <Stack key={version} gap={4}>
            {version === "smaller" ? (
              <video key={source} ref={smaller} src={source} aria-label={label} {...player} />
            ) : ready.original ? (
              <video
                key={source}
                src={source}
                aria-label={label}
                {...player}
                onPlay={follow((video) => void video.play().catch(() => {}))}
                onPause={follow((video) => video.pause())}
                onSeeked={(event) => {
                  const { currentTime } = event.currentTarget;
                  follow((video) => (video.currentTime = currentTime))();
                }}
              />
            ) : (
              <img src={url("still")} alt={label} style={FRAME} />
            )}
            <Group gap="xs">
              <Text size="sm" fw={500}>
                {label}
              </Text>
              {large && (
                <Text size="sm" c="orange">
                  Over {megabytes(CLIP_LIMITS.largeBytes).replace(".0", "")}
                </Text>
              )}
            </Group>
          </Stack>
        );
      })}
    </SimpleGrid>
  );
}
