import { parentPort, workerData } from "node:worker_threads";
import { analyzeJob, levelJob, measureJob, renderJob, type Job } from "./render";
import { videoCheckJob, videoMarksJob, type VideoJob } from "./video-marks";

const job = workerData as Job | VideoJob;

function work(): Promise<unknown> {
  switch (job.kind) {
    case "appearance":
      return analyzeJob(job);
    case "measure":
      return measureJob(job);
    case "level":
      return levelJob(job);
    case "video-marks":
      return videoMarksJob(job);
    case "video-check":
      return videoCheckJob(job);
    default:
      return renderJob(job);
  }
}

work().then(
  (value) => parentPort!.postMessage({ ok: true, value }),
  (error: unknown) => parentPort!.postMessage({ ok: false, error: String(error) }),
);
