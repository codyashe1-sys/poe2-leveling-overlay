import { desktopCapturer } from "electron";
import { createWorker, type Worker } from "tesseract.js";

/** Fractions of the game window: right-hand quest panel by default (user can tune in settings.json). */
export type Region = { x: number; y: number; w: number; h: number };
export const DEFAULT_REGION: Region = { x: 0.76, y: 0.12, w: 0.24, h: 0.5 };

let worker: Worker | null = null;
async function getWorker(): Promise<Worker> { return (worker ??= await createWorker("eng")); }

/** Captures only the quest-log region of the PoE 2 window; null if the game window is not found. */
export async function captureQuestRegion(region: Region = DEFAULT_REGION): Promise<Buffer | null> {
  // Cheap pass (no thumbnails) to find the game; only then pay for a full-size capture.
  const names = await desktopCapturer.getSources({ types: ["window"], thumbnailSize: { width: 0, height: 0 } });
  const id = names.find(s => /path of exile 2/i.test(s.name))?.id;
  if (!id) return null;
  const sources = await desktopCapturer.getSources({ types: ["window"], thumbnailSize: { width: 3840, height: 2160 } });
  const game = sources.find(s => s.id === id);
  if (!game || game.thumbnail.isEmpty()) return null;
  const { width, height } = game.thumbnail.getSize();
  const img = game.thumbnail.crop({
    x: Math.round(width * region.x), y: Math.round(height * region.y),
    width: Math.round(width * region.w), height: Math.round(height * region.h),
  });
  return img.toPNG();
}

export async function recognise(img: Buffer): Promise<string> {
  const { data } = await (await getWorker()).recognize(img);
  return data.text ?? "";
}

export async function stopOcr(): Promise<void> { await worker?.terminate(); worker = null; }
