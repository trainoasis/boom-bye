// A theme is a folder under public/themes/<id>/ with a theme.json. See README "Themes".

import type { ThemeId } from "../net/protocol.ts";
import type { WalkSound } from "./sound.ts";

type SpriteSpec = string | { src: string; frames?: number; fps?: number };

export type EffectKind = "blood" | "tear" | "dust";

// How players move on screen: walking waddle, or hovering (floating, no steps or dust).
export type Motion = "walk" | "hover";

interface ThemeManifest {
  name: string;
  tileSize: number;
  css?: string;
  playerColors: string[];
  effects?: Partial<Record<EffectKind, string>>;
  sounds?: { walk?: WalkSound };
  motion?: Motion;
  // A list of specs gives variants; the board picks one per tile, so repeated tiles differ.
  sprites: Record<string, SpriteSpec | SpriteSpec[]>;
}

interface Sprite {
  image: HTMLImageElement;
  frames: number;
  fps: number;
}

export interface Theme {
  id: ThemeId;
  name: string;
  tileSize: number;
  playerColors: string[];
  effectColors: Record<EffectKind, string>;
  walkSound: WalkSound | null;
  motion: Motion;
  cssHref: string | null;
  sprites: Map<string, Sprite[]>;
}

const DEFAULT_EFFECT_COLORS: Record<EffectKind, string> = {
  blood: "#b3121b",
  tear: "#6ec6ff",
  dust: "#d8c7a3",
};

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${src}`));
    image.src = src;
  });

export const loadTheme = async (id: ThemeId): Promise<Theme> => {
  const base = `${import.meta.env.BASE_URL}themes/${id}/`;
  const response = await fetch(`${base}theme.json`);
  if (!response.ok) throw new Error(`Theme "${id}" not found`);
  const manifest = (await response.json()) as ThemeManifest;

  const loadSprite = async (spec: SpriteSpec): Promise<Sprite | null> => {
    const { src, frames = 1, fps = 8 } = typeof spec === "string" ? { src: spec } : spec;
    try {
      return { image: await loadImage(base + src), frames, fps };
    } catch (error) {
      console.warn(error);
      return null;
    }
  };
  const sprites = new Map<string, Sprite[]>();
  await Promise.all(
    Object.entries(manifest.sprites).map(async ([key, spec]) => {
      const loaded = await Promise.all((Array.isArray(spec) ? spec : [spec]).map(loadSprite));
      const variants = loaded.filter((sprite) => sprite !== null);
      if (variants.length > 0) sprites.set(key, variants);
    }),
  );

  return {
    id,
    name: manifest.name,
    tileSize: manifest.tileSize,
    playerColors: manifest.playerColors,
    effectColors: { ...DEFAULT_EFFECT_COLORS, ...manifest.effects },
    walkSound: manifest.sounds?.walk ?? null,
    motion: manifest.motion ?? "walk",
    cssHref: manifest.css ? base + manifest.css : null,
    sprites,
  };
};

// The menu and lobby keep the plain base look; a theme's CSS is only used during a game.
export const clearThemeStyles = () => document.getElementById("theme-css")?.remove();

export const applyThemeStyles = (theme: Theme) => {
  let link = document.getElementById("theme-css") as HTMLLinkElement | null;
  if (!theme.cssHref) {
    link?.remove();
    return;
  }
  if (!link) {
    link = document.createElement("link");
    link.id = "theme-css";
    link.rel = "stylesheet";
    document.head.append(link);
  }
  link.href = theme.cssHref;
};

export const spriteUrl = (theme: Theme, key: string) => theme.sprites.get(key)?.[0]?.image.src ?? null;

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
  variant = 0,
): boolean => {
  for (const key of keys) {
    const variants = theme.sprites.get(key);
    if (!variants) continue;
    const sprite = variants[variant % variants.length];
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
