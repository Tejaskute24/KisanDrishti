import { describe, expect, it } from "vitest";
import { selectAlerts, type Bulletin } from "./alerts.js";

const rain: Bulletin = {
  kind: "rain",
  source: "IMD",
  district: "Pune",
  crop: null,
  pest: null,
  body: { en: "Heavy rain.", mr: "जोरदार पाऊस." },
  url: "https://example.invalid",
  issued_on: "2026-07-10",
  valid_to: "2026-07-12",
  is_sample: true,
};

describe("selectAlerts", () => {
  it("marks a rain warning after a recent spray", () => {
    const [a] = selectAlerts([rain], ["soybean"], ["2026-07-09"], "mr");
    expect(a.after_spray).toBe("2026-07-09");
    expect(a.body).toBe("जोरदार पाऊस.");
  });

  it("leaves an old spray unmarked and falls back to English", () => {
    const [a] = selectAlerts([rain], ["soybean"], ["2026-07-01"], "hi");
    expect(a.after_spray).toBeNull();
    expect(a.body).toBe("Heavy rain.");
  });

  it("hides bulletins for a crop the farmer does not grow", () => {
    const pest = { ...rain, kind: "pest", crop: "Onion (Rangda)" };
    expect(selectAlerts([pest], ["soybean"], [], "en")).toHaveLength(0);
    expect(selectAlerts([pest], ["onion"], [], "en")).toHaveLength(1);
  });
});
