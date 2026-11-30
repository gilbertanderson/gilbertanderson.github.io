// Simulated members. A club app with nobody else in it is a dead end, so the
// seeded members act on a short delay: founders review applications, people
// answer messages, RSVP to events you host and like what you post. Each action
// is queued in the db, so it still happens after a reload or a tab switch.

import type { DemoAction, DemoDb, StoredPost, StoredThread } from './types';
import { CONCIERGE_ID } from './seed';
import { activeMembership, dmKey, getOrCreateThread, insertMessage, nextMemberNumber, setRsvp } from './dbutil';
import { load, save, notifyChanged, uid } from './store';
import { APP_NAME } from '@/brand';

const isBot = (db: DemoDb, id: string) => !!db.users.find((u) => u.id === id)?.bot;
const firstName = (db: DemoDb, id: string) => (db.users.find((u) => u.id === id)?.name ?? 'there').split(' ')[0];
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
const queue = (db: DemoDb, a: DemoAction) => db.queue.push(a);

/** Founder reviews an application a few seconds after it arrives. */
export function scheduleReview(db: DemoDb, membershipId: string) {
  const m = db.memberships.find((x) => x.id === membershipId);
  const club = m && db.clubs.find((c) => c.id === m.clubId);
  if (!m || !club || !isBot(db, club.ownerId)) return;
  queue(db, { at: Date.now() + 6000, kind: 'approve', membershipId });
}

export function scheduleReply(db: DemoDb, thread: StoredThread, senderId: string, text: string) {
  if (db.queue.some((e) => e.kind === 'reply' && e.threadId === thread.id)) return;
  let from: string | undefined;
  if (thread.type === 'club' && thread.clubId) {
    const others = db.memberships.filter((m) => m.clubId === thread.clubId && m.status === 'active' && m.userId !== senderId && isBot(db, m.userId));
    from = others.length ? pick(others).userId : undefined;
  } else {
    from = thread.participants.find((p) => p !== senderId && isBot(db, p));
  }
  if (!from) return;
  queue(db, { at: Date.now() + 2500, kind: 'reply', threadId: thread.id, fromId: from, text: replyTo(db, thread, senderId, text) });
}

/** A few members answer a new invitation over the next several seconds. */
export function scheduleRsvpWave(db: DemoDb, eventId: string, hostId: string) {
  const ev = db.events.find((e) => e.id === eventId);
  if (!ev) return;
  const bots = db.memberships.filter((m) => m.clubId === ev.clubId && m.status === 'active' && m.userId !== hostId && isBot(db, m.userId)).map((m) => m.userId);
  bots.slice(0, 5).forEach((userId, i) => {
    queue(db, { at: Date.now() + 3500 + i * 2200, kind: 'rsvp', eventId, userId, status: i === 3 ? 'maybe' : 'going', guests: 0 });
  });
}

export function scheduleLikes(db: DemoDb, post: StoredPost) {
  const bots = db.memberships.filter((m) => m.clubId === post.clubId && m.status === 'active' && m.userId !== post.authorId && isBot(db, m.userId)).map((m) => m.userId);
  bots.slice(0, 3).forEach((userId, i) => queue(db, { at: Date.now() + 3000 + i * 1800, kind: 'like', postId: post.id, userId }));
}

/** The post's author answers a comment on their post. */
export function scheduleCommentReply(db: DemoDb, postId: string, commenterId: string) {
  const post = db.posts.find((p) => p.id === postId);
  if (!post || post.authorId === commenterId || !isBot(db, post.authorId)) return;
  if (db.queue.some((a) => a.kind === 'comment' && a.postId === postId)) return;
  const text = pick([`Thank you, ${firstName(db, commenterId)}!`, 'You have to come to the next one.', 'Right? It was even better in person.', 'Saving you a spot next time.']);
  queue(db, { at: Date.now() + 3200, kind: 'comment', postId, userId: post.authorId, text });
}

/** Members follow you back after a moment. */
export function scheduleFollowBack(db: DemoDb, followerId: string, followeeId: string) {
  if (!isBot(db, followeeId)) return;
  queue(db, { at: Date.now() + 4000, kind: 'follow', followerId: followeeId, followeeId: followerId });
}

