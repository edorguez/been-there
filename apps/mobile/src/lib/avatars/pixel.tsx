import React from 'react';
import { G, Rect } from 'react-native-svg';

export function shade(hex: string, t: number) {
  const n = parseInt(hex.slice(1, 7), 16);
  if (Number.isNaN(n)) return hex;
  const to = t < 0 ? 0 : 255;
  const k = Math.abs(t);
  const ch = (c: number) => Math.round(c + (to - c) * k).toString(16).padStart(2, '0');
  return `#${ch((n >> 16) & 255)}${ch((n >> 8) & 255)}${ch(n & 255)}`;
}

/**
 * 24×24 pixel characters. A character is painted into a colour grid layer by layer, lit from the
 * top-left (lighter top edges, darker bottom-right edges), outlined like 16-bit sprites, then drawn
 * as merged horizontal runs so a full sprite is only ~100 rects.
 */

export type PixelHair = 'bald' | 'short' | 'long' | 'spiky' | 'afro' | 'bun' | 'ponytail' | 'mohawk' | 'bob' | 'pigtails' | 'curly' | 'sidecut';
export type PixelOutfit = 'tee' | 'hoodie' | 'collar' | 'stripe' | 'overalls' | 'suit' | 'armor';
export type PixelExtra = 'glasses' | 'sunglasses' | 'cap' | 'beanie' | 'headphones' | 'earrings' | 'blush' | 'beard' | 'mustache' | 'bandage' | 'crown' | 'visor';

export interface PixelSpec {
  skin: string;
  hair: string;
  hairStyle: PixelHair;
  eyes: 'dot' | 'happy' | 'wide' | 'wink' | 'angry' | 'closed';
  mouth: 'smile' | 'grin' | 'flat' | 'o' | 'fang';
  outfit: PixelOutfit;
  cloth: string;
  cloth2: string;
  extras?: PixelExtra[];
  accent?: string;
}

const N = 24;
const OUTLINE = '#1c1726';
type Grid = (string | null)[][];

