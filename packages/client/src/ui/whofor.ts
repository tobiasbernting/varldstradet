// The "who is it for" tag (plan 5.2): every runa, ware and Händelse choice says whom it helps, in a word and a small picture,
// so it is readable without colour. Three answers: Dig (only you), Hela laget (everyone in the party) and Lagets silver (it is
// paid from, or pays into, the shared purse "Färdkassan", DESIGN.md 3.4). Rules come from the data, never invented here:
// a personal runa, a läkedryck and skärpa are yours; a party runa and a Sagoande are the whole party's (DESIGN.md 3.1, 3.4).
import { RUN_UI, type EventOutcome } from '@varldstradet/shared';
import { h } from './dom.ts';
import './whofor.css';

export type Who = 'dig' | 'laget' | 'silver';

/** What the Köpman sells; `runa` is one of my own, `party` the one for everyone. */
export type WareKind = 'runa' | 'party' | 'potion' | 'spirit' | 'sharpen';

export const WHO_ICON: Record<Who, string> = { dig: '👤', laget: '👪', silver: '🪙' };
export const WHO_WORD: Record<Who, string> = { dig: RUN_UI.whoYou, laget: RUN_UI.whoTeam, silver: RUN_UI.whoSilver };
export const WHO_TEXT: Record<Who, string> = { dig: RUN_UI.whoYouText, laget: RUN_UI.whoTeamText, silver: RUN_UI.whoSilverText };

/** A runa in an offer, in the shop or in a list: a party runa helps everyone, any other is mine. */
export const whoOfRuna = (party: boolean | undefined): Who => (party ? 'laget' : 'dig');

/** A ware of the Köpman. The potion goes to my bag and skärpa to one of my runor; the Sagoande revives everyone. */
export function whoOfWare(kind: WareKind): Who {
  return kind === 'party' || kind === 'spirit' ? 'laget' : 'dig';
}

/**
 * A Händelse choice, from what it does (events.ts). The whole party is helped by a party runa, a blessing, healing and a
 * Sagoande; potions, skärpa and cards are each hero's own; silver alone goes into the shared purse. A choice that does
 * nothing (or only starts a fight with no other gain) has no tag, except the fight, which the party does together.
 */
export function whoOfEvent(outcome: readonly EventOutcome[]): Who | null {
  if (outcome.some((o) => 'party' in o || 'effect' in o || 'heal' in o || 'spirit' in o || 'ambush' in o)) return 'laget';
  if (outcome.some((o) => 'potions' in o || 'sharpen' in o || 'cards' in o)) return 'dig';
  if (outcome.some((o) => 'silver' in o)) return 'silver';
  return null;
}

/** The tag itself: a picture and the word. The picture is hidden from screen readers, the word is not. */
export function whoForTag(who: Who): HTMLElement {
  return h('span', { class: `whofor whofor-${who}`, title: WHO_TEXT[who] }, h('span', { class: 'wf-ic', 'aria-hidden': 'true' }, WHO_ICON[who]), h('span', { class: 'wf-word' }, WHO_WORD[who]));
}
