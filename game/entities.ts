// Entity factories + per-type update logic. The update functions take a
// `SimHost` (implemented by Game) so they can reach shared helpers without a
// circular import.

import {
  BUILDING_HP,
  ECON,
  RADIUS,
  STATS,
  ACQUIRE_RANGE,
} from "./config";
import type { Entity, EntityType, GameState, Owner } from "./types";
import { dist, entityDist, moveToward } from "./pathing";

export interface SimHost {
  state: GameState;
  newId(prefix: string): string;
  applyDamage(target: Entity, dmg: number, attacker?: Entity): void;
  attackMult(owner: Owner): number;
  gatherTripMs(owner: Owner): number;
  nearestDropoff(e: Entity): Entity | undefined;
  nearestEnemy(e: Entity, maxRange: number): Entity | undefined;
  spawnProjectile(from: Entity, target: Entity, dmg: number): void;
  spawnParticle(x: number, y: number, text: string, color: string): void;
  onBuildingComplete(e: Entity): void;
  playSfx(s: "select" | "build" | "attack" | "explosion" | "train" | "error"): void;
}

let counter = 0;
export function uid(prefix: string): string {
  counter += 1;
  return `${prefix}_${counter}`;
}

export function createUnit(
  owner: Owner,
  type: EntityType,
  x: number,
  y: number,
): Entity {
  const s = STATS[type];
  return {
    id: uid(owner === "player" ? "u" : "ua"),
    owner,
    type,
    kind: "unit",
    x,
    y,
    radius: RADIUS[type],
    hp: s.hp,
    maxHp: s.hp,
    state: "idle",
    speed: s.speed,
    attack: s.attack,
    range: s.range,
    attackCooldown: 0,
    carry: 0,
  };
}

export function createBuilding(
  owner: Owner,
  type: EntityType,
  x: number,
  y: number,
  buildable = true,
): Entity {
  return {
    id: uid(owner === "player" ? "b" : "ba"),
    owner,
    type,
    kind: "building",
    x,
    y,
    radius: RADIUS[type],
    hp: BUILDING_HP[type],
    maxHp: BUILDING_HP[type],
    state: "idle",
    buildable,
    buildProgress: buildable ? 1 : 0,
    trainQueue: [],
    trainProgress: 0,
  };
}

function adjacent(a: Entity, b: Entity, pad = 4): boolean {
  return entityDist(a, b) <= a.radius + b.radius + pad;
}

// ---- Units --------------------------------------------------------------

export function updateUnit(host: SimHost, e: Entity, dt: number): void {
  if (e.state === "dead") return;
  switch (e.type) {
    case "vendor_auntie":
      updateVendor(host, e, dt);
      break;
    default:
      updateCombat(host, e, dt);
      break;
  }
}

function updateVendor(host: SimHost, e: Entity, dt: number): void {
  // Construction takes priority.
  if (e.buildSiteId) {
    const site = host.state.entities.get(e.buildSiteId);
    if (!site || site.buildable) {
      e.buildSiteId = undefined;
      e.buildType = undefined;
      e.state = "idle";
    } else if (!adjacent(e, site, 6)) {
      e.state = "building";
      moveToward(e, site.x, site.y, dt, e.radius + site.radius);
    } else {
      e.state = "building";
      site.buildProgress = (site.buildProgress ?? 0) + dt / ECON.buildTimeMs;
      if (site.buildProgress >= 1) {
        site.buildProgress = 1;
        host.onBuildingComplete(site);
        e.buildSiteId = undefined;
        e.buildType = undefined;
        e.state = "idle";
      }
    }
    return;
  }

  if (e.state === "moving" && e.moveTo) {
    if (moveToward(e, e.moveTo.x, e.moveTo.y, dt)) {
      e.moveTo = undefined;
      e.state = "idle";
    }
    return;
  }

  if (e.targetId !== undefined) {
    // Gathering cycle.
    const node = host.state.supplyNodes.find((n) => n.id === e.targetId);
    const carrying = (e.carry ?? 0) > 0;

    if (e.state === "returning" || carrying) {
      const drop = host.nearestDropoff(e);
      if (!drop) {
        e.state = "idle";
        return;
      }
      e.state = "returning";
      if (adjacent(e, drop, 6)) {
        const pool = host.state.resources[e.owner];
        pool.ingredients += e.carry ?? 0;
        e.carry = 0;
        e.gatherProgress = 0;
        // back to the node if it still has food
        if (node && node.remaining > 0) {
          e.state = "gathering";
        } else {
          e.targetId = undefined;
          e.state = "idle";
        }
      } else {
        moveToward(e, drop.x, drop.y, dt, e.radius + drop.radius);
      }
      return;
    }

    if (!node || node.remaining <= 0) {
      e.targetId = undefined;
      e.state = "idle";
      return;
    }

    const near = dist(e.x, e.y, node.x, node.y) <= e.radius + 20;
    if (!near) {
      e.state = "gathering";
      moveToward(e, node.x, node.y, dt, e.radius + 16);
      return;
    }

    e.state = "gathering";
    e.gatherProgress = (e.gatherProgress ?? 0) + dt;
    if (e.gatherProgress >= host.gatherTripMs(e.owner)) {
      const load = Math.min(ECON.carryAmount, node.remaining);
      node.remaining -= load;
      e.carry = load;
      e.gatherProgress = 0;
      e.state = "returning";
    }
    return;
  }

  // Idle vendors with nothing to do simply stand.
  e.state = "idle";
}

