// The one objective shown at the top left of Gården (plan 5.4): a short line for the chip, and whether it is time to go to the arch.
// Pure: it reads the player's saga progress and returns words, so the chip (ui/saga.ts), the arrow (ui/hud.ts) and the tests agree.
import { GARDEN_T, LOBBY, NPCS, SAGA_CHAPTERS, SAGA_QUESTS, T, TILE, VOLVA_ID, chapterDone, fmt, questState, readProgress, type PlayerState, type WorldState } from '@varldstradet/shared';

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
/** Völvan where she stands now when the world says so (she walks, and the town greybox puts her elsewhere), else her spot in Gården. */
const volva = (world?: WorldState): Objective['target'] => {
  const at = world?.npcs?.[VOLVA_ID] ?? tileCentre(LOBBY.volva.x, LOBBY.volva.y);
  return { x: at.x, y: at.y, name: NPCS[VOLVA_ID]?.name ?? GARDEN_T.objVolva };
};
/** The arch: a 3 by 2 object, its middle. */
const arch = (world?: WorldState): Objective['target'] => {
  const at = (world && Object.values(world.objects).find((o) => o.kind === 'fardport')) ?? LOBBY.arch;
  return { x: (at.x + 1.5) * TILE, y: (at.y + 1) * TILE, name: GARDEN_T.archWord };
};

/** The next thing to do in the saga, in one line. `world` (Gården as the client sees it) places Völvan and the arch where they are. */
export function currentObjective(me: PlayerState | undefined, world?: WorldState): Objective {
  if (!me) return { icon: '📖', text: T.sagaJournalTab.replace(/^\S+\s/, ''), kind: 'none' };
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
