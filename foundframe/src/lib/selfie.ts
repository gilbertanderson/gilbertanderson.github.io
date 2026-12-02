// Checks an opt-in selfie: exactly one clear face, big enough to describe
// well. Stores the selfie on this device and returns its face description.

import { findFaces } from './faces';
import { idbDelete, idbPut } from './idb';
import { prepareUpload, UploadError } from './upload';
import { uid } from './store';

export class SelfieError extends Error {}

export interface CheckedSelfie {
  key: string;
  embedding: number[];
}

/** From a camera frame or a chosen file. */
export async function checkSelfie(eventId: string, file: File): Promise<CheckedSelfie> {
  let prepared: { blob: Blob; w: number; h: number };
  try {
    prepared = await prepareUpload(file);
  } catch (e) {
    throw new SelfieError(e instanceof UploadError ? e.message : "That photo couldn't be opened. Try another one.");
  }
  const key = `events/${eventId}/selfies/${uid()}.jpg`;
  await idbPut('blobs', key, prepared.blob);
  let faces;
  try {
    faces = await findFaces(key);
  } catch {
    await idbDelete('blobs', key);
    throw new SelfieError("Face checking couldn't start in this browser. Try another browser.");
  }
  const big = faces.filter((f) => Math.min(f.box[2], f.box[3]) >= Math.min(prepared.w, prepared.h) * 0.18);
  let problem = '';
  if (!faces.length) problem = "No face found. Face the camera in good light, with nothing covering your face.";
  else if (!big.length) problem = 'Your face is too small. Hold the camera closer, so your face fills more of the frame.';
  else if (big.length > 1) problem = 'More than one face is in the picture. Take a selfie of just you.';
  else if (big[0].score < 0.6) problem = 'Your face is hard to see. Try brighter light and look straight at the camera.';
  if (problem) {
    await idbDelete('blobs', key);
    throw new SelfieError(problem);
  }
  return { key, embedding: big[0].embedding };
}
