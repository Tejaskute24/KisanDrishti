export interface Bulletin {
  kind: string;
  source: string;
  district: string;
  crop: string | null;
  pest: string | null;
  body: Record<string, string> | null;
  url: string;
  issued_on: string;
  valid_to: string | null;
  is_sample: boolean;
}

export type Alert = Omit<Bulletin, "body"> & { body: string; after_spray: string | null };

const RAIN_WINDOW_DAYS = 3;

function shiftDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Bulletins the farmer should see: only his crops (or bulletins for no crop in
 * particular), with a rain warning marked when a logged spray is within three
 * days before it.
 */
export function selectAlerts(
  bulletins: Bulletin[],
  crops: string[],
  sprayDates: string[],
  lang: string
): Alert[] {
  const mine = new Set(crops.map((c) => c.toLowerCase()));
  return bulletins
    .filter((b) => !b.crop || [...mine].some((c) => b.crop!.toLowerCase().startsWith(c)))
    .map((b) => {
      let after: string | null = null;
      if (b.kind === "rain" && b.valid_to) {
        const from = shiftDays(b.issued_on, -RAIN_WINDOW_DAYS);
        const hits = sprayDates.filter((d) => d >= from && d <= b.valid_to!).sort();
        after = hits.at(-1) ?? null;
      }
      return { ...b, body: b.body?.[lang] ?? b.body?.en ?? "", after_spray: after };
    });
}
