// The shared HUD owns actions, labels and cooldowns. A client may supply high-resolution icons.
export const spellPictures = new Map<string, string>();

export function spellPicture(id: string) {
  const url = spellPictures.get(id);
  if (!url) return;
  const image = new Image();
  image.src = url;
  image.alt = '';
  image.className = 'spell-illustration';
  image.style.imageRendering = 'auto';
  image.style.objectFit = 'contain';
  return image;
}
