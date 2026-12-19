// Persistence: load the world from Postgres on boot, flush dirty rows every second.
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { inArray, sql } from 'drizzle-orm';
import postgres from 'postgres';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { MAX_HEARTS, TILE, ensureGear, ensureLevelRewards, generateWorld, generateHolme, hideNpcs, relayLobby, syncMemorials, isSagaKey, isZoneKey, archFrontOf, ensureRunPlaces, newRunSave, rebuildOccupancy, type Change, type WorldState } from '../../../shared/src/index.ts';
import * as s from './schema.ts';
import { PgAccessStore } from './accessStore.ts';

export interface Store {
  load(): Promise<WorldState>;
  noteChanges(changes: Change[]): void;
  /** An overworld area was entered or changed; persist it on the next flush. */
  noteArea?(key: string): void;
  markAllDirty(world: WorldState): void;
  flush(world: WorldState): Promise<void>;
  close(): Promise<void>;
}

/** In-memory store for development/tests without a database. */
export class MemoryStore implements Store {
  constructor(
    private seed = 1337,
    /** A holme's greybox to show as the lobby instead (LOBBY_PREVIEW=holme; DESIGN.md 7.5). */
    private preview?: 'holme',
  ) {}
  async load(): Promise<WorldState> {
    if (this.preview === 'holme') {
      hideNpcs();
      return generateHolme();
    }
    return generateWorld(this.seed);
  }
  noteChanges(): void {}
  markAllDirty(): void {}
  async flush(): Promise<void> {}
  async close(): Promise<void> {}
}

const here = path.dirname(fileURLToPath(import.meta.url));

export class PgStore implements Store {
  private sqlc: ReturnType<typeof postgres>;
  private db: PostgresJsDatabase;
  private worldDirty = false;
  private objects = new Set<number>();
  private animals = new Set<number>();
  private players = new Set<string>();
  private gone = { objects: new Set<number>(), animals: new Set<number>(), players: new Set<string>() };
  private flushing: Promise<void> | null = null;

  constructor(url: string) {
    this.sqlc = postgres(url, { max: 4, onnotice: () => {} });
    this.db = drizzle(this.sqlc);
  }

  /** The access control's tables live in the same database. */
  accessStore(): PgAccessStore {
    return new PgAccessStore(this.db);
  }

  async migrate(): Promise<void> {
    const candidates = [path.resolve(here, '../../drizzle'), path.resolve(here, '../../../../drizzle')];
    const { existsSync } = await import('node:fs');
    const folder = process.env.MIGRATIONS_DIR ?? candidates.find((c) => existsSync(c));
    if (!folder) throw new Error('migrations folder not found');
    await migrate(this.db, { migrationsFolder: folder });
  }

  async load(): Promise<WorldState> {
    const rows = await this.db.select().from(s.world).where(sql`${s.world.id} = 1`);
    const row = rows[0];
    if (!row) {
      const world = generateWorld();
      this.markAllDirty(world);
      await this.flush(world);
      return world;
    }
    const world: WorldState = {
      day: row.day,
      timeMs: row.timeMs,
      nextId: row.nextId,
      quests: [],
      questsDay: 0,
      npcs: {},
      seasonOverride: (row.seasonOverride as WorldState['seasonOverride']) ?? null,
      terrain: row.terrain,
      drops: row.drops ?? {},
      objects: {},
      occupancy: {},
      animals: {},
      players: {},
    };
    // the family's best dungeon times (missing in saves from before them)
    if (row.sagaBest) world.sagaBest = row.sagaBest;
    const loadedObjectIds: number[] = [];
    const outOfRun: string[] = [];
    for (const o of await this.db.select().from(s.objects)) {
      world.objects[o.id] = o.data;
      loadedObjectIds.push(o.id);
    }
    for (const a of await this.db.select().from(s.animals)) world.animals[a.id] = a.data;
    for (const p of await this.db.select().from(s.players)) {
      world.players[p.id] = { ...p.data, questsDone: p.data.questsDone ?? [], stars: p.data.stars ?? 0, stats: p.data.stats ?? {}, achievements: p.data.achievements ?? [], area: p.data.area ?? 'farm', visited: p.data.visited ?? ['farm'], hearts: MAX_HEARTS, online: false, moving: false };
      delete world.players[p.id]!.riding; // horses are re-mounted after a restart
      // inside a dungeon or a run when the server stopped (neither is saved): home, in front of the arch (placed once the lobby is checked)
      if (isSagaKey(p.data.area)) {
        world.players[p.id]!.area = 'farm';
        outOfRun.push(p.id);
      }
      // old saves have no run record, newer ones may lack fields added since
      if (world.players[p.id]!.run) world.players[p.id]!.run = { ...newRunSave(), ...world.players[p.id]!.run };
      delete world.players[p.id]!.emote;
      delete world.players[p.id]!.fishing;
      // heroes from before gear: their best weapon goes from the bag into their hand
      ensureGear(world.players[p.id]!);
      // heroes from before the level rewards: everything their level has earned (and levels from the new table)
      if (ensureLevelRewards(world.players[p.id]!)) {
        this.players.add(p.id);
        this.worldDirty = true;
      }
    }
    // a lobby saved before Tinget vid Asken: laid again as the town, once (its old objects leave the database below)
    if (relayLobby(world)) console.log('laid the lobby again as Tinget vid Asken');
    else rebuildOccupancy(world);
    // Minnesstenarna show the best trophy anyone has (object changes are saved by the flush below when any changed)
    const memorials = syncMemorials(world).length > 0;
    world.areas = {};
    for (const row of await this.db.select().from(s.areas)) {
      // dungeons start over
      if (isSagaKey(row.key) || isZoneKey(row.key)) continue;
      const a = row.data;
      a.players = {};
      a.area = row.key;
      rebuildOccupancy(a);
      world.areas[row.key] = a;
    }
    if (Object.keys(world.areas).length) console.log(`loaded ${Object.keys(world.areas).length} explored areas`);
    const before = Object.keys(world.objects).length;
    if (ensureRunPlaces(world)) console.log('put the färdport and the Yggdrasil shoot on the farm');
    for (const id of outOfRun) {
      const front = archFrontOf(world);
      world.players[id]!.x = front.x * TILE + TILE / 2;
      world.players[id]!.y = front.y * TILE + TILE / 2;
    }
    // Objects removed by the repairs above must also leave the database
    for (const id of loadedObjectIds) if (!world.objects[id]) this.gone.objects.add(id);
    if (memorials || Object.keys(world.objects).length !== before || this.gone.objects.size > 0 || before === 0) {
      this.markAllDirty(world);
      await this.flush(world);
    }
    return world;
  }

