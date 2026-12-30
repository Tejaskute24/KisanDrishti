import type {
  FieldItem,
  HelpContact,
  LotItem,
  Membership,
  NoticeItem,
  OrgLotDetail,
  OrgLotItem,
  OrgMe,
  OrgMember,
  OrgSummary,
  SprayLogEntry,
  Verdict,
} from "./types";

// Clearly-labelled isolated fictional sample fixtures.
// Used ONLY for:
//  (1) Landing page interactive example (Sample A, B, E)
//  (2) Explicit "Preview the dashboard" opt-in view
//  (3) Opt-in development/QA preview mode (?preview=sample)
// Never substituted silently when a live API request fails.

export const SAMPLE_TODAY = "2026-12-29";

export const SAMPLE_VERDICTS: Record<"A" | "B" | "C" | "D" | "E", Verdict> = {
  A: {
    id: "sample-verdict-a",
    status: "registered",
    reason: null,
    crop: "onion",
    pest: "Thrips",
    ingredient: "Sample A",
    formulation: "EC",
    dose: { text: "Demo only" },
    wait_days: 21,
    ban: null,
    source: { list: "CIB&RC · Sample citation", as_on: "2026-12-24", page: 3, row: 8 },
    is_sample: true,
  },
  B: {
    id: "sample-verdict-b",
    status: "banned",
    reason: null,
    crop: "onion",
    pest: "Thrips",
    ingredient: "Sample B",
    formulation: null,
    dose: null,
    wait_days: null,
    ban: {
      ref: "DEMO-02",
      effective_on: "2024-01-01",
      note: "This product appears on the ban list.",
    },
    source: { list: "CIB&RC · Sample citation", as_on: "2026-10-31", page: 1, row: 2 },
    is_sample: true,
  },
  C: {
    id: "sample-verdict-c",
    status: "restricted",
    reason: null,
    crop: "onion",
    pest: "Thrips",
    ingredient: "Sample C",
    formulation: null,
    dose: null,
    wait_days: null,
    ban: {
      ref: "DEMO-03",
      effective_on: "2024-01-01",
      note: "Use is restricted under the notification.",
    },
    source: { list: "CIB&RC · Sample citation", as_on: "2026-10-31", page: 4, row: 1 },
    is_sample: true,
  },
  D: {
    id: "sample-verdict-d",
    status: "not_approved",
    reason: "no_row",
    crop: "onion",
    pest: "Thrips",
    ingredient: "Sample D",
    formulation: null,
    dose: null,
    wait_days: null,
    ban: null,
    source: { list: "CIB&RC · Sample citation", as_on: "2026-09-30", page: null, row: null },
    is_sample: true,
  },
  E: {
    id: "sample-verdict-e",
    status: "unknown",
    reason: "not_in_registry",
    crop: "onion",
    pest: "Thrips",
    ingredient: "Sample E",
    formulation: null,
    dose: null,
    wait_days: null,
    ban: null,
    source: null,
    is_sample: true,
  },
};

export const SAMPLE_FIELDS: FieldItem[] = [
  {
    id: "sample-field-north",
    name: "North field",
    area_acres: 2,
    season: {
      id: "sample-season-onion",
      crop: "onion",
      started_on: "2026-11-01",
    },
    spray_count: 2,
    harvest: {
      status: "dated",
      ready_after: "2027-01-14",
      reason: null,
      windows: [
        {
          spray_id: "sample-spray-1",
          ingredient: "Sample A",
          formulation: "EC",
          sprayed_on: "2026-12-24",
          wait_days: 21,
          ends_on: "2027-01-14",
        },
        {
          spray_id: "sample-spray-2",
          ingredient: "Sample F",
          formulation: "WP",
          sprayed_on: "2026-12-20",
          wait_days: 14,
          ends_on: "2027-01-03",
        },
      ],
    },
  },
  {
    id: "sample-field-south",
    name: "South field",
    area_acres: 1,
    season: {
      id: "sample-season-soybean",
      crop: "soybean",
      started_on: "2026-11-10",
    },
    spray_count: 0,
    harvest: {
      status: "no_sprays",
      ready_after: null,
      reason: null,
      windows: [],
    },
  },
];

