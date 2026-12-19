import { villageStory } from '../../../../shared/src/content/midgard/voices.ts';
import { NPCS, TILE, YLVA_NET, questState, questCount, type PlayerState, type SagaQuest } from '@varldstradet/shared';
import { lessons } from '../../../../shared/src/content/midgard/index.ts';

const cache = new Map<string, string>();
function read(key: string) {
  if (!cache.has(key)) {
    try {
      cache.set(key, localStorage.getItem(key) ?? '');
    } catch {
      cache.set(key, '');
    }
  }
  return cache.get(key)!;
}
function save(key: string, value: string) {
  cache.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Session only on restricted tablets. */
  }
}
const key = (id: string) => 'varldstradet.trail.' + id;
export const pinned = (id: string) => read(key(id));
export function track(id: string, q?: SagaQuest) {
  save(key(id), q?.id ?? '');
  save(key(id) + '.line', '');
}
export const lastLine = (id: string) => pinned(id) && read(key(id) + '.line');
export const miniOn = () => read('varldstradet.minimap') !== '0';
export function toggleMini() {
  save('varldstradet.minimap', miniOn() ? '0' : '1');
}
export const lesson = (me: PlayerState, q: SagaQuest) => (me.saga?.cls ? lessons[q.id]?.[me.saga.cls] : undefined);

// Camp centres in zones.ts, not exact spawn positions. The rescue has its own net.
function camp(q: SagaQuest): [number, number] {
  if (q.id === 'mg_natet') return [YLVA_NET.x, YLVA_NET.y];
  if (q.id === 'mg_passet') return [130, 40];
  if (q.id === 'mg_korpen') return [72, 92];
  switch (q.from?.[0] ?? q.target) {
    case 'ulv':
      return [86, 38];
    case 'jattekrabba':
      return [62, 13];
    case 'gravrotta':
      return [30, 24];
    default:
      return [34, 38];
  }
}
export function destination(me: PlayerState, q: SagaQuest) {
  const npc = NPCS[q.npc]!;
  const active = questState(me, q) === 'active';
  const [x, y] = active ? camp(q) : [npc.x, npc.y];
  const text = active ? `${q.goal} (${questCount(me, q)}/${q.count})` : `Prata med ${npc.name}`;
  if (pinned(me.id) === q.id && lastLine(me.id) !== text) save(key(me.id) + '.line', text);
  return {
    text,
    target: { x: (x + 0.5) * TILE, y: (y + 0.5) * TILE, name: active ? q.title : npc.name },
    kind: 'quest' as const,
    icon: active ? '🎯' : '❗',
  };
}
export { villageStory };
