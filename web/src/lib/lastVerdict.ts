import type { AskResponse, Lang } from "./types";

/** The last verdict for a question, kept on the device for when there is no network. */
export interface SavedVerdict {
  res: AskResponse;
  savedOn: string;
}

const key = (lang: Lang, crop: string, text: string) =>
  `kd_verdict:${lang}:${crop}:${text.trim().toLowerCase()}`;

export function saveVerdict(lang: Lang, crop: string, text: string, res: AskResponse): void {
  if (res.type !== "verdict") return;
  try {
    const saved: SavedVerdict = { res, savedOn: new Date().toISOString() };
    window.localStorage.setItem(key(lang, crop, text), JSON.stringify(saved));
  } catch {
    // Storage full or blocked: the answer is still on screen.
  }
}

export function loadVerdict(lang: Lang, crop: string, text: string): SavedVerdict | null {
  try {
    const raw = window.localStorage.getItem(key(lang, crop, text));
    return raw ? (JSON.parse(raw) as SavedVerdict) : null;
  } catch {
    return null;
  }
}
