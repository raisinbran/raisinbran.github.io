import path from "node:path";
import { Worker } from "node:worker_threads";
// On glibc Linux, sharp must load in the main thread before any worker loads it.
import "sharp";
import type { AppearanceMap, Job, Leveled, Measured, Rendered } from "./render";
import type { VideoCheckJob, VideoJob, VideoMarks, VideoMarksJob } from "./video-marks";

const WORKER = path.join(__dirname, "render-worker.cjs");

let running: { stop: () => void } | null = null;

type JobResult<J extends Job> = J extends { kind: "appearance" }
  ? AppearanceMap
  : J extends { kind: "measure" }
    ? Measured
    : J extends { kind: "level" }
      ? Leveled
      : Rendered;

/** Does `job` in a new worker thread, so decoding never blocks the main process. */
function start<T>(job: Job | VideoJob): { answer: Promise<T | null>; stop: () => void } {
  const worker = new Worker(WORKER, { workerData: job });
  let stop = () => {};
  const answer = new Promise<T | null>((resolve, reject) => {
    stop = () => resolve(null);
    worker.once("message", (message: { ok: true; value: T } | { ok: false; error: string }) => {
      if (message.ok) resolve(message.value);
      else reject(new Error(message.error));
    });
    worker.once("error", reject);
    worker.once("exit", () => reject(new Error("The image worker stopped without an answer")));
  }).finally(() => void worker.terminate());
  return { answer, stop };
}

/**
 * Runs an image job. Only one runs at a time. A later job or `cancelJob` terminates this one, which
 * then resolves to null.
 */
export function runJob<J extends Job>(job: J): Promise<JobResult<J> | null> {
  cancelJob();
  const entry = start<JobResult<J>>(job);
  running = entry;
  return entry.answer.finally(() => {
    if (running === entry) running = null;
  });
}

export function cancelJob(): void {
  running?.stop();
  running = null;
}

/** Runs a job for a video beside the image jobs, which must not end it. */
export function runVideoJob(job: VideoMarksJob, signal: AbortSignal): Promise<VideoMarks>;
export function runVideoJob(job: VideoCheckJob, signal: AbortSignal): Promise<boolean>;
export async function runVideoJob(job: VideoJob, signal: AbortSignal) {
  signal.throwIfAborted();
  const { answer, stop } = start<VideoMarks | boolean>(job);
  signal.addEventListener("abort", stop);
  const value = await answer.finally(() => signal.removeEventListener("abort", stop));
  signal.throwIfAborted();
  return value!;
}
