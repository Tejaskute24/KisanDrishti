import type { Lang } from "./types";

export interface DistrictEntry {
  id: string;
  en: string;
  mr: string;
  hi: string;
}

export const DISTRICTS: DistrictEntry[] = [
  { id: "Nashik", en: "Nashik", mr: "नाशिक", hi: "नाशिक" },
  { id: "Ahmednagar", en: "Ahmednagar", mr: "अहमदनगर", hi: "अहमदनगर" },
  { id: "Dhule", en: "Dhule", mr: "धुळे", hi: "धुले" },
  { id: "Jalgaon", en: "Jalgaon", mr: "जळगाव", hi: "जलगांव" },
  { id: "Kolhapur", en: "Kolhapur", mr: "कोल्हापूर", hi: "कोल्हापुर" },
  { id: "Nandurbar", en: "Nandurbar", mr: "नंदुरबार", hi: "नंदुरबार" },
  { id: "Pune", en: "Pune", mr: "पुणे", hi: "पुणे" },
  { id: "Sangli", en: "Sangli", mr: "सांगली", hi: "सांगली" },
  { id: "Satara", en: "Satara", mr: "सातारा", hi: "सतारा" },
  { id: "Solapur", en: "Solapur", mr: "सोलापूर", hi: "सोलापुर" },
];

export function districtLabel(id: string | null | undefined, lang: Lang): string {
  if (!id) return lang === "mr" ? "नाशिक" : lang === "hi" ? "नाशिक" : "Nashik";
  const found = DISTRICTS.find((d) => d.id.toLowerCase() === id.toLowerCase());
  return found ? found[lang] : id;
}

export function cropLabel(crop: string | null | undefined, lang: Lang): string {
  const c = (crop ?? "").toLowerCase();
  if (c === "onion") return lang === "mr" ? "कांदा" : lang === "hi" ? "प्याज़" : "Onion";
  if (c === "soybean") return lang === "mr" ? "सोयाबीन" : lang === "hi" ? "सोयाबीन" : "Soybean";
  return crop ?? "";
}

export function pestLabel(pest: string | null | undefined, lang: Lang): string {
  const p = (pest ?? "").toLowerCase();
  if (p === "thrips") return lang === "mr" ? "फुलकिडे" : lang === "hi" ? "थ्रिप्स" : "Thrips";
  if (p === "caterpillar") return lang === "mr" ? "अळी" : lang === "hi" ? "इल्ली" : "Caterpillar";
  if (p === "other_or_not_sure" || p === "other / not sure") {
    return lang === "mr" ? "इतर / खात्री नाही" : lang === "hi" ? "अन्य / पक्का नहीं" : "Other / Not sure";
  }
  return pest ?? "";
}

export function langDisplayName(lang: Lang): string {
  return lang === "mr" ? "मराठी" : lang === "hi" ? "हिंदी" : "English";
}

export function langShortCode(lang: Lang): string {
  return lang === "mr" ? "मराठी" : lang === "hi" ? "हिंदी" : "EN";
}

