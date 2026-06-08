// Runtime shapes for the simulation. No database — these are in-memory only.

export type Owner = "player" | "ai";

export type EntityType =
  | "wholesale_truck" // HQ
  | "food_stall"
  | "scooter_parking"
  | "claw_arcade"
  | "temple"
  | "vendor_auntie" // worker
  | "betel_beauty" // ranged
  | "dance_auntie" // melee tank
  | "scooter_gangster"; // fast melee/cavalry

export type EntityKind = "building" | "unit";

export type UnitState =
  | "idle"
  | "moving"
  | "gathering"
  | "returning"
  | "attacking"
  | "building"
  | "dead";

export type Blessing = "extra_msg" | "free_refills" | "lucky_draw";

export type GameStatus = "menu" | "playing" | "won" | "lost";

export type Tone = "info" | "good" | "bad";

export interface Entity {
  id: string;
  owner: Owner;
  type: EntityType;
  kind: EntityKind;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  state: UnitState;
  targetId?: string;
  moveTo?: { x: number; y: number };
  // units only:
  speed?: number;
  attack?: number;
  range?: number; // 0 = melee
  attackCooldown?: number; // ms remaining
  carry?: number; // ingredients held (vendor)
  buildProgress?: number; // 0..1 while constructing
  gatherProgress?: number; // ms spent on current gather load
  buildType?: EntityType; // what a vendor is heading out to build
  buildSiteId?: string; // the ghost building this vendor is constructing
  // buildings only:
  buildable?: boolean; // false until construction done
  rallyTo?: { x: number; y: number };
  trainQueue?: EntityType[];
  trainProgress?: number; // ms into current train job
  // transient combat fx:
  hitFlash?: number; // ms remaining of damage flash
}

export interface SupplyNode {
  id: string;
  x: number;
  y: number;
  remaining: number;
  max: number;
}

export interface ResourcePool {
  ingredients: number;
  ntd: number;
  pop: number;
  popCap: number;
  blessings: Set<Blessing>;
}

export interface Projectile {
  id: string;
  owner: Owner;
  x: number;
  y: number;
  targetId: string;
  speed: number;
  damage: number;
}

export interface Particle {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number; // ms remaining
  maxLife: number;
  text?: string;
  color: string;
}

export interface Toast {
  id: string;
  text: string;
  tone: Tone;
  endsAtMs: number;
}

export interface GameState {
  status: GameStatus;
  elapsedMs: number;
  entities: Map<string, Entity>;
  supplyNodes: SupplyNode[];
  resources: { player: ResourcePool; ai: ResourcePool };
  selection: Set<string>;
  placing?: EntityType;
  activeEvent?: { type: "typhoon"; endsAtMs: number };
  toasts: Toast[];
  projectiles: Projectile[];
  particles: Particle[];
}

// Lightweight snapshot the React HUD reads (numbers only, ~10Hz).
export interface HudSnapshot {
  status: GameStatus;
  ingredients: number;
  ntd: number;
  pop: number;
  popCap: number;
  elapsedMs: number;
  selection: { type: EntityType; kind: EntityKind } | "multi" | null;
  affordable: Record<string, boolean>;
  ownedTemple: boolean;
  ownedArcade: boolean;
  blessings: Blessing[];
  placing: EntityType | null;
  typhoon: boolean;
  bestMs?: number;
}
