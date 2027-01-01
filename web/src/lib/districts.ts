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

const CROP_LABELS: Record<string, { en: string; mr: string; hi: string }> = {
  soybean: { en: "Soybean", mr: "सोयाबीन", hi: "सोयाबीन" },
  onion: { en: "Onion", mr: "कांदा", hi: "प्याज़" },
  apple: { en: "Apple", mr: "सफरचंद", hi: "सेब" },
  banana: { en: "Banana", mr: "केळी", hi: "केला" },
  ber: { en: "Ber", mr: "बोर", hi: "बेर" },
  brinjal: { en: "Brinjal", mr: "वांगी", hi: "बैंगन" },
  cardamom: { en: "Cardamom", mr: "वेलची", hi: "इलायची" },
  castor: { en: "Castor", mr: "एरंडी", hi: "अरंडी" },
  cauliflower: { en: "Cauliflower", mr: "फुलकोबी", hi: "फूलगोभी" },
  chickpea: { en: "Chickpea", mr: "हरभरा", hi: "चना" },
  chilli: { en: "Chilli", mr: "मिरची", hi: "मिर्च" },
  citrus: { en: "Citrus", mr: "लिंबूवर्गीय", hi: "नींबूवर्गीय" },
  cotton: { en: "Cotton", mr: "कापूस", hi: "कपास" },
  grape: { en: "Grape", mr: "द्राक्ष", hi: "अंगूर" },
  groundnut: { en: "Groundnut", mr: "भुईमूग", hi: "मूंगफली" },
  guava: { en: "Guava", mr: "पेरू", hi: "अमरूद" },
  jute: { en: "Jute", mr: "ताग", hi: "जूट" },
  maize: { en: "Maize", mr: "मका", hi: "मक्का" },
  mango: { en: "Mango", mr: "आंबा", hi: "आम" },
  okra: { en: "Okra (Bhindi)", mr: "भेंडी", hi: "भिंडी" },
  pea: { en: "Pea", mr: "वाटाणा", hi: "मटर" },
  pomegranate: { en: "Pomegranate", mr: "डाळिंब", hi: "अनार" },
  potato: { en: "Potato", mr: "बटाटा", hi: "आलू" },
  radish: { en: "Radish", mr: "मुळा", hi: "मूली" },
  rice: { en: "Rice (Paddy)", mr: "भात", hi: "धान" },
  sorghum: { en: "Sorghum (Jowar)", mr: "ज्वारी", hi: "ज्वार" },
  sugarcane: { en: "Sugarcane", mr: "ऊस", hi: "गन्ना" },
  sunflower: { en: "Sunflower", mr: "सूर्यफूल", hi: "सूरजमुखी" },
  tapioca: { en: "Tapioca", mr: "कसावा", hi: "कसावा" },
  tea: { en: "Tea", mr: "चहा", hi: "चाय" },
  tobacco: { en: "Tobacco", mr: "तंबाखू", hi: "तंबाकू" },
  tomato: { en: "Tomato", mr: "टोमॅटो", hi: "टमाटर" },
  tur: { en: "Tur (Pigeon Pea)", mr: "तूर", hi: "अरहर (तूर)" },
  turnip: { en: "Turnip", mr: "शलजम", hi: "शलजम" },
  vegetables: { en: "Vegetables", mr: "भाजीपाला", hi: "सब्जियाँ" },
  wheat: { en: "Wheat", mr: "गहू", hi: "गेहूँ" },
};

export function cropLabel(crop: string | null | undefined, lang: Lang): string {
  const c = (crop ?? "").trim().toLowerCase();
  if (!c) return "";
  const found = CROP_LABELS[c];
  if (found) return found[lang];
  return c.charAt(0).toUpperCase() + c.slice(1);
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

