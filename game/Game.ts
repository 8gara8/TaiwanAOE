// Main simulation: RAF loop, command API, win/lose, and the SimHost/AiHost
// implementation that the entity logic + AI lean on.

import {
  AI_BASE,
  BLESSING_FX,
  BUILDING_TYPES,
  COSTS,
  ECON,
  PLAYER_BASE,
  RADIUS,
  START,
  UNIT_TYPES,
  WORLD,
} from "./config";
import type {
  Blessing,
  Entity,
  EntityType,
  GameState,
  GameStatus,
  HudSnapshot,
  Owner,
  Tone,
} from "./types";
import {
  createBuilding,
  createUnit,
  nearestEnemyTo,
  updateBuilding,
  updateUnit,
  uid,
  type SimHost,
} from "./entities";
import { AI, type AiHost } from "./ai";
import { EventSystem, type EventHost } from "./events";
import { applySeparation, dist, entityDist } from "./pathing";
import { Audio } from "./audio";
import { getBestMs, getMuted, recordTime, setMuted } from "@/lib/storage";

export interface UiView {
  dragBox: { x0: number; y0: number; x1: number; y1: number } | null;
  placing: EntityType | null;
  ghost: { x: number; y: number; valid: boolean } | null;
}

type SfxName = "select" | "build" | "attack" | "explosion" | "train" | "error";

export class Game implements SimHost, AiHost, EventHost {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  state: GameState;

  private raf = 0;
  private lastTs = 0;
  private looping = false;
  private paused = false;
  private listeners = new Set<() => void>();
  private lastHudPush = 0;
  private endHandled = false;

  private ai = new AI();
  private events = new EventSystem();
  audio = new Audio();

  // transient UI shared with the renderer
  dragBox: UiView["dragBox"] = null;
  pointerWorld: { x: number; y: number } | null = null;

