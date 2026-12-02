/// <reference lib="webworker" />
// Finds faces in a photo and describes each one as an embedding (a list of
// numbers where the same person's faces land close together). Runs Human
// (TensorFlow.js) on WebGL, falling back to the CPU, entirely in the browser.
// The models load from this site the first time a photo needs checking.

import { Human, type Config } from '@vladmandic/human';
import { idbGet } from './idb';

declare const self: DedicatedWorkerGlobalScope;

export interface FoundFace {
  box: [number, number, number, number];
  score: number;
  embedding: number[];
}

const config: Partial<Config> = {
  backend: 'webgl',
  modelBasePath: `${self.location.origin}${import.meta.env.BASE_URL}models/`,
  debug: false,
  async: true,
  warmup: 'none',
  cacheSensitivity: 0,
  filter: { enabled: false },
  face: {
    enabled: true,
    detector: { modelPath: 'blazeface.json', rotation: false, maxDetected: 12, minConfidence: 0.4, return: false },
    mesh: { enabled: false },
    iris: { enabled: false },
    emotion: { enabled: false },
    description: { enabled: true, modelPath: 'faceres.json' },
    antispoof: { enabled: false },
    liveness: { enabled: false },
    attention: { enabled: false },
  } as Config['face'],
  body: { enabled: false } as Config['body'],
  hand: { enabled: false } as Config['hand'],
  object: { enabled: false } as Config['object'],
  gesture: { enabled: false },
  segmentation: { enabled: false } as Config['segmentation'],
};

let ready: Promise<Human> | null = null;
function getHuman(): Promise<Human> {
  if (!ready) {
    ready = (async () => {
      const human = new Human(config);
      try {
        await human.load();
        await human.warmup();
      } catch {
        // No usable WebGL: the CPU is slower but gives the same answers.
        human.config.backend = 'cpu';
        await human.load();
      }
      return human;
    })().catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

async function findFaces(key: string): Promise<FoundFace[]> {
  const blob = await idbGet<Blob>('blobs', key);
  if (!blob) throw new Error('Photo not found');
  const human = await getHuman();
  const bitmap = await createImageBitmap(blob);
  try {
    const result = await human.detect(bitmap);
    return result.face
      .filter((f) => f.embedding && f.embedding.length > 0)
      .map((f) => ({
        box: f.box.map((v) => Math.round(v)) as FoundFace['box'],
        score: Math.round((f.boxScore ?? f.score) * 100) / 100,
        embedding: Array.from(f.embedding as number[], (v) => Math.round(v * 1e5) / 1e5),
      }));
  } finally {
    bitmap.close();
  }
}

self.onmessage = async (e: MessageEvent<{ id: number; key: string }>) => {
  const { id, key } = e.data;
  try {
    self.postMessage({ id, faces: await findFaces(key) });
  } catch (err) {
    self.postMessage({ id, error: err instanceof Error ? err.message : String(err) });
  }
};
