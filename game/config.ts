// Single source of balance truth. Tuned for ~5–10 min matches.

import type { Blessing, EntityType } from "./types";

export const START = {
  ingredients: 150,
  ntd: 200,
  popCap: 5,
  playerStartVendors: 3,
  aiStartVendors: 3,
};

export const COSTS: Record<
  string,
  { ingredients: number; ntd: number; pop?: number }
> = {
  // buildings
  food_stall: { ingredients: 80, ntd: 0 },
  scooter_parking: { ingredients: 40, ntd: 0 },
  claw_arcade: { ingredients: 120, ntd: 50 },
  temple: { ingredients: 100, ntd: 80 },
  // units
  vendor_auntie: { ingredients: 50, ntd: 0, pop: 1 },
  betel_beauty: { ingredients: 60, ntd: 30, pop: 1 },
  dance_auntie: { ingredients: 70, ntd: 40, pop: 1 },
  scooter_gangster: { ingredients: 80, ntd: 60, pop: 1 },
  // upgrades
  extra_msg: { ingredients: 0, ntd: 150 },
  free_refills: { ingredients: 0, ntd: 150 },
  lucky_draw: { ingredients: 0, ntd: 150 },
};

export const STATS: Record<
  string,
  { hp: number; speed: number; attack: number; range: number; atkMs: number }
> = {
  vendor_auntie: { hp: 40, speed: 80, attack: 3, range: 0, atkMs: 1000 },
  betel_beauty: { hp: 55, speed: 95, attack: 9, range: 120, atkMs: 900 },
  dance_auntie: { hp: 160, speed: 55, attack: 12, range: 0, atkMs: 1200 },
  scooter_gangster: { hp: 90, speed: 150, attack: 14, range: 0, atkMs: 800 },
};

export const BUILDING_HP: Record<string, number> = {
  wholesale_truck: 800,
  food_stall: 220,
  scooter_parking: 150,
  claw_arcade: 300,
  temple: 300,
};

export const ECON = {
  gatherPerTripMs: 2500,
  carryAmount: 10,
  stallNtdPerSec: 3,
  parkingPopBonus: 3,
  trainTimeMs: 4000,
  buildTimeMs: 6000,
};

export const BLESSING_FX: Record<
  Blessing,
  {
    unitAttackMult?: number;
    gatherSpeedMult?: number;
    stallNtdMult?: number;
  }
> = {
  extra_msg: { unitAttackMult: 1.25 },
  free_refills: { gatherSpeedMult: 1.25 }, // shortens gatherPerTripMs
  lucky_draw: { stallNtdMult: 1.3 },
};

export const AI = {
  firstWaveMs: 90_000,
  waveIntervalMs: 60_000,
  waveSizeStart: 3,
  waveSizeGrowth: 1,
};

export const TYPHOON = { everyMs: 50_000, chance: 0.4, durationMs: 8000 };

export const WORLD = { w: 1280, h: 720 };
export const PLAYER_BASE = { x: 200, y: 560 };
export const AI_BASE = { x: 1080, y: 160 };

// Radii used by entity factories / selection.
export const RADIUS: Record<EntityType, number> = {
  wholesale_truck: 36,
  food_stall: 24,
  scooter_parking: 24,
  claw_arcade: 28,
  temple: 28,
  vendor_auntie: 11,
  betel_beauty: 12,
  dance_auntie: 15,
  scooter_gangster: 13,
};

export const UNIT_TYPES: EntityType[] = [
  "vendor_auntie",
  "betel_beauty",
  "dance_auntie",
  "scooter_gangster",
];

export const COMBAT_TYPES: EntityType[] = [
  "betel_beauty",
  "dance_auntie",
  "scooter_gangster",
];

export const BUILDING_TYPES: EntityType[] = [
  "food_stall",
  "scooter_parking",
  "claw_arcade",
  "temple",
];

export const ACQUIRE_RANGE = 160;

// Bilingual labels used across HUD + render.
export const LABELS: Record<EntityType | Blessing, { zh: string; en: string; icon: string }> = {
  wholesale_truck: { zh: "批發貨車", en: "Wholesale Truck", icon: "🚚" },
  food_stall: { zh: "小吃攤", en: "Food Stall", icon: "🍢" },
  scooter_parking: { zh: "機車格", en: "Scooter Parking", icon: "🅿️" },
  claw_arcade: { zh: "夾娃娃機", en: "Claw Arcade", icon: "🕹️" },
  temple: { zh: "廟宇", en: "Temple", icon: "⛩️" },
  vendor_auntie: { zh: "攤販阿姨", en: "Vendor Auntie", icon: "👩‍🍳" },
  betel_beauty: { zh: "檳榔西施", en: "Betel Beauty", icon: "💃" },
  dance_auntie: { zh: "跳舞阿姨", en: "Dance Auntie", icon: "🕺" },
  scooter_gangster: { zh: "機車陣頭", en: "Scooter Gangster", icon: "🛵" },
  extra_msg: { zh: "加味精", en: "Extra MSG", icon: "🧂" },
  free_refills: { zh: "免費續杯", en: "Free Refills", icon: "🥤" },
  lucky_draw: { zh: "抽好運", en: "Lucky Draw", icon: "🎰" },
};