function paint(spec: PixelSpec): Grid {
  const g: Grid = Array.from({ length: N }, () => Array<string | null>(N).fill(null));
  const set = (x: number, y: number, c: string) => {
    const row = g[y];
    if (row && x >= 0 && x < N) row[x] = c;
  };
  const box = (x0: number, y0: number, x1: number, y1: number, c: string) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, c);
  };
  const { skin, hair, cloth, cloth2 } = spec;
  const acc = spec.accent ?? '#ff5d73';
  const extras = new Set(spec.extras ?? []);
  const hat = extras.has('cap') || extras.has('beanie') || extras.has('crown');

  // Hair behind the head.
  switch (spec.hairStyle) {
    case 'long':
      box(5, 6, 7, 19, hair);
      box(16, 6, 18, 19, hair);
      break;
    case 'bob':
      box(5, 5, 7, 15, hair);
      box(16, 5, 18, 15, hair);
      break;
    case 'afro':
      box(5, 1, 18, 9, hair);
      box(4, 3, 19, 12, hair);
      box(7, 0, 16, 1, hair);
      break;
    case 'bun':
      box(10, 0, 13, 2, hair);
      box(9, 1, 14, 1, hair);
      break;
    case 'ponytail':
      box(17, 6, 19, 9, hair);
      box(18, 10, 20, 15, hair);
      break;
    case 'pigtails':
      box(3, 8, 5, 13, hair);
      box(18, 8, 20, 13, hair);
      set(6, 9, acc);
      set(17, 9, acc);
      break;
    default:
      break;
  }

  // Body.
  box(6, 18, 17, 18, cloth);
  box(4, 19, 19, 19, cloth);
  box(3, 20, 20, 23, cloth);
  switch (spec.outfit) {
    case 'tee':
      box(10, 18, 13, 18, skin);
      box(11, 19, 12, 19, skin);
      break;
    case 'hoodie':
      box(7, 17, 16, 18, shade(cloth, -0.2));
      box(10, 18, 13, 18, skin);
      set(10, 20, cloth2);
      set(10, 21, cloth2);
      set(13, 20, cloth2);
      set(13, 21, cloth2);
      box(8, 22, 15, 23, shade(cloth, -0.12));
      break;
    case 'collar':
      box(10, 18, 13, 18, skin);
      set(9, 18, cloth2);
      set(9, 19, cloth2);
      set(10, 19, cloth2);
      set(14, 18, cloth2);
      set(14, 19, cloth2);
      set(13, 19, cloth2);
      set(11, 21, shade(cloth, -0.35));
      set(11, 23, shade(cloth, -0.35));
      break;
    case 'stripe':
      box(10, 18, 13, 18, skin);
      box(3, 21, 20, 21, cloth2);
      box(3, 23, 20, 23, cloth2);
      break;
    case 'overalls':
      box(10, 18, 13, 18, skin);
      box(8, 21, 15, 23, cloth2);
      box(7, 19, 7, 20, cloth2);
      box(16, 19, 16, 20, cloth2);
      set(8, 21, '#f5c542');
      set(15, 21, '#f5c542');
      break;
    case 'suit':
      box(10, 18, 13, 23, cloth2);
      box(11, 19, 12, 22, acc);
      set(9, 18, cloth2);
      set(14, 18, cloth2);
      break;
    case 'armor':
      box(3, 20, 20, 20, shade(cloth, 0.25));
      box(10, 19, 13, 23, cloth2);
      box(11, 21, 12, 21, acc);
      break;
  }

  // Neck, ears, face.
  box(10, 16, 13, 17, shade(skin, -0.12));
  box(6, 10, 6, 11, skin);
  box(17, 10, 17, 11, skin);
  box(7, 6, 16, 15, skin);
  for (const [x, y] of [[7, 6], [16, 6], [7, 15], [16, 15]] as const) {
    const row = g[y];
    if (row) row[x] = null;
  }

  // Facial hair sits on the skin, under the features.
  if (extras.has('beard')) {
    box(7, 12, 7, 15, hair);
    box(16, 12, 16, 15, hair);
    box(8, 14, 15, 16, hair);
    box(9, 16, 14, 16, hair);
  }

  // Hair in front.
  if (!hat) {
    switch (spec.hairStyle) {
      case 'bald':
        break;
      case 'mohawk':
        box(7, 5, 16, 6, shade(hair, -0.25));
        box(10, 0, 13, 6, hair);
        break;
      case 'sidecut':
        box(7, 4, 16, 6, hair);
        box(9, 3, 16, 3, hair);
        box(12, 7, 16, 8, hair);
        box(7, 7, 7, 9, shade(hair, -0.3));
        break;
      case 'spiky':
        box(7, 4, 16, 6, hair);
        box(7, 7, 8, 7, hair);
        box(15, 7, 16, 7, hair);
        for (const x of [7, 10, 13, 16]) box(x, 2, x, 3, hair);
        for (const x of [8, 9, 11, 12, 14, 15]) set(x, 3, hair);
        break;
      case 'curly':
      case 'afro':
        box(7, 3, 16, 6, hair);
        for (let x = 7; x <= 16; x += 2) set(x, 7, hair);
        for (let x = 8; x <= 15; x += 2) set(x, 2, hair);
        break;
      case 'bob':
        box(6, 3, 17, 6, hair);
        box(8, 7, 15, 7, hair);
        break;
      default:
        box(7, 4, 16, 6, hair);
        box(9, 3, 14, 3, hair);
        box(7, 7, 8, 7, hair);
        box(14, 7, 16, 7, hair);
        if (spec.hairStyle === 'pigtails') set(11, 4, shade(hair, -0.3));
    }
  }

  if (extras.has('beanie')) {
    box(7, 2, 16, 6, acc);
    box(6, 6, 17, 7, shade(acc, -0.2));
    box(11, 0, 12, 1, shade(acc, 0.5));
  }
  if (extras.has('cap')) {
    box(7, 3, 16, 6, acc);
    box(9, 2, 14, 2, acc);
    box(14, 6, 20, 7, shade(acc, -0.25));
    if (spec.hairStyle !== 'bald') box(7, 7, 7, 8, hair);
  }
  if (extras.has('crown')) {
    box(7, 4, 16, 6, hair);
    box(8, 2, 15, 4, '#f5c542');
    for (const x of [8, 11, 12, 15]) set(x, 1, '#f5c542');
    set(11, 3, acc);
    set(12, 3, acc);
  }
  if (extras.has('headphones')) {
    box(6, 3, 17, 3, '#2f3440');
    box(5, 4, 5, 8, '#2f3440');
    box(18, 4, 18, 8, '#2f3440');
    box(4, 9, 6, 12, acc);
    box(17, 9, 19, 12, acc);
  }

  // Light and shade on everything painted so far.
  const lit: Grid = g.map((row) => row.slice());
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const c = g[y]?.[x];
      if (!c) continue;
      // The canvas edge counts as more of the same colour, so cropped shoulders aren't shaded.
      const below = y + 1 >= N ? c : (g[y + 1]?.[x] ?? null);
      const right = x + 1 >= N ? c : (g[y]?.[x + 1] ?? null);
      const above = g[y - 1]?.[x] ?? null;
      if (below !== c && right !== c && (below === null || right === null)) lit[y]![x] = shade(c, -0.22);
      else if (right === null || below === null) lit[y]![x] = shade(c, -0.14);
      else if (above === null || above !== c) lit[y]![x] = y < 18 ? shade(c, 0.16) : c;
    }
  }

  // Features.
  const f = (x: number, y: number, c: string) => {
    const row = lit[y];
    if (row) row[x] = c;
  };
  const eye = '#1c1726';
  const eyePair = (style: PixelSpec['eyes'], x: number) => {
    if (style === 'happy') {
      f(x - 1, 11, eye);
      f(x, 10, eye);
      f(x + 1, 11, eye);
    } else if (style === 'wide') {
      f(x, 10, '#ffffff');
      f(x, 11, eye);
      f(x + 1, 10, eye);
      f(x + 1, 11, eye);
    } else if (style === 'closed') {
      f(x - 1, 11, eye);
      f(x, 11, eye);
    } else if (style === 'angry') {
      f(x, 10, eye);
      f(x, 11, eye);
      f(x - 1 + (x < 12 ? 0 : 2), 9, eye);
    } else {
      f(x, 10, eye);
      f(x, 11, eye);
    }
  };
  if (spec.eyes === 'wink') {
    eyePair('dot', 9);
    eyePair('happy', 14);
  } else {
    eyePair(spec.eyes, 9);
    eyePair(spec.eyes, 14);
  }
  const lip = shade(skin, -0.5);
  switch (spec.mouth) {
    case 'smile':
      f(10, 13, lip);
      f(11, 14, lip);
      f(12, 14, lip);
      f(13, 13, lip);
      break;
    case 'grin':
      for (let x = 10; x <= 13; x++) f(x, 13, '#ffffff');
      f(11, 14, '#7a2233');
      f(12, 14, '#7a2233');
      break;
    case 'flat':
      for (let x = 10; x <= 13; x++) f(x, 14, lip);
      break;
    case 'o':
      f(11, 13, '#7a2233');
      f(12, 13, '#7a2233');
      f(11, 14, '#7a2233');
      f(12, 14, '#7a2233');
      break;
    case 'fang':
      for (let x = 10; x <= 13; x++) f(x, 13, lip);
      f(13, 14, '#ffffff');
      break;
  }
  if (extras.has('mustache')) for (let x = 9; x <= 14; x++) f(x, 12, hair);
  if (extras.has('blush')) {
    f(8, 12, '#ff8ba0');
    f(15, 12, '#ff8ba0');
  }
  if (extras.has('glasses')) {
    const rim = '#8a5a34';
    for (let x = 8; x <= 15; x++) f(x, 9, rim);
    for (const x of [8, 10, 13, 15]) f(x, 10, rim);
    f(10, 11, rim);
    f(13, 11, rim);
  }
  if (extras.has('sunglasses')) {
    for (let x = 8; x <= 15; x++) f(x, 10, eye);
    for (const x of [8, 9, 10, 13, 14, 15]) f(x, 11, eye);
    f(9, 10, '#7fd1ff');
    f(14, 10, '#7fd1ff');
  }
  if (extras.has('visor')) {
    for (let x = 7; x <= 16; x++) f(x, 10, acc);
    for (let x = 8; x <= 15; x++) f(x, 11, shade(acc, -0.3));
    f(9, 10, '#ffffff');
  }
  if (extras.has('earrings')) {
    f(6, 12, '#f5c542');
    f(17, 12, '#f5c542');
  }
  if (extras.has('bandage')) {
    f(14, 13, '#f3d6b0');
    f(15, 12, '#f3d6b0');
    f(15, 13, '#e8c08e');
  }

  // Sprite outline: empty cells touching the silhouette.
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (g[y]?.[x]) continue;
      if (g[y - 1]?.[x] || g[y + 1]?.[x] || g[y]?.[x - 1] || g[y]?.[x + 1]) lit[y]![x] = OUTLINE;
    }
  }
  return lit;
}

