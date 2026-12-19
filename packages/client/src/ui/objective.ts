// The one objective shown at the top left of Gården (plan 5.4): a short line for the chip, and whether it is time to go to the arch.
// Pure: it reads the player's saga progress and returns words, so the chip (ui/saga.ts), the arrow (ui/hud.ts) and the tests agree.
import {
  DRAUGKRYPTAN_DOOR,
  GARDEN_T,
  NPCS,
  SPAWN,
  VOLVA_SPOT,
  SAGA_CHAPTERS,
  SAGA_QUESTS,
  T,
  TILE,
  VOLVA_ID,
  chapterDone,
  fmt,
  isZoneKey,
  sagaQuest,
  questState,
  readProgress,
  zoneKey,
  zoneName,
  type PlayerState,
  type WorldState,
} from '@varldstradet/shared';

import { fixedCrypt } from './astra/crypt.ts';
import { destination, pinned, track } from './astra/trail.ts';
export interface Objective {
  /** ❗ something to do, 🎯 something being done, ✅ finished, 📖 nothing in particular. */
  icon: string;
  /** One short line (the chip ellipsises it on a narrow screen). */
  text: string;
  /** What the step is: talk to Völvan, go through the arch (start a run), a task in the world, or a villager's quest. */
  kind: 'volva' | 'run' | 'task' | 'quest' | 'none';
  /** Where to go, in Gården's world pixels, and what to call it on the arrow. Missing when the step has no one place (the arrow stays away). */
  target?: { x: number; y: number; name: string };
}

const tileCentre = (tx: number, ty: number): { x: number; y: number } => ({ x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE });
/** Völvan where she stands now when the world says so (she walks), else her spot on Völvans holme. */
const volva = (world?: WorldState): Objective['target'] => {
  const at = world?.npcs?.[VOLVA_ID] ?? tileCentre(VOLVA_SPOT.x, VOLVA_SPOT.y);
  return { x: at.x, y: at.y, name: NPCS[VOLVA_ID]?.name ?? GARDEN_T.objVolva };
};
/** The arch: a 3 by 2 object, its middle. */
const arch = (world?: WorldState): Objective['target'] => {
  const at = (world && Object.values(world.objects).find((o) => o.kind === 'fardport')) ?? SPAWN;
  return { x: (at.x + 1.5) * TILE, y: (at.y + 1) * TILE, name: GARDEN_T.archWord };
};

