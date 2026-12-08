// A theme is a folder under public/themes/<name>/ with a theme.json. See README "Themes".

type SpriteSpec = string | { src: string; frames?: number; fps?: number };

interface ThemeManifest {
  name: string;
  tileSize: number;
  css?: string;
  playerColors: string[];
  sprites: Record<string, SpriteSpec>;
}

interface Sprite {
  image: HTMLImageElement;
  frames: number;
  fps: number;
}

export interface Theme {
  tileSize: number;
  playerColors: string[];
  sprites: Map<string, Sprite>;
}

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${src}`));
    image.src = src;
  });

export const loadTheme = async (name: string): Promise<Theme> => {
  const base = `${import.meta.env.BASE_URL}themes/${name}/`;
  const response = await fetch(`${base}theme.json`);
  if (!response.ok) throw new Error(`Theme "${name}" not found`);
  const manifest = (await response.json()) as ThemeManifest;

  if (manifest.css) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = base + manifest.css;
    document.head.append(link);
  }

  const sprites = new Map<string, Sprite>();
  await Promise.all(
    Object.entries(manifest.sprites).map(async ([key, spec]) => {
      const { src, frames = 1, fps = 8 } = typeof spec === "string" ? { src: spec } : spec;
      try {
        sprites.set(key, { image: await loadImage(base + src), frames, fps });
      } catch (error) {
        console.warn(error);
      }
    }),
  );

  return { tileSize: manifest.tileSize, playerColors: manifest.playerColors, sprites };
};

// Draws the first sprite in `keys` the theme has, so themes can be as detailed as they like
// (e.g. "player.1.left" before "player.1"). Returns false when the theme has none of them.
export const drawSprite = (
  ctx: CanvasRenderingContext2D,
  theme: Theme,
  keys: string[],
  x: number,
  y: number,
  size: number,
  time: number,
  animate = true,
): boolean => {
  for (const key of keys) {
    const sprite = theme.sprites.get(key);
    if (!sprite) continue;
    const frameWidth = sprite.image.naturalWidth / sprite.frames;
    const frame = animate ? Math.floor(time * sprite.fps) % sprite.frames : 0;
    ctx.drawImage(
      sprite.image,
      frame * frameWidth,
      0,
      frameWidth,
      sprite.image.naturalHeight,
      x,
      y,
      size,
      size,
    );
    return true;
  }
  return false;
};
