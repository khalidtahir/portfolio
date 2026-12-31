// The handshake between the site shell and the world: a link towards the water asks for it to be built.
import { PATHS } from './scene';

export const stage = { want: () => {} };
/** Addresses at which the world is what the visitor sees. */
export const inWorld = (path: string) => Object.values(PATHS).includes(path.replace(/\/+$/, '') || '/');
