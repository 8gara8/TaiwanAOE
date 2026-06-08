// Rival AI: deliberately simple, runs on timers (not per-frame logic).

import { AI as AICFG, COMBAT_TYPES } from "./config";
import type { Entity, EntityType, Owner } from "./types";

export interface AiHost {
  elapsedMs(): number;
  resources(owner: Owner): { ingredients: number; ntd: number; pop: number; popCap: number };
  canAfford(owner: Owner, type: EntityType): boolean;
  hasPop(owner: Owner): boolean;
  vendorsOf(owner: Owner): Entity[];
  combatUnitsOf(owner: Owner): Entity[];
  buildingsOf(owner: Owner, type: EntityType): Entity[];
  nearestNodeId(x: number, y: number): string | undefined;
  orderGather(vendor: Entity, nodeId: string): void;
  aiTryBuild(type: EntityType): boolean;
  trainAt(building: Entity, type: EntityType): boolean;
  enemyTruck(owner: Owner): Entity | undefined;
  orderWaveAttack(units: Entity[], target: Entity): void;
  toastPlayer(text: string): void;
}

export class AI {
  private econAcc = 0;
  private wavesSent = 0;
  private nextWaveAt = AICFG.firstWaveMs;

  update(dt: number, host: AiHost): void {
    this.econAcc += dt;
    if (this.econAcc >= 1200) {
      this.econAcc = 0;
      this.manage(host);
    }

    if (host.elapsedMs() >= this.nextWaveAt) {
      this.sendWave(host);
      this.wavesSent += 1;
      this.nextWaveAt += AICFG.waveIntervalMs;
    }
  }

  private get waveSize(): number {
    return AICFG.waveSizeStart + this.wavesSent * AICFG.waveSizeGrowth;
  }

  private manage(host: AiHost): void {
    // 1. Keep vendors gathering.
    for (const v of host.vendorsOf("ai")) {
      const busy =
        v.state === "gathering" ||
        v.state === "returning" ||
        v.state === "building" ||
        v.buildSiteId !== undefined ||
        (v.carry ?? 0) > 0;
      if (!busy && v.targetId === undefined) {
        const node = host.nearestNodeId(v.x, v.y);
        if (node) host.orderGather(v, node);
      }
    }

    const r = host.resources("ai");

    // 2. Raise pop cap before getting stuck.
    if (r.popCap - r.pop <= 1 && host.canAfford("ai", "scooter_parking")) {
      host.aiTryBuild("scooter_parking");
    }

    // 3. Build a claw arcade early.
    const arcades = host.buildingsOf("ai", "claw_arcade");
    if (arcades.length === 0) {
      if (host.canAfford("ai", "claw_arcade")) host.aiTryBuild("claw_arcade");
    } else {
      // 4. Grow economy with stalls (up to 4).
      const stalls = host.buildingsOf("ai", "food_stall");
      if (stalls.length < 4 && host.canAfford("ai", "food_stall")) {
        host.aiTryBuild("food_stall");
      }
    }

    // 5. Continuously train combat units (up to current wave size on hand).
    const built = arcades.find((a) => a.buildable);
    if (built && (built.trainQueue?.length ?? 0) === 0) {
      const ready = host.combatUnitsOf("ai").length;
      if (ready < this.waveSize + 2 && host.hasPop("ai")) {
        // pick the most expensive affordable unit for punch
        for (const t of [...COMBAT_TYPES].reverse()) {
          if (host.canAfford("ai", t)) {
            host.trainAt(built, t);
            break;
          }
        }
      }
    }
  }

  private sendWave(host: AiHost): void {
    const truck = host.enemyTruck("ai");
    if (!truck) return;
    const units = host
      .combatUnitsOf("ai")
      .filter((u) => u.state === "idle" || u.state === "moving");
    if (units.length === 0) return;
    host.orderWaveAttack(units, truck);
    host.toastPlayer("🛵 隔壁夜市派人來踢館了！(Rival goons incoming!)");
  }
}
