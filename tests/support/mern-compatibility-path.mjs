import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const mernRoot = process.env.CROSSWORLD_MERN_ROOT
  ? resolve(process.env.CROSSWORLD_MERN_ROOT)
  : fileURLToPath(new URL('../../../crossworld_backend_mern/', import.meta.url));

export const mernPath = (relative) => join(mernRoot, relative);
export const importMern = (relative) => import(pathToFileURL(mernPath(relative)).href);
