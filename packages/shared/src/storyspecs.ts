// What each chapter's Story roll means (plans/06-dungeon-layouts.md 6.5): the three options of a chapter, in the order of the roll,
// are always a camp, a guard and an aftermath; a chapter differs in the words (`STORY_NAMES` in sv.ts) and, once its kit has them, in
// the look of its props. Surts smedja has its own props already (`dungeonterrain.ts`); every other chapter uses the generic ones
// (`dungeonkit.ts`) until its kit PR draws its own.
import type { DungeonId } from './saga.ts';
import { STORY_NAMES } from './sv.ts';
import type { StoryPropKind, StoryRule } from './storyengine.ts';

export type PropKit = 'generic' | 'surt';

export interface StorySpec {
  option: 0 | 1 | 2;
  rule: StoryRule;
  /** The Swedish name (`STORY_NAMES`). */
  name: string;
  /** Which art kit draws the props. */
  kit: PropKit;
}

const RULES: readonly StoryRule[] = ['camp', 'guard', 'aftermath'];
/** Chapters that already have their own story props. */
const OWN_PROPS: ReadonlySet<DungeonId> = new Set<DungeonId>(['surt']);

export function storySpec(dungeon: DungeonId, option: 0 | 1 | 2): StorySpec {
  return { option, rule: RULES[option]!, name: STORY_NAMES[dungeon]![option]!, kit: OWN_PROPS.has(dungeon) ? 'surt' : 'generic' };
}
export const storySpecs = (dungeon: DungeonId): [StorySpec, StorySpec, StorySpec] => [storySpec(dungeon, 0), storySpec(dungeon, 1), storySpec(dungeon, 2)];

/** The art key of a story prop in a kit (`packages/art`), with the number of looks it has (the client picks `variant % looks`). */
export function storyPropArt(kit: PropKit, kind: StoryPropKind): { key: string; looks: number } {
  const suffix = kit === 'surt' && kind !== 'survivor' ? '_surt' : '';
  const looks = kind === 'wreck' ? 3 : kind === 'fire' || kind === 'survivor' ? 2 : 1;
  return { key: `prop_${kind}${suffix}`, looks };
}