  bestMs = getBestMs();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D context unavailable");
    this.ctx = ctx;
    this.audio.setMuted(getMuted());
    this.state = this.freshState("menu");
  }

  // ---- lifecycle --------------------------------------------------------

  private freshState(status: GameStatus): GameState {
    return {
      status,
      elapsedMs: 0,
      entities: new Map(),
      supplyNodes: [],
      resources: {
        player: this.startPool(),
        ai: this.startPool(),
      },
      selection: new Set(),
      placing: undefined,
      activeEvent: undefined,
      toasts: [],
      projectiles: [],
      particles: [],
    };
  }

  private startPool() {
    return {
      ingredients: START.ingredients,
      ntd: START.ntd,
      pop: 0,
      popCap: START.popCap,
      blessings: new Set<Blessing>(),
    };
  }

  // Starts the RAF loop (in menu mode the background still animates).
  mount(): void {
    this.ensureLoop();
  }

  private ensureLoop(): void {
    if (this.looping) return;
    this.looping = true;
    this.lastTs = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  start(): void {
    this.endHandled = false;
    this.ai = new AI();
    this.events = new EventSystem();
    this.state = this.freshState("playing");
    this.seed();
    this.paused = false;
    this.audio.resume();
    this.ensureLoop();
  }

  private seed(): void {
    // Trucks
    const pTruck = createBuilding("player", "wholesale_truck", PLAYER_BASE.x, PLAYER_BASE.y);
    const aTruck = createBuilding("ai", "wholesale_truck", AI_BASE.x, AI_BASE.y);
    this.state.entities.set(pTruck.id, pTruck);
    this.state.entities.set(aTruck.id, aTruck);

    // Starting vendors
    for (let i = 0; i < START.playerStartVendors; i++) {
      const v = createUnit("player", "vendor_auntie", PLAYER_BASE.x + 60 + i * 26, PLAYER_BASE.y + 40);
      this.state.entities.set(v.id, v);
    }
    for (let i = 0; i < START.aiStartVendors; i++) {
      const v = createUnit("ai", "vendor_auntie", AI_BASE.x - 60 - i * 26, AI_BASE.y - 40);
      this.state.entities.set(v.id, v);
    }

    // Supply nodes — two per side.
    const nodes: Array<[number, number]> = [
      [380, 610],
      [300, 400],
      [900, 120],
      [980, 340],
    ];
    this.state.supplyNodes = nodes.map(([x, y]) => ({
      id: uid("node"),
      x,
      y,
      remaining: 1200,
      max: 1200,
    }));
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    this.looping = false;
    this.listeners.clear();
  }

  setPaused(p: boolean): void {
    if (p === this.paused) return;
    this.paused = p;
    if (!p) this.lastTs = performance.now();
  }

  isPaused(): boolean {
    return this.paused;
  }

  goToMenu(): void {
    this.state = this.freshState("menu");
    this.pushHud();
  }

  // ---- main loop --------------------------------------------------------

  private loop = (ts: number): void => {
    const dt = Math.min(50, ts - this.lastTs);
    this.lastTs = ts;
    if (this.state.status === "playing" && !this.paused) {
      this.update(dt);
    }
    this.renderFrame();
    if (ts - this.lastHudPush > 100) {
      this.lastHudPush = ts;
      this.pushHud();
    }
    this.raf = requestAnimationFrame(this.loop);
  };

  private renderFrame(): void {
    // Lazy import to keep the module graph simple; render.ts is pure.
    renderRef?.(this.ctx, this.state, {
      dragBox: this.dragBox,
      placing: this.state.placing ?? null,
      ghost: this.ghostView(),
    });
  }

  private ghostView(): UiView["ghost"] {
    if (!this.state.placing || !this.pointerWorld) return null;
    const { x, y } = this.pointerWorld;
    return { x, y, valid: this.canPlace(x, y, this.state.placing) };
  }

  private update(dt: number): void {
    this.state.elapsedMs += dt;

    this.recount();
    this.events.update(this.state, dt, this);
    this.ai.update(dt, this);

    for (const e of this.state.entities.values()) {
      if (e.state === "dead") continue;
      if (e.hitFlash) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.kind === "unit") updateUnit(this, e, dt);
      else updateBuilding(this, e, dt);
    }

    applySeparation(this.state, dt);
    this.updateProjectiles(dt);
    this.updateParticles(dt);
    this.economy(dt);
    this.cleanup();
    this.recount();
    this.expireToasts();
  }

  // ---- economy & bookkeeping -------------------------------------------

  private recount(): void {
    for (const owner of ["player", "ai"] as Owner[]) {
      let parkings = 0;
      let units = 0;
      let queued = 0;
      for (const e of this.state.entities.values()) {
        if (e.owner !== owner || e.state === "dead") continue;
        if (e.kind === "unit") units += 1;
        else {
          if (e.type === "scooter_parking" && e.buildable) parkings += 1;
          if (e.trainQueue) queued += e.trainQueue.length;
        }
      }
      const pool = this.state.resources[owner];
      pool.popCap = START.popCap + parkings * ECON.parkingPopBonus;
      pool.pop = units + queued;
    }
  }

  private economy(dt: number): void {
    const typhoon = !!this.state.activeEvent;
    for (const e of this.state.entities.values()) {
      if (e.type !== "food_stall" || !e.buildable || e.state === "dead") continue;
      if (typhoon) continue;
      const pool = this.state.resources[e.owner];
      const mult = pool.blessings.has("lucky_draw")
        ? BLESSING_FX.lucky_draw.stallNtdMult ?? 1
        : 1;
      pool.ntd += ECON.stallNtdPerSec * mult * (dt / 1000);
    }
  }

  private updateProjectiles(dt: number): void {
    const keep = [];
    for (const p of this.state.projectiles) {
      const target = this.state.entities.get(p.targetId);
      if (!target || target.state === "dead") continue;
      const d = dist(p.x, p.y, target.x, target.y);
      const step = (p.speed * dt) / 1000;
      if (d <= step + target.radius) {
        this.applyDamage(target, p.damage);
        this.spawnParticle(target.x, target.y, "✦", "#00E5FF");
        continue;
      }
      p.x += ((target.x - p.x) / d) * step;
      p.y += ((target.y - p.y) / d) * step;
      keep.push(p);
    }
    this.state.projectiles = keep;
  }

  private updateParticles(dt: number): void {
    for (const pt of this.state.particles) {
      pt.life -= dt;
      pt.x += (pt.vx * dt) / 1000;
      pt.y += (pt.vy * dt) / 1000;
    }
    this.state.particles = this.state.particles.filter((p) => p.life > 0);
  }

  private cleanup(): void {
    const dead: string[] = [];
    for (const e of this.state.entities.values()) {
      if (e.state === "dead") dead.push(e.id);
    }
    for (const id of dead) {
      this.state.entities.delete(id);
      this.state.selection.delete(id);
    }
  }

  private expireToasts(): void {
    this.state.toasts = this.state.toasts.filter(
      (t) => t.endsAtMs > this.state.elapsedMs,
    );
  }

  // ---- SimHost ----------------------------------------------------------

  newId(prefix: string): string {
    return uid(prefix);
  }

  applyDamage(target: Entity, dmg: number, _attacker?: Entity): void {
    if (target.state === "dead") return;
    target.hp -= dmg;
    target.hitFlash = 120;
    if (target.hp <= 0) {
      target.hp = 0;
      target.state = "dead";
      this.spawnParticle(target.x, target.y, "💥", "#FFD400");
      this.playSfx("explosion");
      if (target.type === "wholesale_truck") this.endGame(target.owner);
    }
  }

  attackMult(owner: Owner): number {
    return this.state.resources[owner].blessings.has("extra_msg")
      ? BLESSING_FX.extra_msg.unitAttackMult ?? 1
      : 1;
  }

  gatherTripMs(owner: Owner): number {
    const fast = this.state.resources[owner].blessings.has("free_refills")
      ? BLESSING_FX.free_refills.gatherSpeedMult ?? 1
      : 1;
    return ECON.gatherPerTripMs / fast;
  }

  nearestDropoff(e: Entity): Entity | undefined {
    let best: Entity | undefined;
    let bestD = Infinity;
    for (const o of this.state.entities.values()) {
      if (o.owner !== e.owner || o.type !== "wholesale_truck" || o.state === "dead") continue;
      const d = entityDist(e, o);
      if (d < bestD) {
        bestD = d;
        best = o;
      }
    }
    return best;
  }

  nearestEnemy(e: Entity, maxRange: number): Entity | undefined {
    return nearestEnemyTo(this.state, e, maxRange);
  }

  spawnProjectile(from: Entity, target: Entity, dmg: number): void {
    this.state.projectiles.push({
      id: uid("proj"),
      owner: from.owner,
      x: from.x,
      y: from.y,
      targetId: target.id,
      speed: 340,
      damage: dmg,
    });
  }

  spawnParticle(x: number, y: number, text: string, color: string): void {
    this.state.particles.push({
      id: uid("ptcl"),
      x,
      y,
      vx: (Math.random() - 0.5) * 30,
      vy: -30 - Math.random() * 30,
      life: 600,
      maxLife: 600,
      text,
      color,
    });
  }

  onBuildingComplete(e: Entity): void {
    e.buildable = true;
    e.buildProgress = 1;
    this.playSfx("build");
    if (e.owner === "player") {
      this.addToast(`✅ ${labelOf(e.type)} 蓋好了！(built)`, "good");
    }
  }

  playSfx(s: SfxName): void {
    this.audio.play(s);
  }

  // ---- AiHost -----------------------------------------------------------

  elapsedMs(): number {
    return this.state.elapsedMs;
  }

  resources(owner: Owner) {
    return this.state.resources[owner];
  }

  canAfford(owner: Owner, type: EntityType | Blessing): boolean {
    const cost = COSTS[type];
    if (!cost) return false;
    const r = this.state.resources[owner];
    if (r.ingredients < cost.ingredients || r.ntd < cost.ntd) return false;
    if (cost.pop && r.popCap - r.pop < cost.pop) return false;
    return true;
  }

  hasPop(owner: Owner): boolean {
    const r = this.state.resources[owner];
    return r.popCap - r.pop >= 1;
  }

  private spend(owner: Owner, type: EntityType | Blessing): void {
    const cost = COSTS[type];
    const r = this.state.resources[owner];
    r.ingredients -= cost.ingredients;
    r.ntd -= cost.ntd;
  }

  vendorsOf(owner: Owner): Entity[] {
    const out: Entity[] = [];
    for (const e of this.state.entities.values()) {
      if (e.owner === owner && e.type === "vendor_auntie" && e.state !== "dead") out.push(e);
    }
    return out;
  }

  combatUnitsOf(owner: Owner): Entity[] {
    const out: Entity[] = [];
    for (const e of this.state.entities.values()) {
      if (
        e.owner === owner &&
        e.kind === "unit" &&
        e.type !== "vendor_auntie" &&
        e.state !== "dead"
      )
        out.push(e);
    }
    return out;
  }

  buildingsOf(owner: Owner, type: EntityType): Entity[] {
    const out: Entity[] = [];
    for (const e of this.state.entities.values()) {
      if (e.owner === owner && e.type === type && e.state !== "dead") out.push(e);
    }
    return out;
  }

  nearestNodeId(x: number, y: number): string | undefined {
    let best: string | undefined;
    let bestD = Infinity;
    for (const n of this.state.supplyNodes) {
      if (n.remaining <= 0) continue;
      const d = dist(x, y, n.x, n.y);
      if (d < bestD) {
        bestD = d;
        best = n.id;
      }
    }
    return best;
  }

  orderGather(vendor: Entity, nodeId: string): void {
    vendor.targetId = nodeId;
    vendor.buildSiteId = undefined;
    vendor.moveTo = undefined;
    vendor.state = "gathering";
  }

  enemyTruck(owner: Owner): Entity | undefined {
    const enemy: Owner = owner === "player" ? "ai" : "player";
    return this.buildingsOf(enemy, "wholesale_truck")[0];
  }

  orderWaveAttack(units: Entity[], target: Entity): void {
    for (const u of units) {
      u.targetId = target.id;
      u.moveTo = { x: target.x, y: target.y };
      u.state = "attacking";
    }
  }

  toastPlayer(text: string): void {
    this.addToast(text, "bad");
  }

  trainAt(building: Entity, type: EntityType): boolean {
    if (!building.buildable) return false;
    if (!this.canAfford(building.owner, type)) {
      if (building.owner === "player") {
        this.playSfx("error");
        this.addToast("💸 資源不足 (Not enough resources)", "bad");
      }
      return false;
    }
    this.spend(building.owner, type);
    building.trainQueue = building.trainQueue ?? [];
    building.trainQueue.push(type);
    return true;
  }

  aiTryBuild(type: EntityType): boolean {
    if (!this.canAfford("ai", type)) return false;
    // find a placement spot near AI base
    let spot: { x: number; y: number } | null = null;
    for (let i = 0; i < 18; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 70 + Math.random() * 120;
      const x = AI_BASE.x + Math.cos(ang) * rad;
      const y = AI_BASE.y + Math.sin(ang) * rad;
      if (this.canPlace(x, y, type)) {
        spot = { x, y };
        break;
      }
    }
    if (!spot) return false;
    // find a free-ish vendor to construct it
    const vendor = this.vendorsOf("ai")
      .filter((v) => !v.buildSiteId)
      .sort((a, b) => dist(a.x, a.y, spot!.x, spot!.y) - dist(b.x, b.y, spot!.x, spot!.y))[0];
    if (!vendor) return false;
    this.spend("ai", type);
    const ghost = createBuilding("ai", type, spot.x, spot.y, false);
    this.state.entities.set(ghost.id, ghost);
    this.assignBuild(vendor, ghost);
    return true;
  }

  // ---- placement & commands (player) -----------------------------------

  canPlace(x: number, y: number, type: EntityType): boolean {
    const r = RADIUS[type];
    if (x - r < 0 || x + r > WORLD.w || y - r < 0 || y + r > WORLD.h) return false;
    for (const e of this.state.entities.values()) {
      if (e.kind === "building" && e.state !== "dead") {
        if (dist(x, y, e.x, e.y) < r + e.radius + 6) return false;
      }
    }
    for (const n of this.state.supplyNodes) {
      if (dist(x, y, n.x, n.y) < r + 30) return false;
    }
    return true;
  }

  private assignBuild(vendor: Entity, ghost: Entity): void {
    vendor.buildSiteId = ghost.id;
    vendor.buildType = ghost.type;
    vendor.targetId = undefined;
    vendor.carry = 0;
    vendor.moveTo = undefined;
    vendor.state = "building";
  }

  startPlacing(type: EntityType): void {
    if (!BUILDING_TYPES.includes(type)) return;
    this.state.placing = type;
  }

  cancelPlacing(): void {
    this.state.placing = undefined;
  }

  // Called by input on left click while in placement mode.
  placeAt(x: number, y: number): void {
    const type = this.state.placing;
    if (!type) return;
    if (!this.canAfford("player", type)) {
      this.playSfx("error");
      this.addToast("💸 資源不足 (Not enough resources)", "bad");
      return;
    }
    if (!this.canPlace(x, y, type)) {
      this.playSfx("error");
      this.addToast("🚫 這裡不能蓋 (Can't build here)", "bad");
      return;
    }
    // choose a vendor: prefer a selected one, else nearest owned vendor
    let vendor = [...this.state.selection]
      .map((id) => this.state.entities.get(id))
      .find((e): e is Entity => !!e && e.type === "vendor_auntie");
    if (!vendor) {
      vendor = this.vendorsOf("player").sort(
        (a, b) => dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y),
      )[0];
    }
    if (!vendor) {
      this.playSfx("error");
      this.addToast("👩‍🍳 需要一位攤販阿姨來蓋 (Need a vendor to build)", "bad");
      return;
    }
    this.spend("player", type);
    const ghost = createBuilding("player", type, x, y, false);
    this.state.entities.set(ghost.id, ghost);
    this.assignBuild(vendor, ghost);
    this.state.placing = undefined;
  }

  // Player training from HUD.
  playerTrain(type: EntityType): void {
    if (type === "vendor_auntie") {
      const truck = this.buildingsOf("player", "wholesale_truck")[0];
      if (truck) this.trainAt(truck, type);
      return;
    }
    const arcade = this.buildingsOf("player", "claw_arcade").find((a) => a.buildable);
    if (!arcade) {
      this.addToast("🕹️ 先蓋夾娃娃機 (Build a Claw Arcade first)", "bad");
      return;
    }
    this.trainAt(arcade, type);
  }

  buyBlessing(b: Blessing): void {
    const temple = this.buildingsOf("player", "temple").find((t) => t.buildable);
    if (!temple) {
      this.addToast("⛩️ 先蓋廟宇 (Build a Temple first)", "bad");
      return;
    }
    const pool = this.state.resources.player;
    if (pool.blessings.has(b)) return;
    if (!this.canAfford("player", b)) {
      this.playSfx("error");
      this.addToast("💸 香油錢不足 (Not enough NT$)", "bad");
      return;
    }
    this.spend("player", b);
    pool.blessings.add(b);
    this.playSfx("build");
    this.addToast(`🙏 求得「${labelOf(b)}」加持！(blessing acquired)`, "good");
  }

  // ---- selection & orders (called from input.ts) -----------------------

  entityAt(x: number, y: number, owner?: Owner): Entity | undefined {
    let best: Entity | undefined;
    let bestD = Infinity;
    for (const e of this.state.entities.values()) {
      if (e.state === "dead") continue;
      if (owner && e.owner !== owner) continue;
      const d = dist(x, y, e.x, e.y);
      if (d <= e.radius + 3 && d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  nodeAt(x: number, y: number) {
    return this.state.supplyNodes.find((n) => dist(x, y, n.x, n.y) <= 30);
  }

  clearSelection(): void {
    this.state.selection.clear();
  }

  selectSingle(x: number, y: number, additive: boolean): void {
    const e = this.entityAt(x, y, "player");
    if (!additive) this.state.selection.clear();
    if (e) {
      this.state.selection.add(e.id);
      this.playSfx("select");
    }
  }

  selectBox(x0: number, y0: number, x1: number, y1: number, additive: boolean): void {
    const minX = Math.min(x0, x1);
    const maxX = Math.max(x0, x1);
    const minY = Math.min(y0, y1);
    const maxY = Math.max(y0, y1);
    if (!additive) this.state.selection.clear();
    let any = false;
    for (const e of this.state.entities.values()) {
      if (e.owner !== "player" || e.kind !== "unit" || e.state === "dead") continue;
      if (e.x >= minX && e.x <= maxX && e.y >= minY && e.y <= maxY) {
        this.state.selection.add(e.id);
        any = true;
      }
    }
    if (any) this.playSfx("select");
  }

  private selectedEntities(): Entity[] {
    const out: Entity[] = [];
    for (const id of this.state.selection) {
      const e = this.state.entities.get(id);
      if (e && e.state !== "dead") out.push(e);
    }
    return out;
  }

  rightClickAt(x: number, y: number): void {
    const sel = this.selectedEntities();
    if (sel.length === 0) return;

    const enemy = this.entityAt(x, y);
    const node = this.nodeAt(x, y);
    const vendors = sel.filter((e) => e.type === "vendor_auntie");
    const combat = sel.filter((e) => e.kind === "unit" && e.type !== "vendor_auntie");
    const producers = sel.filter(
      (e) => e.kind === "building" && (e.type === "wholesale_truck" || e.type === "claw_arcade"),
    );

    if (enemy && enemy.owner !== "player" && !(enemy.kind === "building" && !enemy.buildable)) {
      const attackers = combat.length > 0 ? combat : vendors;
      for (const u of attackers) {
        u.targetId = enemy.id;
        u.moveTo = undefined;
        u.state = "attacking";
      }
      if (attackers.length) this.playSfx("select");
      return;
    }

    if (node && vendors.length > 0) {
      for (const v of vendors) this.orderGather(v, node.id);
      this.playSfx("select");
      return;
    }

    // empty ground
    if (producers.length > 0) {
      for (const b of producers) b.rallyTo = { x, y };
      this.addToast("🚩 集結點已設定 (Rally point set)", "info");
    }
    const movers = sel.filter((e) => e.kind === "unit");
    this.orderMove(movers, x, y);
  }

  private orderMove(units: Entity[], x: number, y: number): void {
    if (units.length === 0) return;
    const cols = Math.ceil(Math.sqrt(units.length));
    const gap = 26;
    units.forEach((u, i) => {
      const ox = (i % cols) * gap - ((cols - 1) * gap) / 2;
      const oy = Math.floor(i / cols) * gap - ((cols - 1) * gap) / 2;
      u.moveTo = { x: x + ox, y: y + oy };
      u.targetId = undefined;
      u.buildSiteId = undefined;
      u.state = "moving";
    });
    this.playSfx("select");
  }

  onKey(key: string): void {
    if (key === "Escape") {
      if (this.state.placing) this.cancelPlacing();
      else this.state.selection.clear();
    }
  }

  // ---- end / toasts / HUD ----------------------------------------------

  private endGame(deadOwner: Owner): void {
    if (this.endHandled) return;
    this.endHandled = true;
    if (deadOwner === "ai") {
      this.state.status = "won";
      this.bestMs = recordTime(this.state.elapsedMs);
    } else {
      this.state.status = "lost";
    }
    this.pushHud();
  }

  addToast(text: string, tone: Tone): void {
    this.state.toasts.push({
      id: uid("toast"),
      text,
      tone,
      endsAtMs: this.state.elapsedMs + 4000,
    });
    if (this.state.toasts.length > 5) this.state.toasts.shift();
  }

  getToasts() {
    return this.state.toasts.map((t) => ({ id: t.id, text: t.text, tone: t.tone }));
  }

  toggleMute(): boolean {
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    setMuted(next);
    return next;
  }

  isMuted(): boolean {
    return this.audio.isMuted();
  }

  subscribe(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private pushHud(): void {
    for (const cb of this.listeners) cb();
  }

  getHud(): HudSnapshot {
    const r = this.state.resources.player;
    const sel = this.selectedEntities();
    let selection: HudSnapshot["selection"] = null;
    if (sel.length === 1) selection = { type: sel[0].type, kind: sel[0].kind };
    else if (sel.length > 1) selection = "multi";

    const affordable: Record<string, boolean> = {};
    for (const t of [...BUILDING_TYPES, ...UNIT_TYPES]) {
      affordable[t] = this.canAfford("player", t);
    }
    for (const b of ["extra_msg", "free_refills", "lucky_draw"] as Blessing[]) {
      affordable[b] = this.canAfford("player", b);
    }

    return {
      status: this.state.status,
      ingredients: Math.floor(r.ingredients),
      ntd: Math.floor(r.ntd),
      pop: r.pop,
      popCap: r.popCap,
      elapsedMs: this.state.elapsedMs,
      selection,
      affordable,
      ownedTemple: this.buildingsOf("player", "temple").some((t) => t.buildable),
      ownedArcade: this.buildingsOf("player", "claw_arcade").some((a) => a.buildable),
      blessings: [...r.blessings],
      placing: this.state.placing ?? null,
      typhoon: !!this.state.activeEvent,
      bestMs: this.bestMs,
    };
  }
}

// render.ts registers its draw function here to avoid an import cycle.
type RenderFn = (
  ctx: CanvasRenderingContext2D,
  state: GameState,
  ui: UiView,
) => void;
let renderRef: RenderFn | null = null;
export function registerRenderer(fn: RenderFn): void {
  renderRef = fn;
}

// tiny label lookup without pulling the whole config into hot paths
import { LABELS } from "./config";
function labelOf(type: EntityType | Blessing): string {
  return LABELS[type]?.zh ?? type;
}
