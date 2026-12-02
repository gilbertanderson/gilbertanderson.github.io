// The demo's data model. In a hosted version these would be tables; here they
// live in one document in the browser's IndexedDB, with photo files beside it.

/** How an event's photos and galleries are branded. */
export interface Brand {
  /** The event's color. Text and fills derived from it are kept at WCAG AA. */
  accent: string;
  /** Guest galleries on a light or a dark page. */
  mode: 'light' | 'dark';
  /** What's printed on delivered photos: a band along the bottom, a round mark, or nothing. */
  frame: 'band' | 'mark' | 'none';
  /** Two or three letters for the round mark and the gallery header. */
  mark: string;
}

export interface EventRec {
  id: string;
  name: string;
  /** YYYY-MM-DD */
  date: string;
  venue: string;
  brand: Brand;
}

export interface Guest {
  id: string;
  eventId: string;
  name: string;
  /** Where the gallery link would be sent. The demo never sends anything. */
  contact: string;
  /** The secret in the guest's private gallery link. */
  token: string;
  consentAt: string;
  /** The selfie the guest opted in with, and its face description once it's been read. */
  selfieKey?: string;
  embedding?: number[];
  /** More face descriptions of the guest: extra selfie frames, and faces from photos they matched very strongly. */
  refs?: { embedding: number[]; photoId?: string }[];
}

/** A face box in the original photo's pixels: x, y, width, height. */
export type Box = [number, number, number, number];

export interface Person {
  guestId: string;
  face: Box;
  /** "tag": placed by hand in the demo data. "match": found by face matching, with its similarity. */
  source?: 'tag' | 'match';
  score?: number;
}

/** A face found in a photo, described as an embedding. */
export interface Face {
  box: Box;
  score: number;
  embedding: number[];
}

export interface Photo {
  id: string;
  eventId: string;
  /** Storage key of the original file, laid out the way a bucket would be. */
  key: string;
  /** Frame number in the event's contact sheet. */
  n: number;
  w: number;
  h: number;
  takenAt: string;
  /** Guests found in the photo. Stage 1 reads these from the demo's tags; stage 2 computes them. */
  people: Person[];
  /** Faces found by the matcher; undefined until the photo has been checked. Illustrations are never checked. */
  faces?: Face[];
  /** Whether the matcher should look at this photo (real photos only). */
  checkFaces?: boolean;
  /** Highlights go to every guest's gallery. */
  highlight: boolean;
  source: 'seed' | 'upload';
}

export interface Db {
  version: 2;
  events: EventRec[];
  guests: Guest[];
  photos: Photo[];
}