export const SAMPLE_SPRAY_LOG: SprayLogEntry[] = [
  {
    id: "sample-spray-1",
    sprayed_on: "2026-12-24",
    corrected_at: null,
    verdict_id: "sample-verdict-a",
    ingredient: "Sample A",
    formulation: "EC",
    pest: "Thrips",
    status: "registered",
    wait_days: 21,
  },
  {
    id: "sample-spray-2",
    sprayed_on: "2026-12-20",
    corrected_at: null,
    verdict_id: "sample-verdict-f",
    ingredient: "Sample F",
    formulation: "WP",
    pest: "Thrips",
    status: "registered",
    wait_days: 14,
  },
];

export const SAMPLE_NOTICES: NoticeItem[] = [
  {
    kind: "label_changed",
    spray_id: "sample-spray-1",
    created_at: "2026-12-29T06:00:00Z",
    field_id: "sample-field-north",
    field_name: "North field",
    product: "sample A",
    sprayed_on: "2026-12-24",
  },
];

export const SAMPLE_KVK_CONTACTS: Record<string, HelpContact[]> = {
  Nashik: [
    {
      name: "KVK Nashik YCMOU (Nashik-I)",
      phone: "0253-2230698",
      source_url: "https://mpkv.ac.in/Extension/ExtensionKVK",
    },
    {
      name: "KVK Malegaon (Nashik-II)",
      phone: "0253-2577666",
      source_url: "https://mpkv.ac.in/Extension/ExtensionKVK",
    },
  ],
  Pune: [
    {
      name: "KVK Baramati (Pune-I)",
      phone: "02112-255327",
      source_url: "https://mpkv.ac.in/Extension/ExtensionKVK",
    },
  ],
  Dhule: [
    {
      name: "KVK Dhule",
      phone: "02562-230362",
      source_url: "https://mpkv.ac.in/Extension/ExtensionKVK",
    },
  ],
  Sangli: [
    {
      name: "KVK Prakash Nagar",
      phone: "0233-2256725",
      source_url: "https://mpkv.ac.in/Extension/ExtensionKVK",
    },
  ],
};

export const SAMPLE_MEMBERSHIPS: Membership[] = [
  { org_id: "sample-org-valley", name: "Valley FPO", kind: "fpo" },
];

export const SAMPLE_LOTS: LotItem[] = [
  {
    id: "sample-lot-on-204",
    code: "ON–204",
    season_id: "sample-season-onion",
    field_name: "North field",
    quantity_kg: 480,
    created_at: "2026-12-29T05:00:00Z",
    declaration: {
      crop: "onion",
      field_name: "North field",
      code: "ON–204",
      season_started_on: "2026-11-01",
      generated_at: "2026-12-29T05:00:00Z",
      coverage_note: "Covers only sprays recorded in this app.",
      entries: [
        {
          id: "sample-spray-1",
          sprayed_on: "2026-12-24",
          ingredient: "Sample A",
          formulation: "EC",
          status: "registered",
          wait_days: 21,
        },
        {
          id: "sample-spray-2",
          sprayed_on: "2026-12-20",
          ingredient: "Sample F",
          formulation: "WP",
          status: "registered",
          wait_days: 14,
        },
      ],
      harvest: {
        status: "dated",
        ready_after: "2027-01-14",
        reason: null,
        windows: [
          {
            spray_id: "sample-spray-1",
            ingredient: "Sample A",
            sprayed_on: "2026-12-24",
            wait_days: 21,
            ends_on: "2027-01-14",
          },
        ],
      },
    },
    shares: [
      {
        org_id: "sample-org-valley",
        org_name: "Valley FPO",
        granted_at: "2026-12-29T05:30:00Z",
        revoked_at: null,
      },
    ],
  },
  {
    id: "sample-lot-sb-102",
    code: "SB–102",
    season_id: "sample-season-soybean",
    field_name: "South field",
    quantity_kg: 250,
    created_at: "2026-12-27T05:00:00Z",
    declaration: {
      crop: "soybean",
      field_name: "South field",
      code: "SB–102",
      season_started_on: "2026-11-10",
      generated_at: "2026-12-27T05:00:00Z",
      coverage_note: "Covers only sprays recorded in this app.",
      entries: [],
      harvest: {
        status: "no_sprays",
        ready_after: null,
        reason: null,
        windows: [],
      },
    },
    shares: [],
  },
];

export const SAMPLE_ORG_FPO: OrgMe = {
  id: "sample-org-valley",
  name: "Valley FPO",
  kind: "fpo",
  plan: "Demo plan",
  join_code: "DEMO42",
};

export const SAMPLE_ORG_BUYER: OrgMe = {
  id: "sample-org-orchard",
  name: "Orchard Foods",
  kind: "buyer",
  plan: "Demo plan",
  join_code: "DEMO42",
};