function replyTo(db: DemoDb, thread: StoredThread, senderId: string, text: string): string {
  const t = text.toLowerCase();
  if (thread.type === 'support') {
    return `Thanks for writing. This is the demo version of ${APP_NAME}, so everything you do stays in this browser. Try applying to The Gilded Lift; Simone reviews applications within a few seconds.`;
  }
  const name = firstName(db, senderId);
  if (/\b(wear|dress|outfit|tux|gown|black tie)\b/.test(t)) {
    return pick(['Black tie means black tie. Feathers and sequins very welcome.', 'Think ivory, black and a little sparkle. You can’t overdress for this crowd.']);
  }
  if (/\b(when|time|tonight|tomorrow|start)\b/.test(t)) return pick(['Doors at eight, champagne at eight-oh-one.', 'Starts on the hour. Arrive ten minutes early for the good spot.']);
  if (/\b(where|address|venue|park)\b/.test(t)) return 'The address goes to the guest list the morning of. Valet opens half an hour before.';
  if (/\b(thank|thanks|thx)\b/.test(t)) return pick(['Anytime. See you there.', 'Of course! Save me a dance.']);
  if (/\b(plus.?one|guest|bring)\b/.test(t)) return 'Your tier decides how many guests you can bring. Add them when you accept the invitation.';
  if (thread.type === 'club') return pick([`Welcome in, ${name}!`, 'Agreed. See everyone at the next one.', 'Count me in.', 'Love this.']);
  return pick([`Hi ${name}! Lovely to hear from you.`, 'Sounds wonderful. Are you coming to the next soirée?', 'Yes, let’s do it. I’ll look for you there.']);
}

/** Apply every queued action that's due. Returns true if anything changed. */
export function runDue(db: DemoDb, now = Date.now()): boolean {
  const due = db.queue.filter((e) => e.at <= now);
  if (due.length === 0) return false;
  db.queue = db.queue.filter((e) => e.at > now);

  for (const a of due) {
    switch (a.kind) {
      case 'reply': {
        if (db.threads.some((t) => t.id === a.threadId)) insertMessage(db, a.threadId, a.fromId, a.text);
        break;
      }
      case 'approve': {
        const m = db.memberships.find((x) => x.id === a.membershipId);
        if (!m || m.status !== 'pending') break;
        const club = db.clubs.find((c) => c.id === m.clubId)!;
        m.status = 'active';
        m.number = nextMemberNumber(db, club.id);
        m.joinedAt = new Date(now).toISOString();
        const thread = getOrCreateThread(db, { type: 'dm', dedupeKey: dmKey(club.ownerId, m.userId), participants: [club.ownerId, m.userId] });
        insertMessage(db, thread.id, club.ownerId, `Welcome to ${club.name}, ${firstName(db, m.userId)}. Your application was a pleasure to read. You’re member No. ${String(m.number).padStart(4, '0')}; your card is in your profile.`);
        break;
      }
      case 'rsvp': {
        const ev = db.events.find((e) => e.id === a.eventId);
        if (!ev || ev.canceled || !activeMembership(db, a.userId, ev.clubId)) break;
        if (db.rsvps.some((r) => r.eventId === ev.id && r.userId === a.userId)) break;
        setRsvp(db, ev, a.userId, a.status, a.guests);
        break;
      }
      case 'like': {
        const p = db.posts.find((x) => x.id === a.postId);
        if (p && !p.likes.includes(a.userId)) p.likes.push(a.userId);
        break;
      }
      case 'comment': {
        if (db.posts.some((x) => x.id === a.postId)) {
          db.comments.push({ id: uid(), postId: a.postId, authorId: a.userId, body: a.text, createdAt: new Date(now).toISOString() });
        }
        break;
      }
      case 'follow': {
        if (!db.follows.some((f) => f.followerId === a.followerId && f.followeeId === a.followeeId)) {
          db.follows.push({ followerId: a.followerId, followeeId: a.followeeId, createdAt: new Date(now).toISOString() });
        }
        break;
      }
    }
  }
  return true;
}

/** Welcome note from the concierge the first time someone signs up. */
export function welcome(db: DemoDb, userId: string) {
  const thread = getOrCreateThread(db, { type: 'support', title: `${APP_NAME} Concierge`, dedupeKey: `support:${userId}`, participants: [userId, CONCIERGE_ID] });
  if (!db.messages.some((m) => m.threadId === thread.id)) {
    insertMessage(db, thread.id, CONCIERGE_ID, `Welcome to ${APP_NAME}. This demo runs entirely in your browser. Join a club, get tickets to an evening, post a photo, and the members will answer within a few seconds. You can change the whole look under Profile, then Appearance.`);
  }
}

/** Polls for due actions while the app is open so replies show up on their own. */
export function startMemberClock() {
  setInterval(() => {
    const db = load();
    if (runDue(db)) {
      save(db);
      notifyChanged();
    }
  }, 1000);
}