type Run = { x: number; y: number; w: number; c: string };
const runs = new Map<string, Run[]>();

function toRuns(grid: Grid): Run[] {
  const out: Run[] = [];
  grid.forEach((row, y) => {
    let x = 0;
    while (x < N) {
      const c = row[x];
      if (!c) {
        x++;
        continue;
      }
      let w = 1;
      while (x + w < N && row[x + w] === c) w++;
      out.push({ x, y, w, c });
      x += w;
    }
  });
  return out;
}

/** Renders a pixel character for a 24×24 viewBox. */
export function PixelArt({ id, spec, eyesClosed, cheer }: { id: string; spec: PixelSpec; eyesClosed?: boolean | undefined; cheer?: boolean | undefined }) {
  const key = `${id}${eyesClosed ? ':blink' : ''}${cheer ? ':cheer' : ''}`;
  let r = runs.get(key);
  if (!r) {
    r = toRuns(paint({ ...spec, ...(eyesClosed ? { eyes: 'closed' as const } : null), ...(cheer ? { mouth: 'grin' as const } : null) }));
    runs.set(key, r);
  }
  return (
    <G shapeRendering="crispEdges">
      {r.map((p, i) => (
        // 0.04 overlap hides hairline seams between rows when scaled to fractional pixels.
        <Rect key={i} x={p.x} y={p.y} width={p.w + 0.04} height={1.04} fill={p.c} />
      ))}
    </G>
  );
}

/** Exposed for tests. */
export const pixelGrid = paint;
