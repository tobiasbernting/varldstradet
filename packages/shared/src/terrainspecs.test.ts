// The chapters' terrain options against the art (plans/06-dungeon-layouts.md PR 4): every blocker a spec stands in a room must be
// drawn, under the name in the kit handoff's inventory (plans/06-kits-handoff.md). The art draws on a canvas, so it is read as source:
// an object is drawn when an art module registers it with `set('<kind>', ...)`.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { OBJECTS } from './data.ts';
import { TERRAIN_OPTIONS, blockerKinds, specReady } from './terrainspecs.ts';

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
