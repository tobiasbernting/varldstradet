// Species IDs from the server map to an idle sprite, world height and optional step.
import type frames from '../clientljs/src/illustrated/frames.json';
type Name = keyof typeof frames;
export const animals: Record<string, [Name, number, Name?]> = {
  skelett: ['skeleton', 30, 'skeletonStep'],
  gravljus: ['wisp', 21, 'wispStep'],
  fladdermoss: ['bat', 18, 'batStep'],
  rostdraug: ['rust', 32, 'rustStep'],
  gravvaktare: ['keeper', 40, 'keeperStep'],
  pet_korp: ['raven', 16, 'ravenStep'],
  dog: ['hund', 17],
  cat: ['katt', 16],
  wolf: ['varg', 21],
  pet_wolf: ['varg', 21],
  pet_goat: ['goat', 17],

  gravrotta: ['rat', 16],
  sjodraug: ['sjodraug', 30],
  draugbage: ['draugbage', 30],
  draugkung: ['draugkung', 48],
  hund: ['hund', 17],
  katt: ['katt', 16],
  korp: ['korp', 16],
  varg: ['varg', 21],
};