export const SAMPLE_ORG_SUMMARY: OrgSummary = {
  lots: 5,
  ready_this_week: 0,
  flagged: 1,
  cannot_verify: 1,
};

export const SAMPLE_ORG_LOTS: OrgLotItem[] = [
  {
    id: "sample-org-on-204",
    code: "ON–204",
    farmer_label: "M-042",
    district: "Nashik",
    crop: "onion",
    quantity_kg: 480,
    badge: "waiting",
    changed_since_shared: false,
    granted_at: "2026-12-24T05:00:00Z",
    harvest: {
      status: "dated",
      ready_after: "2027-01-14",
      reason: null,
      windows: [
        {
          spray_id: "s1",
          ingredient: "Sample A",
          sprayed_on: "2026-12-24",
          wait_days: 21,
          ends_on: "2027-01-14",
        },
      ],
    },
  },
  {
    id: "sample-org-sb-117",
    code: "SB–117",
    farmer_label: "M-035",
    district: "Pune",
    crop: "soybean",
    quantity_kg: 380,
    badge: "flagged",
    changed_since_shared: true,
    granted_at: "2026-12-22T05:00:00Z",
    harvest: {
      status: "unknown",
      ready_after: null,
      reason: "since_banned",
      windows: [],
    },
  },
  {
    id: "sample-org-on-195",
    code: "ON–195",
    farmer_label: "M-028",
    district: "Dhule",
    crop: "onion",
    quantity_kg: 320,
    badge: "clear",
    changed_since_shared: false,
    granted_at: "2026-12-18T05:00:00Z",
    harvest: {
      status: "dated",
      ready_after: "2026-12-26",
      reason: null,
      windows: [],
    },
  },
  {
    id: "sample-org-sb-102",
    code: "SB–102",
    farmer_label: "M-042",
    district: "Nashik",
    crop: "soybean",
    quantity_kg: 250,
    badge: "no_sprays",
    changed_since_shared: false,
    granted_at: "2026-12-16T05:00:00Z",
    harvest: {
      status: "no_sprays",
      ready_after: null,
      reason: null,
      windows: [],
    },
  },
  {
    id: "sample-org-on-181",
    code: "ON–181",
    farmer_label: "M-016",
    district: "Sangli",
    crop: "onion",
    quantity_kg: 150,
    badge: "cannot_verify",
    changed_since_shared: false,
    granted_at: "2026-12-14T05:00:00Z",
    harvest: {
      status: "unknown",
      ready_after: null,
      reason: "unknown_wait",
      windows: [],
    },
  },
];

export const SAMPLE_ORG_LOT_DETAIL: OrgLotDetail = {
  ...SAMPLE_ORG_LOTS[1],
  declaration: {
    crop: "soybean",
    code: "SB–117",
    season_started_on: "2026-11-01",
    generated_at: "2026-12-22T05:00:00Z",
    coverage_note: "Covers only sprays recorded in this app.",
    entries: [
      {
        id: "e1",
        sprayed_on: "2026-12-14",
        ingredient: "Sample B",
        formulation: null,
        status: "banned",
        wait_days: null,
      },
    ],
    harvest: {
      status: "dated",
      ready_after: "2027-01-04",
      reason: null,
      windows: [
        {
          spray_id: "e1",
          ingredient: "Sample B",
          sprayed_on: "2026-12-14",
          wait_days: 21,
          ends_on: "2027-01-04",
        },
      ],
    },
  },
  live: {
    crop: "soybean",
    code: "SB–117",
    season_started_on: "2026-11-01",
    generated_at: "2026-12-29T05:00:00Z",
    coverage_note: "Covers only sprays recorded in this app.",
    entries: [
      {
        id: "e1",
        sprayed_on: "2026-12-14",
        ingredient: "Sample B",
        formulation: null,
        status: "banned",
        wait_days: null,
      },
    ],
    harvest: {
      status: "unknown",
      ready_after: null,
      reason: "since_banned",
      windows: [],
    },
  },
};

export const SAMPLE_ORG_MEMBERS: OrgMember[] = [
  { label: "M–042", district: "Nashik", joined_at: "2026-12-24T00:00:00Z" },
  { label: "M–035", district: "Pune", joined_at: "2026-12-20T00:00:00Z" },
  { label: "M–028", district: "Dhule", joined_at: "2026-12-14T00:00:00Z" },
  { label: "M–016", district: "Sangli", joined_at: "2026-12-08T00:00:00Z" },
];

