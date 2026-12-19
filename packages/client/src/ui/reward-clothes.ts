import { CLASSES, sagaItem, type PlayerState } from '@varldstradet/shared';

// Base garments share a shirt slot. They aren't collectible set pieces.
export function garmentSlot(id: string) {
  const d = sagaItem(id);
  if (d?.kind !== 'shirt') return;
  if (d.style === 'cloak') return 'cloak';
  if (d.style === 'chainmail') return 'shirt';
}

export function baseShirt(me: Pick<PlayerState, 'saga' | 'wardrobe'>) {
  const shirt = me.saga?.cls && CLASSES[me.saga.cls].outfit.shirt;
  return shirt && me.wardrobe.includes(shirt) ? shirt : undefined;
}
