import Store from "electron-store";
import { z } from "zod";
import { PROTECTIONS } from "../shared/protections";
import type { AppSettings, ImageSettings } from "./api/api";

const DEFAULT_IMAGE_SETTINGS: ImageSettings = {
  rights: {
    author: "Brandon J. Chen",
    copyright: "Copyright (c) Brandon J. Chen",
    usageTerms:
      "AI/ML training, generative AI training, model fine-tuning, dataset creation, and automated style imitation are not authorized. Contact Brandon J. Chen for permission.",
  },
  watermark: { text: "Brandon J. Chen" },
  protect: { images: [...PROTECTIONS], videos: ["corner", "copyright", "ai"] },
};

// Each part falls back to its default on its own, so a bad watermark setting keeps the folder.
const Settings = z.object({
  folder: z.string().nullable().catch(null),
  rights: z
    .object({ author: z.string(), copyright: z.string(), usageTerms: z.string() })
    .catch(DEFAULT_IMAGE_SETTINGS.rights),
  watermark: z.object({ text: z.string() }).catch(DEFAULT_IMAGE_SETTINGS.watermark),
  protect: z
    .object({
      images: z.array(z.enum(PROTECTIONS)).catch(DEFAULT_IMAGE_SETTINGS.protect.images),
      videos: z.array(z.enum(PROTECTIONS)).catch(DEFAULT_IMAGE_SETTINGS.protect.videos),
    })
    .catch(DEFAULT_IMAGE_SETTINGS.protect),
}) satisfies z.ZodType<AppSettings>;

let store: Store | undefined;
const settingsStore = () => (store ??= new Store({ name: "settings", clearInvalidConfig: true }));

// Before the four switches, the corner mark had the only one, stored beside the text.
const CornerOff = z.object({
  protect: z.undefined().optional(),
  watermark: z.object({ corner: z.literal(false) }),
});

export function parseSettings(stored: unknown): AppSettings {
  const settings = Settings.parse(stored);
  if (!CornerOff.safeParse(stored).success) return settings;
  const images = PROTECTIONS.filter((each) => each !== "corner");
  return { ...settings, protect: { ...settings.protect, images } };
}

export function readSettings(): AppSettings {
  return parseSettings(settingsStore().store);
}

export function writeSettings(settings: AppSettings): void {
  settingsStore().store = { ...settings };
}