  private dirtyAreas = new Set<string>();

  noteArea(key: string): void {
    if (key !== 'farm') this.dirtyAreas.add(key);
  }

  noteChanges(changes: Change[]): void {
    for (const c of changes) {
      if ('area' in c && c.area) {
        this.dirtyAreas.add(c.area);
        continue;
      }
      if (c.t === 'areaData') this.dirtyAreas.add(c.key);
      switch (c.t) {
        case 'terrain':
        case 'day':
        case 'sagaBest':
          this.worldDirty = true;
          break;
        case 'object':
          if (c.obj) this.objects.add(c.id), this.gone.objects.delete(c.id);
          else this.gone.objects.add(c.id), this.objects.delete(c.id);
          this.worldDirty = true;
          break;
        case 'animal':
          if (c.animal) this.animals.add(c.id), this.gone.animals.delete(c.id);
          else this.gone.animals.add(c.id), this.animals.delete(c.id);
          this.worldDirty = true;
          break;
        case 'player':
          // the hired companion of a run is not a character: never saved
          if (c.player?.bot) break;
          if (c.player) this.players.add(c.id), this.gone.players.delete(c.id);
          else this.gone.players.add(c.id), this.players.delete(c.id);
          this.worldDirty = true;
          break;
        case 'drop':
          this.worldDirty = true;
          break;
      }
    }
  }

  markAllDirty(world: WorldState): void {
    this.worldDirty = true;
    for (const id of Object.keys(world.objects)) this.objects.add(Number(id));
    for (const id of Object.keys(world.animals)) this.animals.add(Number(id));
    for (const [id, p] of Object.entries(world.players)) if (!p.bot) this.players.add(id);
  }

  /** Positions of animals and players change without Change records; call this every so often. */
  markMoving(world: WorldState): void {
    for (const [k, a] of Object.entries(world.areas ?? {})) if (Object.values(a.players).some((p) => p.online)) this.dirtyAreas.add(k);
    for (const id of Object.keys(world.animals)) this.animals.add(Number(id));
    for (const p of Object.values(world.players)) if (p.online && !p.bot) this.players.add(p.id);
    this.worldDirty = true;
  }

  async flush(world: WorldState): Promise<void> {
    if (this.flushing) await this.flushing;
    this.flushing = this.doFlush(world).finally(() => (this.flushing = null));
    return this.flushing;
  }

