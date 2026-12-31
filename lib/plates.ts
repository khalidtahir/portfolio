// The pictures the lightweight renderer is built from: stills and loops rendered ahead of time from the live 3D scene,
// framed with the sizes below. Changing them means rendering the pictures again.
import { isMid, isTall } from './scene';

export type Shape = 'wide' | 'laptop' | 'square' | 'mid' | 'tall';
/**
 * w x h: the window the plate was framed for. out: pixels across. Every window 1.6:1 or wider shares one camera,
 * so `wide` is framed very wide and cropped at the sides.
 */
export const SHAPES: Record<Shape, { w: number; h: number; out: number }> = {
  wide: { w: 2160, h: 900, out: 1920 },
  laptop: { w: 1440, h: 1036, out: 1600 },
  square: { w: 1150, h: 1000, out: 1280 },
  mid: { w: 834, h: 1112, out: 960 },
  tall: { w: 390, h: 844, out: 540 },
};
export const shapeFor = (w: number, h: number): Shape =>
  isTall(w) ? 'tall' : isMid(w) ? 'mid' : w / h >= 1.58 ? 'wide' : w / h >= 1.22 ? 'laptop' : 'square';
/** Spare picture around the water loop, and above and below the still sea that follows the horizon (of the height). */
export const LOOP_SPARE = .05, SEA_SPARE = .45;
/** The structures are rendered from one camera, with spare height, and scaled into place. */
export const STRUCT = { w: 1600, h: 1000, out: 2400, spare: .3 };
export const DEEP = { w: 1440, h: 1036, out: 1280 };
