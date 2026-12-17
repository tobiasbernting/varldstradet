// The one objective shown at the top left of Gården (plan 5.4): a short line for the chip, and whether it is time to go to the arch.
// Pure: it reads the player's saga progress and returns words, so the chip (ui/saga.ts), the arrow (ui/hud.ts) and the tests agree.
import { GARDEN_T, NPCS, SAGA_CHAPTERS, SAGA_QUESTS, T, chapterDone, fmt, questState, readProgress, type PlayerState } from '@varldstradet/shared';

export interface Objective {
  /** ❗ something to do, 🎯 something being done, ✅ finished, 📖 nothing in particular. */
  icon: string;
  /** One short line (the chip ellipsises it on a narrow screen). */
  text: string;
  /** What the step is: talk to Völvan, go through the arch (start a run), a task in the world, or a villager's quest. */
  kind: 'volva' | 'run' | 'task' | 'quest' | 'none';
}

/** The next thing to do in the saga, in one line. */
export function currentObjective(me: PlayerState | undefined): Objective {
  if (!me) return { icon: '📖', text: T.sagaJournalTab.replace(/^\S+\s/, ''), kind: 'none' };
  const prog = readProgress(me);
  const ch = SAGA_CHAPTERS[prog.chapter];
  if (ch) {
    if (!prog.heard) return { icon: '❗', text: GARDEN_T.objVolva, kind: 'volva' };
    if (chapterDone(prog)) return { icon: '❗', text: GARDEN_T.objVolvaBack, kind: 'volva' };
    // a chapter with a dungeon is done by a run through the arch; one with a task out in the world is fought in hero mode
    if (ch.dungeon && !ch.field) return { icon: '🎯', text: GARDEN_T.objRun, kind: 'run' };
    return { icon: '🎯', text: ch.goal, kind: 'task' };
  }
  // the story is told: a villager's quest, the one to hand in first
  let active: Objective | null = null;
  for (const q of SAGA_QUESTS) {
    const st = questState(me, q);
    if (st === 'ready') return { icon: '❗', text: fmt(GARDEN_T.objHandIn, { npc: NPCS[q.npc]?.name ?? q.npc }), kind: 'quest' };
    if (st === 'active' && !active) active = { icon: '🎯', text: q.title, kind: 'quest' };
  }
  return active ?? { icon: '📖', text: T.sagaJournalTab.replace(/^\S+\s/, ''), kind: 'none' };
}
