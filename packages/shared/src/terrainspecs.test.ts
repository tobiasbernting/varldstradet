// The chapters' terrain options against the art (plans/06-dungeon-layouts.md PR 4): every blocker a spec stands in a room must be
// drawn, under the name in the kit handoff's inventory (plans/06-kits-handoff.md). The art draws on a canvas, so it is read as source:
// an object is drawn when an art module registers it with `set('<kind>', ...)`.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { OBJECTS } from './data.ts';
import { TERRAIN_OPTIONS, blockerKinds, specReady } from './terrainspecs.ts';
import { DUNGEON_IDS } from './saga.ts';
import { KITS } from './kits.ts';
import { storyPropArt, storySpec } from './storyspecs.ts';

const ART = join(import.meta.dirname, '../../art/src');
const sources = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sources(join(dir, e.name)) : e.name.endsWith('.ts') ? [join(dir, e.name)] : []));
const drawn = new Set(sources(ART).flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/\bset\(\s*'([a-z0-9_]+)'/g)].map((m) => m[1]!)));

describe('terrain specs: blockers', () => {
  const specs = Object.values(TERRAIN_OPTIONS).flat();

  it.each(specs.filter((s) => blockerKinds(s).length).map((s) => [s.id, s] as const))('%s stands only blockers the art draws', (_id, spec) => {
    for (const kind of blockerKinds(spec)) expect(drawn.has(kind), `${spec.id}: ${kind} has no art`).toBe(true);
  });

  it('every blocker is named as in the inventory: blocker_*, vent_surt, or a saga object', () => {
    for (const kind of specs.flatMap(blockerKinds)) expect(kind).toMatch(/^(blocker_[a-z]+|vent_surt|saga_icecrystal|saga_gravestone)$/);
  });

  it("Surts smedja's three options are ready: their blockers are objects of the game", () => {
    for (const spec of TERRAIN_OPTIONS.surt) expect(specReady(spec), spec.id).toBe(true);
    for (const spec of TERRAIN_OPTIONS.surt) for (const kind of blockerKinds(spec)) expect(OBJECTS[kind]!.solid, kind).toBe(true);
  });
});

describe('chapter kits (plan 6.5): what each kit names is registered and drawn', () => {
  // (the story props of Phase A are drawn through `storyProps(set, id, ...)` in kits/common.ts, so their keys are made, not written out)
  const madeProps = new Set(sources(join(ART, 'kits')).flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/storyProps\(\s*set,\s*'([a-z]+)'/g)].map((m) => m[1]!)));
  it.each(DUNGEON_IDS)('%s', (id) => {
    const kit = KITS[id];
    expect(kit.terrain).toEqual(TERRAIN_OPTIONS[id].map((s) => s.id));
    for (const s of TERRAIN_OPTIONS[id]) expect(specReady(s), `${s.id}: its blockers are registered`).toBe(true);
    expect(kit.landmarks).toHaveLength(2);
    for (const l of kit.landmarks) {
      expect(OBJECTS[l], `${l} is registered`).toBeDefined();
      expect(drawn.has(l), `${l} has art`).toBe(true);
    }
    for (const kind of ['fire', 'barricade', 'wreck'] as const) {
      const { key } = storyPropArt(storySpec(id, 0).kit, kind);
      expect(OBJECTS[key], `${key} is registered`).toBeDefined();
      expect(drawn.has(key) || madeProps.has(id), `${key} has art`).toBe(true);
    }
  });
});
