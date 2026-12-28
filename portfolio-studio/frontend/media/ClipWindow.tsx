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
import type { ClipHandle, ClipReady, ClipVersion, FileChoices } from "../../backend/api/api";
import { VISIBLE_MARKS } from "../../shared/protections";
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
import { KeepHidden } from "./KeepHidden";
import { Protect } from "./Protect";

interface ClipWindowProps {
  clips: ClipHandle[];
  /** Set for a video that is on the site already. */
  onSite?: boolean;
  /** Whether Keep sound starts ticked, because the site plays this video with its sound now. */
  hasKeptSound?: boolean;
  onUse: (clip: ClipHandle, version: ClipVersion, keepSound: boolean) => Promise<void>;
  /** Called once every clip has been used or cancelled. */
  onClose: () => void;
}

const VERSIONS: { version: ClipVersion; label: string; use: string }[] = [
  { version: "original", label: "Original", use: "Keep original" },
  { version: "smaller", label: "Smaller", use: "Use smaller" },
];
const POLL_MS = 300;

/** Shows each chosen video beside its smaller version, one after another, to pick one of them. */
export function ClipWindow({ clips, onSite, hasKeptSound, onUse, onClose }: ClipWindowProps) {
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
      attributes={{ content: { "aria-label": "Choose a version" } }}
    >
      <ClipChoice
        key={clip.id}
        clip={clip}
        position={clips.length > 1 ? `${at + 1} of ${clips.length}` : ""}
        onSite={onSite}
        hasKeptSound={hasKeptSound}
        onUse={onUse}
        onDone={next}
      />
    </Modal>
  );
}

interface ClipChoiceProps extends Pick<ClipWindowProps, "onSite" | "hasKeptSound" | "onUse"> {
  clip: ClipHandle;
  position: string;
  onDone: () => void;
}

function ClipChoice({
  clip,
  position,
  onSite,
  hasKeptSound = false,
  onUse,
  onDone,
}: ClipChoiceProps) {
  const [ready, setReady] = useState<ClipReady | null>(null);
  /** Null while there is something to show. */
  const [progress, setProgress] = useState<number | null>(0);
  const [error, setError] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [keepSound, setKeepSound] = useState(hasKeptSound);
  const [choices, setChoices] = useState<FileChoices>({});
  const [busy, setBusy] = useState(false);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    let timer: number | undefined;
    let stopped = false;
    const poll = () =>
      runShowingErrors(
        async () => {
          const status = await call(window.portfolio["clips.status"](clip.id));
          if (stopped) return;
          if (status.state === "ready") {
            setProgress(null);
            return setReady(status);
          }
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

  // Also stops a conversion that a change started.
  const cancel = () =>
    act(async () => {
      setClosing(true);
      await call(window.portfolio["clips.cancel"](clip.id));
      onDone();
    });
  const choose = (choice: FileChoices) =>
    act(async () => {
      const next = { ...choices, ...choice };
      // The box answers at once; the table follows when the files are written.
      setChoices(next);
      const timer = window.setInterval(() => {
        void window.portfolio["clips.status"](clip.id).then((result) => {
          if (result.ok && result.value.state === "working") setProgress(result.value.progress);
        });
      }, POLL_MS);
      try {
        setReady(await call(window.portfolio["clips.change"](clip.id, next)));
      } catch (error) {
        setChoices(choices);
        throw error;
      } finally {
        window.clearInterval(timer);
        setProgress(null);
      }
    });
  const use = (version: ClipVersion) =>
    act(async () => {
      await onUse(clip, version, keepSound);
      onDone();
    });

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
      {failed ? null : ready && progress === null ? (
        <Players clip={clip} ready={ready} keepSound={keepSound} />
      ) : (
        <Stack gap={4} justify="center" mih={ready ? 233 : 511}>
          <Progress value={(progress ?? 0) * 100} aria-label="Converting" />
          <Text size="sm" c="dimmed" ta="center">
            {Math.round((progress ?? 0) * 100)}%
          </Text>
        </Stack>
      )}
      {ready && (
        <FactsTable
          from={onSite ? "On the site" : "Chosen file"}
          columns={VERSIONS.map(({ label }) => label)}
          rows={clipRows(
            ready,
            VERSIONS.map(({ version }) => version),
            keepSound,
          )}
        />
      )}
      {ready && (
        <Stack gap="xs">
          <Protect
            file={{ protect: ready.protect, protections: ready.smaller.silent.protections }}
            protect={choices.protect ?? ready.protect}
            corner={ready.chosen.corner ?? choices.corner}
            already={ready.chosen.protections.filter((each) => VISIBLE_MARKS.includes(each))}
            busy={busy}
            onChange={(choice) => void choose(choice)}
          />
          <KeepHidden
            file={ready.chosen}
            keep={choices.keep ?? []}
            busy={busy}
            onChange={(keep) => void choose({ keep })}
          />
        </Stack>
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
        <Button
          variant="default"
          disabled={closing || (busy && progress === null)}
          onClick={() => void cancel()}
        >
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

/** One box for every shape of video, so nothing moves when it loads. */
export const FRAME = {
  display: "block",
  width: "100%",
  aspectRatio: "16 / 9",
  objectFit: "contain",
  background: "black",
} as const;

/** Both versions side by side. The smaller one follows the original, to compare the same moment. */
function Players({ clip, ready, keepSound }: PlayersProps) {
  const smaller = useRef<HTMLVideoElement>(null);
  const marked = !!ready.original && ready.protect.some((each) => VISIBLE_MARKS.includes(each));
  const url = (name: string) => `portfolio://clip/${clip.id}/${name}?${ready.pictures}`;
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
              {version === "original" && marked && (
                <Text size="sm" c="dimmed">
                  Converted again for the watermark
                </Text>
              )}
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
