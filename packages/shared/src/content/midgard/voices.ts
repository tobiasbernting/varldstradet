import type { ClassId, SagaQuest } from '../../saga.ts';

// One saved objective per chapter. The villager's request and the clue it uncovers
// depend on the permanent class. The same words can be reread in the archive.
type Scene = [request: string, discovery: string];
const voices: Record<string, Record<ClassId, Scene>> = {
  mg_vakten: {
    vaktare: [
      'Min lillebror har lovat att vakta tornet i natt. Han har gjort en sköld av ett grytlock. Visa hur man skyddar någon!',
      'Bucklan i locket ser ut som en liten måne. Min bror tänker behålla den.',
    ],
    helare: [
      'Tornvakten har lindat om sin tass. Ja, det är en hund! Håll ulven borta medan jag byter förband.',
      'Nu viftar han på svansen igen. Han nosar på en svart tråd som satt i tassen.',
    ],
    krigare: [
      'Min syster högg ved när hon hörde ett morrande. Kan du hålla ulven sysselsatt medan hon tar sig hem?',
      'I sista vedträet hittade hon en svart tråd. Den ringlar sig runt årsringarna.',
    ],
    magiker: [
      'En blå låga dansar mellan granarna. Ulven följer den. Ta reda på vart den vill leda oss.',
      'När ulven försvann slocknade lågan. En svart tråd låg kvar i mossan.',
    ],
  },
  mg_runan: {
    vaktare: [
      'Gravvakten bar samma sköld som din. På insidan finns ett löfte. Vad lovade vakten att skydda?',
      '”Jag vaktar den som sover.” Då kanske krigaren försökte hålla något inne.',
    ],
    helare: [
      'Stenens mossa vissnar varje gång krigaren drar sitt svärd. Kan ljuset nå ner till rötterna igen?',
      'Ett grönt skott! Det böjer sig mot brunnen fast solen står i söder.',
    ],
    krigare: [
      'En smed gömde ett meddelande i svärdets klang. Lyssna noga när stål möter stål.',
      'Tre slag och en paus. Just så knackade min farmor på dörren när jag var liten.',
    ],
    magiker: ['På byns sten går runorna medsols. Hur går de på krigarens sköld?', 'Motsols! Läs dem baklänges så står det ”brunnen”.'],
  },
};

export function villageStory(q: SagaQuest, cls?: ClassId): SagaQuest {
  const scene = cls && voices[q.id]?.[cls];
  return scene ? { ...q, tell: [scene[0]], done: [scene[1]] } : q;
}
