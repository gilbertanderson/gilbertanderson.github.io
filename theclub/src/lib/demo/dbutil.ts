// Rules shared by the API and the simulated members, so a bot RSVPing or
// approving an application goes through exactly the same checks as a person.

import type { Membership, Rsvp } from '@/types';
import type { DemoDb, StoredEvent, StoredThread } from './types';
import { uid } from './store';
import { ticketCode } from './codes';

export function getOrCreateThread(
  db: DemoDb,
  input: { type: StoredThread['type']; dedupeKey: string; participants: string[]; clubId?: string; title?: string },
): StoredThread {
  const existing = db.threads.find((t) => t.dedupeKey === input.dedupeKey);
  if (existing) return existing;
  const now = new Date().toISOString();
  const thread: StoredThread = { id: uid(), ...input, lastMessageAt: now, createdAt: now };
  db.threads.push(thread);
  return thread;
}

export function insertMessage(db: DemoDb, threadId: string, senderId: string, content: string) {
  const thread = db.threads.find((t) => t.id === threadId)!;
  const message = { id: uid(), threadId, senderId, content, createdAt: new Date().toISOString() };
  db.messages.push(message);
  thread.lastMessage = content;
  thread.lastMessageAt = message.createdAt;
  return message;
}

export const dmKey = (a: string, b: string) => `dm:${[a, b].sort().join(':')}`;
export const clubKey = (clubId: string) => `club:${clubId}`;

export function activeMembership(db: DemoDb, userId: string, clubId: string): Membership | undefined {
  return db.memberships.find((m) => m.userId === userId && m.clubId === clubId && m.status === 'active');
}

export function nextMemberNumber(db: DemoDb, clubId: string): number {
  return db.memberships.filter((m) => m.clubId === clubId && m.number != null).reduce((n, m) => Math.max(n, m.number ?? 0), 0) + 1;
}

/** Places taken at an event: everyone going plus their guests. */
export function seatsTaken(db: DemoDb, eventId: string, exceptUserId?: string): number {
  return db.rsvps
    .filter((r) => r.eventId === eventId && r.status === 'going' && r.userId !== exceptUserId)
    .reduce((n, r) => n + 1 + r.guests, 0);
}

/** A door code is only issued once someone actually holds a ticket. */
function issueCode(db: DemoDb, ev: StoredEvent, r: Rsvp) {
  if (r.code) return;
  const club = db.clubs.find((c) => c.id === ev.clubId);
  r.code = ticketCode(club?.monogram ?? 'TK');
}

/** Move people off the waitlist, first come first served, while there's room. */
export function promoteWaitlist(db: DemoDb, ev: StoredEvent) {
  if (ev.capacity == null) return;
  const waiting = db.rsvps.filter((r) => r.eventId === ev.id && r.status === 'waitlist').sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const r of waiting) {
    if (seatsTaken(db, ev.id) + 1 + r.guests <= ev.capacity) {
      r.status = 'going';
      issueCode(db, ev, r);
    }
  }
}

/**
 * Record an answer to an invitation. Asking for a place when the event is full
 * puts you on the waitlist instead; giving up a place frees it for the next
 * person waiting.
 */
export function setRsvp(db: DemoDb, ev: StoredEvent, userId: string, wanted: 'going' | 'maybe' | 'declined', guests: number, ticketTypeId?: string): Rsvp {
  const now = new Date().toISOString();
  let r = db.rsvps.find((x) => x.eventId === ev.id && x.userId === userId);
  const before = r ? { status: r.status, guests: r.guests } : null;
  if (!r) {
    r = { eventId: ev.id, userId, status: wanted, guests: 0, createdAt: now };
    db.rsvps.push(r);
  }
  if (wanted === 'going') {
    const fits = ev.capacity == null || seatsTaken(db, ev.id, userId) + 1 + guests <= ev.capacity;
    const next = fits ? 'going' : 'waitlist';
    // Re-joining the waitlist puts you at the back of it.
    if (next === 'waitlist' && before?.status !== 'waitlist') r.createdAt = now;
    r.status = next;
    r.guests = guests;
    const member = !!activeMembership(db, userId, ev.clubId);
    const type = ev.ticketTypes.find((t) => t.id === ticketTypeId) ?? ev.ticketTypes.find((t) => !t.membersOnly || member) ?? ev.ticketTypes[0];
    r.ticketTypeId = type?.id;
    r.total = (type?.price ?? 0) * (1 + guests);
    if (next === 'going') issueCode(db, ev, r);
  } else {
    r.status = wanted;
    r.guests = 0;
    r.total = 0;
    r.ticketTypeId = undefined;
    r.code = undefined;
    r.createdAt = now;
  }
  const freedSeats = before && before.status === 'going' && (r.status !== 'going' || r.guests < before.guests);
  if (freedSeats) promoteWaitlist(db, ev);
  return r;
}