  private async doFlush(world: WorldState): Promise<void> {
    const objects = [...this.objects].filter((id) => world.objects[id]);
    const animals = [...this.animals].filter((id) => world.animals[id]);
    const players = [...this.players].filter((id) => world.players[id] && !world.players[id]!.bot);
    const gone = {
      objects: [...this.gone.objects],
      animals: [...this.gone.animals],
      players: [...this.gone.players],
    };
    const worldDirty = this.worldDirty;
    // (the dungeons and v2's zones are built anew from code: only what players own is saved)
    const areasToSave = [...this.dirtyAreas].filter((k) => !isSagaKey(k) && !isZoneKey(k));
    this.dirtyAreas.clear();
    this.objects.clear();
    this.animals.clear();
    this.players.clear();
    for (const g of Object.values(this.gone)) g.clear();
    this.worldDirty = false;
    // The rows are read from the world now, before the first await: the game keeps ticking while the transaction runs,
    // and an animal, object or player listed above can be gone by the time its batch is written (a pet sent away).
    const objectRows = objects.map((id) => {
      const o = world.objects[id]!;
      return { id, kind: o.kind, x: o.x, y: o.y, data: o };
    });
    const animalRows = animals.map((id) => ({ id, species: world.animals[id]!.species, name: world.animals[id]!.name, data: world.animals[id]! }));
    const playerRows = players.map((id) => ({ id, name: world.players[id]!.name, data: world.players[id]! }));

    try {
      await this.write(world, { worldDirty, objectRows, animalRows, playerRows, areasToSave, gone });
    } catch (e) {
      // nothing was written (one transaction): mark it all again so the next flush retries instead of losing it
      for (const id of objects) if (!this.gone.objects.has(id)) this.objects.add(id);
      for (const id of animals) if (!this.gone.animals.has(id)) this.animals.add(id);
      for (const id of players) if (!this.gone.players.has(id)) this.players.add(id);
      for (const id of gone.objects) if (!this.objects.has(id)) this.gone.objects.add(id);
      for (const id of gone.animals) if (!this.animals.has(id)) this.gone.animals.add(id);
      for (const id of gone.players) if (!this.players.has(id)) this.gone.players.add(id);
      for (const k of areasToSave) this.dirtyAreas.add(k);
      if (worldDirty) this.worldDirty = true;
      throw e;
    }
  }

  private async write(
    world: WorldState,
    b: {
      worldDirty: boolean;
      objectRows: { id: number; kind: string; x: number; y: number; data: unknown }[];
      animalRows: { id: number; species: string; name: string | undefined; data: unknown }[];
      playerRows: { id: string; name: string; data: unknown }[];
      areasToSave: string[];
      gone: { objects: number[]; animals: number[]; players: string[] };
    },
  ): Promise<void> {
    const { worldDirty, objectRows, animalRows, playerRows, areasToSave, gone } = b;
    await this.db.transaction(async (tx) => {
      if (worldDirty) {
        const row = {
          id: 1,
          day: world.day,
          timeMs: Math.floor(world.timeMs),
          nextId: world.nextId,
          seasonOverride: world.seasonOverride,
          terrain: world.terrain,
          drops: world.drops,
          sagaBest: world.sagaBest ?? null,
          updatedAt: new Date(),
        };
        await tx
          .insert(s.world)
          .values(row)
          .onConflictDoUpdate({ target: s.world.id, set: { ...row, id: undefined } });
      }
      for (const rows of chunk(objectRows, 200)) {
        await tx.insert(s.objects).values(rows as never).onConflictDoUpdate({
          target: s.objects.id,
          set: { kind: sql`excluded.kind`, x: sql`excluded.x`, y: sql`excluded.y`, data: sql`excluded.data` },
        });
      }
      for (const rows of chunk(animalRows, 200)) {
        await tx
          .insert(s.animals)
          .values(rows as never)
          .onConflictDoUpdate({ target: s.animals.id, set: { species: sql`excluded.species`, name: sql`excluded.name`, data: sql`excluded.data` } });
      }
      for (const rows of chunk(playerRows, 50)) {
        await tx
          .insert(s.players)
          .values(rows as never)
          .onConflictDoUpdate({ target: s.players.id, set: { name: sql`excluded.name`, data: sql`excluded.data` } });
      }
      for (const k of areasToSave) {
        const a = world.areas?.[k];
        if (!a) continue;
        const data = { ...a, players: {} };
        await tx
          .insert(s.areas)
          .values({ key: k, data, updatedAt: new Date() })
          .onConflictDoUpdate({ target: s.areas.key, set: { data, updatedAt: new Date() } });
      }
      if (gone.objects.length) await tx.delete(s.objects).where(inArray(s.objects.id, gone.objects));
      if (gone.animals.length) await tx.delete(s.animals).where(inArray(s.animals.id, gone.animals));
      if (gone.players.length) await tx.delete(s.players).where(inArray(s.players.id, gone.players));
    });
  }

  async close(): Promise<void> {
    await this.sqlc.end({ timeout: 5 });
  }
}

const chunk = <T>(arr: T[], n: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
};