/** The next thing to do in the saga, in one line. `world` (the town as the client sees it) places Völvan and the arch where they are. */
export function currentObjective(me: PlayerState | undefined, world?: WorldState): Objective {
  if (!me) return { icon: '📖', text: T.sagaJournalTab.replace(/^\S+\s/, ''), kind: 'none' };
  const crypt = fixedCrypt(me, world);
  if (crypt) {
    const exit = { ...tileCentre(crypt.exit.x, crypt.exit.y), name: 'Ut till Midgård' };
    const quests = SAGA_QUESTS.filter(q => q.zone === 'midgard');
    const pin = sagaQuest(pinned(me.id));
    if (pin && questState(me, pin) === 'done') track(me.id);
    const q = pin && quests.includes(pin) && ['active', 'ready'].includes(questState(me, pin)) ? pin
      : quests.find(q => questState(me, q) === 'ready')
        ?? quests.find(q => q.id === 'mg_doda' && questState(me, q) === 'active')
        ?? quests.find(q => questState(me, q) === 'active');
    if (!q) return { icon: '📖', kind: 'none', text: 'Utforska Draugkryptan' };
    const goal = destination(me, q);
    if (questState(me, q) === 'ready') {
      const name = NPCS[q.npc]?.name.split(' ')[0] ?? q.npc;
      return { ...goal, text: 'Gå ut ur kryptan och prata med ' + name, target: exit };
    }
    // A hunt in the crypt has no single target. Never project a realm camp here.
    return { ...goal, target: q.id === 'mg_doda' ? undefined : exit };
  }
  // v2: out in a zone, its quests come first: one to hand in, else one being done, else someone who has one to give
  if (isZoneKey(me.area)) {
    const here = SAGA_QUESTS.filter((q) => q.zone && zoneKey(q.zone) === me.area);
    const giver = (id: string): Objective['target'] => {
      const n = NPCS[id];
      const at = world?.npcs?.[id] ?? (n ? tileCentre(n.x, n.y) : undefined);
      return n && at ? { x: at.x, y: at.y, name: n.name } : undefined;
    };
    const pin = sagaQuest(pinned(me.id));
    if (pin) {
      const state = questState(me, pin);
      if (state === 'done') track(me.id);
      if (here.includes(pin) && (state === 'active' || state === 'ready')) return destination(me, pin);
    }
    const ready = here.find((q) => questState(me, q) === 'ready');
    if (ready) return { icon: '❗', text: fmt(GARDEN_T.objHandIn, { npc: NPCS[ready.npc]?.name ?? ready.npc }), kind: 'quest', target: giver(ready.npc) };
    const active = here.find((q) => questState(me, q) === 'active');
    if (active) return destination(me, active);
    if (me.area === 'zone:midgard' && readProgress(me).done.includes('mg_dorr') && !readProgress(me).cleared.includes('draug')) {
      const { x, y } = DRAUGKRYPTAN_DOOR;
      return { icon: '🎯', text: 'Följ stigen mot Draugkryptan i nordväst', kind: 'quest', target: { ...tileCentre(x, y), name: 'Draugkryptan' } };
    }
    // A Midgård quest can be the default objective even without a local pin.
    if (me.area === 'zone:jotunheim') {
      const across = SAGA_QUESTS.some((q) => {
        if (q.zone !== 'midgard') return false;
        const state = questState(me, q);
        return state === 'active' || state === 'ready';
      });
      if (across) {
        const pass = Object.values(world?.objects ?? {}).find((o) => o.kind === 'zone_pass');
        return { icon: '🎯', text: 'Följ passet västerut till Midgård', kind: 'quest', target: pass && { ...tileCentre(pass.x, pass.y), name: 'Midgård' } };
      }
    }
    const offer = here.find((q) => questState(me, q) === 'offer');
    if (offer) return { icon: '❗', text: fmt(GARDEN_T.objTalkTo, { npc: NPCS[offer.npc]?.name ?? offer.npc }), kind: 'quest', target: giver(offer.npc) };
    // Never project town landmarks onto a realm map.
    return { icon: '📖', text: `Utforska ${zoneName(me.area!) ?? 'området'}`, kind: 'none' };
  }
  const prog = readProgress(me);
  const ch = SAGA_CHAPTERS[prog.chapter];
  if (ch) {
    if (!prog.heard) return { icon: '❗', text: GARDEN_T.objVolva, kind: 'volva', target: volva(world) };
    if (chapterDone(prog)) return { icon: '❗', text: GARDEN_T.objVolvaBack, kind: 'volva', target: volva(world) };
    // a chapter with a dungeon is done by a run through the arch; one with a task out in the world is fought in hero mode
    if (ch.dungeon && !ch.field) return { icon: '🎯', text: GARDEN_T.objRun, kind: 'run', target: arch(world) };
    return { icon: '🎯', text: ch.goal, kind: 'task' };
  }
  // the story is told: a villager's quest, the one to hand in first
  let active: Objective | null = null;
  for (const q of SAGA_QUESTS) {
    const st = questState(me, q);
    if (st === 'ready') {
      const npc = NPCS[q.npc];
      // (a villager who lives in another place than Gården has no spot on this map to point to)
      const here = npc && (npc.area ?? 'farm') === 'farm';
      return { icon: '❗', text: fmt(GARDEN_T.objHandIn, { npc: npc?.name ?? q.npc }), kind: 'quest', ...(here ? { target: { ...tileCentre(npc.x, npc.y), name: npc.name } } : {}) };
    }
    if (st === 'active' && !active) active = { icon: '🎯', text: q.title, kind: 'quest' };
  }
  return active ?? { icon: '📖', text: T.sagaJournalTab.replace(/^\S+\s/, ''), kind: 'none' };
}