function updateCombat(host: SimHost, e: Entity, dt: number): void {
  if (e.attackCooldown && e.attackCooldown > 0) {
    e.attackCooldown = Math.max(0, e.attackCooldown - dt);
  }

  // Explicit move order.
  if (e.state === "moving" && e.moveTo && !e.targetId) {
    if (moveToward(e, e.moveTo.x, e.moveTo.y, dt)) {
      e.moveTo = undefined;
      e.state = "idle";
    }
    return;
  }

  // Resolve / acquire a target.
  let target = e.targetId ? host.state.entities.get(e.targetId) : undefined;
  if (target && (target.state === "dead" || target.owner === e.owner)) {
    target = undefined;
    e.targetId = undefined;
  }
  if (!target && e.state !== "moving") {
    const acquired = host.nearestEnemy(e, ACQUIRE_RANGE);
    if (acquired) {
      target = acquired;
      e.targetId = acquired.id;
    }
  }

  if (!target) {
    if (e.state !== "moving") e.state = "idle";
    return;
  }

  const range = e.range ?? 0;
  const reach = range > 0 ? range : e.radius + target.radius + 4;
  const d = entityDist(e, target);

  if (d > reach) {
    e.state = "attacking";
    moveToward(e, target.x, target.y, dt, range > 0 ? range - 4 : reach);
    return;
  }

  e.state = "attacking";
  if (!e.attackCooldown || e.attackCooldown <= 0) {
    const s = STATS[e.type];
    e.attackCooldown = s.atkMs;
    const dmg = (e.attack ?? 0) * host.attackMult(e.owner);
    if (range > 0) {
      host.spawnProjectile(e, target, dmg);
    } else {
      host.applyDamage(target, dmg, e);
      host.playSfx("attack");
      if (e.type === "dance_auntie") {
        applyKnockback(host, e, target);
      }
    }
  }
}

// Dance Auntie shove: nudge nearby enemies away from the hit target.
function applyKnockback(host: SimHost, e: Entity, hit: Entity): void {
  for (const other of host.state.entities.values()) {
    if (other.owner === e.owner || other.kind !== "unit") continue;
    if (other.state === "dead") continue;
    if (entityDist(hit, other) <= 40) {
      const dx = other.x - e.x;
      const dy = other.y - e.y;
      const m = Math.hypot(dx, dy) || 1;
      other.x += (dx / m) * 14;
      other.y += (dy / m) * 14;
    }
  }
}

// ---- Buildings ----------------------------------------------------------

export function updateBuilding(host: SimHost, e: Entity, dt: number): void {
  if (e.state === "dead" || !e.buildable) return;

  // Training (wholesale_truck → vendors, claw_arcade → combat).
  if (e.trainQueue && e.trainQueue.length > 0) {
    e.trainProgress = (e.trainProgress ?? 0) + dt;
    if (e.trainProgress >= ECON.trainTimeMs) {
      e.trainProgress = 0;
      const type = e.trainQueue.shift()!;
      const angle = Math.random() * Math.PI * 2;
      const sx = e.x + Math.cos(angle) * (e.radius + 18);
      const sy = e.y + Math.sin(angle) * (e.radius + 18);
      const unit = createUnit(e.owner, type, sx, sy);
      if (e.rallyTo) {
        unit.moveTo = { ...e.rallyTo };
        unit.state = "moving";
      }
      host.state.entities.set(unit.id, unit);
      host.playSfx("train");
    }
  }
}

export function nearestEnemyTo(
  state: GameState,
  e: Entity,
  maxRange: number,
): Entity | undefined {
  let best: Entity | undefined;
  let bestD = maxRange;
  for (const other of state.entities.values()) {
    if (other.owner === e.owner || other.state === "dead") continue;
    if (!other.buildable && other.kind === "building") continue; // ignore ghosts
    const d = entityDist(e, other);
    if (d <= bestD) {
      bestD = d;
      best = other;
    }
  }
  return best;
}
