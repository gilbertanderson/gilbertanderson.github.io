// The Club API client, static-demo edition.
//
// The screens talk to this `API` class as if it were a server. On GitHub Pages
// there is no server, so it answers from an in-browser database and enforces
// the rules a server would: only officers host events or post announcements,
// members-only events need an active membership, capacity overflows to a
// waitlist, guests are capped by membership tier, applications wait for review.

import type { Club, ClubEvent, Comment, Membership, MemberEntry, Message, Post, ProfileStats, Rsvp, Thread, TicketType, Tier, User } from '@/types';
import { CATEGORIES, DRESS_CODES, INTERESTS } from '@/types';
import { load, save, notifyChanged, getSessionUserId, uid, StorageFullError } from '@/lib/demo/store';
import { runDue, scheduleCommentReply, scheduleFollowBack, scheduleLikes, scheduleReply, scheduleReview, scheduleRsvpWave } from '@/lib/demo/members';
import { activeMembership, clubKey, dmKey, getOrCreateThread, insertMessage, nextMemberNumber, seatsTaken, setRsvp } from '@/lib/demo/dbutil';
import type { DemoDb, StoredClub, StoredEvent, StoredPost, StoredThread, StoredUser } from '@/lib/demo/types';
import { sanitizeInput } from '@/lib/security';
import { isHex, toHex, parseHex } from '@/theme/color';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

const LATENCY_MS = 120; // just enough that loading states get a frame

// ── helpers ────────────────────────────────────────────────────────────────

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Run a handler against the db with the same shape as an HTTP round-trip. */
async function call<T>(fn: (db: DemoDb, me: StoredUser | null) => T, opts: { auth?: boolean; write?: boolean } = {}): Promise<T> {
  await sleep(LATENCY_MS);
  const db = load();
  if (runDue(db)) save(db);
  const meId = getSessionUserId();
  const me = meId ? db.users.find((u) => u.id === meId) ?? null : null;
  if (opts.auth !== false && !me) {
    onUnauthorized?.();
    throw new ApiError('Your session ended. Log in again to continue.', 401);
  }
  const result = fn(db, me);
  if (opts.write) {
    try {
      save(db);
    } catch (e) {
      if (e instanceof StorageFullError) throw new ApiError(e.message, 507);
      throw e;
    }
    notifyChanged();
  }
  // Hand back copies so screens can't mutate the store by accident.
  return structuredClone(result);
}

const fail = (message: string, status = 400): never => {
  throw new ApiError(message, status);
};

const clean = (v: unknown, max: number, label: string, min = 0): string => {
  const s = sanitizeInput(String(v ?? '')).trim();
  if (s.length < min) fail(min <= 1 ? `${label} is required` : `${label} needs at least ${min} characters`);
  if (s.length > max) fail(`${label} can be up to ${max} characters`);
  return s;
};

function toUser(u: StoredUser): User {
  const { bot: _bot, ...rest } = u;
  return rest;
}

const userById = (db: DemoDb, id: string) => {
  const u = db.users.find((x) => x.id === id);
  return u ? toUser(u) : undefined;
};

function toClub(db: DemoDb, c: StoredClub, meId: string | null): Club {
  const mine = meId ? db.memberships.find((m) => m.userId === meId && m.clubId === c.id) ?? null : null;
  return {
    ...c,
    memberCount: db.memberships.filter((m) => m.clubId === c.id && m.status === 'active').length,
    myMembership: mine,
  };
}

const isOfficer = (db: DemoDb, userId: string, clubId: string) => {
  const m = activeMembership(db, userId, clubId);
  return !!m && (m.role === 'founder' || m.role === 'officer');
};

const isPast = (e: StoredEvent) => new Date(e.endsAt).getTime() < Date.now();

/** Tonight = before 4am tomorrow; weekend = this Fri 5pm to Sun night; week = next 7 days. */
function inWindow(iso: string, when: 'tonight' | 'weekend' | 'week'): boolean {
  const t = new Date(iso).getTime();
  const now = new Date();
  const day = (offset: number, hour = 0) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, hour).getTime();
  if (when === 'tonight') return t >= Date.now() - 3 * 3_600_000 && t < day(1, 4);
  if (when === 'week') return t < day(7);
  const dow = now.getDay(); // 0 Sun … 6 Sat
  const toFri = dow === 0 ? -2 : 5 - dow;
  const start = dow === 0 || dow === 6 ? day(0) : day(toFri, 17);
  const end = day(dow === 0 ? 1 : 7 - dow + 1);
  return t >= start && t < end;
}

function toEvent(db: DemoDb, e: StoredEvent, me: StoredUser): ClubEvent {
  const club = db.clubs.find((c) => c.id === e.clubId)!;
  const rs = db.rsvps.filter((r) => r.eventId === e.id);
  const myRsvp = rs.find((r) => r.userId === me.id) ?? null;
  const waitlist = rs.filter((r) => r.status === 'waitlist').sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return {
    ...e,
    club: toClub(db, club, me.id),
    taken: seatsTaken(db, e.id),
    goingCount: rs.filter((r) => r.status === 'going').length,
    maybeCount: rs.filter((r) => r.status === 'maybe').length,
    waitlistCount: waitlist.length,
    myRsvp,
    myWaitlistPosition: myRsvp?.status === 'waitlist' ? waitlist.findIndex((r) => r.userId === me.id) + 1 : null,
    canManage: isOfficer(db, me.id, e.clubId) || e.hostId === me.id,
  };
}

function toPost(db: DemoDb, p: StoredPost, meId: string): Post {
  const club = db.clubs.find((c) => c.id === p.clubId);
  const { likes, ...rest } = p;
  return {
    ...rest,
    likeCount: likes.length,
    likedByMe: likes.includes(meId),
    commentCount: db.comments.filter((c) => c.postId === p.id).length,
    author: userById(db, p.authorId),
    club: club ? { id: club.id, name: club.name, colors: club.colors, monogram: club.monogram } : undefined,
  };
}

/** Profile posts are public; club posts are for members, except club notices. */
function canSeePost(db: DemoDb, p: StoredPost, meId: string) {
  return !p.clubId || p.kind === 'announcement' || !!activeMembership(db, meId, p.clubId) || p.authorId === meId;
}

function stats(db: DemoDb, userId: string, meId: string): ProfileStats {
  return {
    posts: db.posts.filter((p) => p.authorId === userId && canSeePost(db, p, meId)).length,
    followers: db.follows.filter((f) => f.followeeId === userId).length,
    following: db.follows.filter((f) => f.followerId === userId).length,
    isFollowing: db.follows.some((f) => f.followerId === meId && f.followeeId === userId),
    followsYou: db.follows.some((f) => f.followerId === userId && f.followeeId === meId),
  };
}

function cleanTicketTypes(list: unknown, membersOnlyEvent: boolean): TicketType[] {
  if (!Array.isArray(list) || list.length < 1 || list.length > 4) fail('Add one to four ticket types');
  return (list as TicketType[]).map((t, i) => {
    const price = Number(t.price);
    if (!Number.isInteger(price) || price < 0 || price > 2000) fail('Ticket prices are whole dollars from 0 to 2,000');
    return { id: t.id || `tk-${uid().slice(0, 8)}-${i}`, name: clean(t.name, 40, 'Ticket name', 1), price, membersOnly: membersOnlyEvent || !!t.membersOnly };
  });
}

const MAX_TICKETS_PER_ORDER = 4;

function toThread(t: StoredThread): Thread {
  const { dedupeKey: _k, ...rest } = t;
  return rest;
}

function canSeeThread(db: DemoDb, t: StoredThread, meId: string) {
  return t.type === 'club' ? !!(t.clubId && activeMembership(db, meId, t.clubId)) : t.participants.includes(meId);
}

function cleanColors(colors: unknown): [string, string, string] {
  if (!Array.isArray(colors) || colors.length !== 3 || !colors.every((c) => typeof c === 'string' && isHex(c))) {
    fail('Pick three colors for the seal and ribbon');
  }
  return (colors as string[]).map((c) => toHex(parseHex(c))) as [string, string, string];
}

function cleanMonogram(v: unknown): string {
  const s = String(v ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9&]{1,2}$/.test(s)) fail('A monogram is one or two letters or numbers');
  return s;
}

function cleanTiers(tiers: unknown): Tier[] {
  if (!Array.isArray(tiers) || tiers.length < 1 || tiers.length > 4) fail('A club needs one to four membership tiers');
  return (tiers as Tier[]).map((t, i) => {
    const price = Number(t.price);
    const guestPasses = Number(t.guestPasses);
    if (!Number.isInteger(price) || price < 0 || price > 1000) fail('Monthly dues must be a whole number from 0 to 1,000');
    if (!Number.isInteger(guestPasses) || guestPasses < 0 || guestPasses > 5) fail('Guests per event must be 0 to 5');
    const perks = (Array.isArray(t.perks) ? t.perks : []).map((p) => clean(p, 80, 'A perk')).filter(Boolean).slice(0, 5);
    return { id: t.id || `t-${uid().slice(0, 8)}-${i}`, name: clean(t.name, 30, 'Tier name', 1), price, guestPasses, perks };
  });
}

function readImage(file: File, square: boolean): Promise<string> {
  // Downscale (and crop square for avatars) to keep a photo small enough for localStorage.
  return new Promise((resolve, reject) => {
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) {
      reject(new ApiError('Choose a JPEG, PNG, WebP or GIF image.', 400));
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      reject(new ApiError('That image is over 15 MB. Choose a smaller one.', 413));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = square ? 360 : 900;
      const side = Math.min(img.width, img.height);
      const sw = square ? side : img.width;
      const sh = square ? side : img.height;
      const scale = Math.min(1, max / Math.max(sw, sh));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(sw * scale);
      canvas.height = Math.round(sh * scale);
      canvas.getContext('2d')!.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.74));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new ApiError('That image could not be read. Try another file.', 400));
    };
    img.src = url;
  });
}

// ── API ────────────────────────────────────────────────────────────────────

export interface ClubInput {
  name: string;
  tagline: string;
  description: string;
  category: string;
  city: string;
  access: 'open' | 'application';
  joinQuestion?: string;
  colors: string[];
  monogram: string;
  tiers: Tier[];
}

export interface EventInput {
  ticketTypes: Array<Omit<TicketType, 'id'> & { id?: string }>;
  clubId: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  venue: string;
  address?: string;
  dressCode: string;
  capacity: number | null;
  membersOnly: boolean;
}

export class API {
  // Profile
  static getMe(): Promise<{ user: User }> {
    return call((_db, me) => ({ user: toUser(me!) }));
  }

  static updateProfile(data: Partial<Pick<User, 'name' | 'handle' | 'pronouns' | 'city' | 'bio' | 'interests' | 'photoUrl'>> & { finishOnboarding?: boolean }): Promise<{ user: User }> {
    return call((db, me) => {
      const u = me!;
      if (data.name !== undefined) u.name = clean(data.name, 60, 'Name', 1);
      if (data.handle !== undefined) {
        const h = String(data.handle).trim().replace(/^@/, '').toLowerCase();
        if (!/^[a-z0-9_.]{3,20}$/.test(h)) fail('Handles are 3 to 20 letters, numbers, dots or underscores');
        if (db.users.some((x) => x.id !== u.id && x.handle === h)) fail(`@${h} is taken. Try another handle.`, 409);
        u.handle = h;
      }
      if (data.pronouns !== undefined) u.pronouns = clean(data.pronouns, 24, 'Pronouns');
      if (data.city !== undefined) u.city = clean(data.city, 60, 'City');
      if (data.bio !== undefined) u.bio = clean(data.bio, 280, 'Bio');
      if (data.interests !== undefined) {
        const list = [...new Set(data.interests)].filter((i) => (INTERESTS as readonly string[]).includes(i));
        if (list.length > 8) fail('Pick up to 8 interests');
        u.interests = list;
      }
      if (data.photoUrl !== undefined) {
        if (data.photoUrl && !data.photoUrl.startsWith('data:image/jpeg')) fail('Upload a photo from your device');
        u.photoUrl = data.photoUrl;
      }
      if (data.finishOnboarding) {
        if (!u.name || !u.handle) fail('Add your name and a handle to continue');
        u.onboarded = true;
      }
      return { user: toUser(u) };
    }, { write: true });
  }

  static getProfile(userId: string): Promise<{ profile: User; memberships: Array<{ membership: Membership; club: Club }>; stats: ProfileStats }> {
    return call((db, me) => {
      const u = db.users.find((x) => x.id === userId) ?? fail('That member could not be found', 404);
      const memberships = db.memberships
        .filter((m) => m.userId === userId && m.status === 'active')
        .map((m) => ({ membership: m, club: toClub(db, db.clubs.find((c) => c.id === m.clubId)!, me!.id) }));
      return { profile: toUser(u), memberships, stats: stats(db, userId, me!.id) };
    });
  }

  static follow(userId: string, on: boolean): Promise<{ stats: ProfileStats }> {
    return call((db, me) => {
      if (userId === me!.id) fail('You can’t follow yourself');
      if (!db.users.some((u) => u.id === userId)) fail('That member could not be found', 404);
      const has = db.follows.some((f) => f.followerId === me!.id && f.followeeId === userId);
      if (on && !has) {
        db.follows.push({ followerId: me!.id, followeeId: userId, createdAt: new Date().toISOString() });
        scheduleFollowBack(db, me!.id, userId);
      }
      if (!on) db.follows = db.follows.filter((f) => !(f.followerId === me!.id && f.followeeId === userId));
      return { stats: stats(db, userId, me!.id) };
    }, { write: true });
  }

  static getFollowList(userId: string, which: 'followers' | 'following'): Promise<{ users: User[] }> {
    return call((db) => {
      const ids = which === 'followers'
        ? db.follows.filter((f) => f.followeeId === userId).map((f) => f.followerId)
        : db.follows.filter((f) => f.followerId === userId).map((f) => f.followeeId);
      return { users: ids.map((id) => userById(db, id)).filter((u): u is User => !!u) };
    });
  }

  static async uploadPhoto(file: File, square = true): Promise<{ url: string }> {
    await call(() => null);
    return { url: await readImage(file, square) };
  }

  // Clubs
  static listClubs(filters: { q?: string; category?: string } = {}): Promise<{ clubs: Club[] }> {
    return call((db, me) => {
      const q = (filters.q ?? '').trim().toLowerCase();
      const rows = db.clubs
        .filter((c) => !filters.category || c.category === filters.category)
        .filter((c) => !q || [c.name, c.tagline, c.category, c.description].some((s) => s.toLowerCase().includes(q)))
        .map((c) => toClub(db, c, me!.id))
        .sort((a, b) => b.memberCount - a.memberCount || a.name.localeCompare(b.name));
      return { clubs: rows };
    });
  }

  /** Clubs to suggest, ranked by how many of the person's interests they touch. */
  static suggestedClubs(): Promise<{ clubs: Club[] }> {
    return call((db, me) => {
      const mine = new Set(db.memberships.filter((m) => m.userId === me!.id).map((m) => m.clubId));
      const interests = me!.interests.map((i) => i.toLowerCase());
      const score = (c: StoredClub) => {
        const text = `${c.name} ${c.tagline} ${c.description} ${c.category}`.toLowerCase();
        return interests.reduce((n, i) => n + (i.split(/[\s-]+/).some((w) => w.length > 3 && text.includes(w.replace(/s$/, ''))) ? 1 : 0), 0);
      };
      const clubs = db.clubs
        .filter((c) => !mine.has(c.id))
        .map((c) => ({ c, s: score(c) }))
        .sort((a, b) => b.s - a.s)
        .map(({ c }) => toClub(db, c, me!.id));
      return { clubs };
    });
  }

  static getClub(id: string): Promise<{ club: Club; canManage: boolean; isFounder: boolean }> {
    return call((db, me) => {
      const c = db.clubs.find((x) => x.id === id) ?? fail('That club could not be found', 404);
      const m = activeMembership(db, me!.id, id);
      return { club: toClub(db, c, me!.id), canManage: isOfficer(db, me!.id, id), isFounder: m?.role === 'founder' };
    });
  }

  static createClub(input: ClubInput): Promise<{ club: Club }> {
    return call((db, me) => {
      const name = clean(input.name, 60, 'Club name', 2);
      if (db.clubs.some((c) => c.name.toLowerCase() === name.toLowerCase())) fail('A club with that name already exists', 409);
      if (!(CATEGORIES as readonly string[]).includes(input.category)) fail('Choose a category');
      const access = input.access === 'application' ? 'application' : 'open';
      const tiers = cleanTiers(input.tiers);
      const club: StoredClub = {
        id: uid(),
        name,
        tagline: clean(input.tagline, 80, 'Tagline'),
        description: clean(input.description, 1000, 'Description'),
        category: input.category as StoredClub['category'],
        city: clean(input.city, 60, 'City', 1),
        foundedYear: new Date().getFullYear(),
        ownerId: me!.id,
        access,
        joinQuestion: access === 'application' ? clean(input.joinQuestion, 140, 'Application question', 1) : undefined,
        colors: cleanColors(input.colors),
        monogram: cleanMonogram(input.monogram),
        tiers,
        createdAt: new Date().toISOString(),
      };
      db.clubs.push(club);
      const top = tiers.reduce((a, b) => (b.price > a.price ? b : a));
      db.memberships.push({ id: uid(), userId: me!.id, clubId: club.id, tierId: top.id, role: 'founder', status: 'active', number: 1, joinedAt: club.createdAt });
      getOrCreateThread(db, { type: 'club', clubId: club.id, title: club.name, dedupeKey: clubKey(club.id), participants: [] });
      return { club: toClub(db, club, me!.id) };
    }, { write: true });
  }

  static updateClub(id: string, patch: Partial<ClubInput>): Promise<{ club: Club }> {
    return call((db, me) => {
      const c = db.clubs.find((x) => x.id === id) ?? fail('That club could not be found', 404);
      if (!isOfficer(db, me!.id, id)) fail('Only the founder and officers can edit this club', 403);
      if (patch.tagline !== undefined) c.tagline = clean(patch.tagline, 80, 'Tagline');
      if (patch.description !== undefined) c.description = clean(patch.description, 1000, 'Description');
      if (patch.colors !== undefined) c.colors = cleanColors(patch.colors);
      if (patch.monogram !== undefined) c.monogram = cleanMonogram(patch.monogram);
      if (patch.access !== undefined) c.access = patch.access === 'application' ? 'application' : 'open';
      if (patch.joinQuestion !== undefined || patch.access !== undefined) {
        c.joinQuestion = c.access === 'application' ? clean(patch.joinQuestion ?? c.joinQuestion, 140, 'Application question', 1) : undefined;
      }
      return { club: toClub(db, c, me!.id) };
    }, { write: true });
  }

  static joinClub(clubId: string, tierId: string, answer?: string): Promise<{ membership: Membership }> {
    return call((db, me) => {
      const c = db.clubs.find((x) => x.id === clubId) ?? fail('That club could not be found', 404);
      const existing = db.memberships.find((m) => m.userId === me!.id && m.clubId === clubId);
      if (existing?.status === 'active') fail(`You’re already a member of ${c.name}`, 409);
      if (existing?.status === 'pending') fail('Your application is already with the founder', 409);
      if (!c.tiers.some((t) => t.id === tierId)) fail('Choose a membership tier');
      const m: Membership = {
        id: uid(), userId: me!.id, clubId, tierId, role: 'member',
        status: c.access === 'open' ? 'active' : 'pending',
        number: null, joinedAt: new Date().toISOString(),
      };
      if (c.access === 'application') {
        m.answer = clean(answer, 500, 'Your answer', 2);
      } else {
        m.number = nextMemberNumber(db, clubId);
      }
      db.memberships.push(m);
      if (m.status === 'pending') scheduleReview(db, m.id);
      return { membership: m };
    }, { write: true });
  }

  static changeTier(clubId: string, tierId: string): Promise<{ membership: Membership }> {
    return call((db, me) => {
      const c = db.clubs.find((x) => x.id === clubId) ?? fail('That club could not be found', 404);
      const m = activeMembership(db, me!.id, clubId) ?? fail('Join the club first', 403);
      if (!c.tiers.some((t) => t.id === tierId)) fail('Choose a membership tier');
      m.tierId = tierId;
      return { membership: m };
    }, { write: true });
  }

  static leaveClub(clubId: string): Promise<{ success: boolean }> {
    return call((db, me) => {
      const m = db.memberships.find((x) => x.userId === me!.id && x.clubId === clubId) ?? fail('You’re not in this club', 404);
      if (m.role === 'founder') fail('Founders can’t leave their own club. Make another member founder first.', 409);
      db.memberships = db.memberships.filter((x) => x !== m);
      // Your answers to its members-only events go with you.
      const evIds = new Set(db.events.filter((e) => e.clubId === clubId && e.membersOnly).map((e) => e.id));
      db.rsvps = db.rsvps.filter((r) => !(r.userId === me!.id && evIds.has(r.eventId)));
      return { success: true };
    }, { write: true });
  }

  static getMembers(clubId: string): Promise<{ members: MemberEntry[]; pending: MemberEntry[] }> {
    return call((db, me) => {
      const c = db.clubs.find((x) => x.id === clubId) ?? fail('That club could not be found', 404);
      const entry = (m: Membership): MemberEntry => ({ membership: m, user: userById(db, m.userId)!, tier: c.tiers.find((t) => t.id === m.tierId) });
      const order = { founder: 0, officer: 1, member: 2 } as const;
      const members = db.memberships
        .filter((m) => m.clubId === clubId && m.status === 'active')
        .sort((a, b) => order[a.role] - order[b.role] || (a.number ?? 0) - (b.number ?? 0))
        .map(entry);
      const pending = isOfficer(db, me!.id, clubId) ? db.memberships.filter((m) => m.clubId === clubId && m.status === 'pending').map(entry) : [];
      return { members, pending };
    });
  }

  static reviewApplication(membershipId: string, approve: boolean): Promise<{ success: boolean }> {
    return call((db, me) => {
      const m = db.memberships.find((x) => x.id === membershipId) ?? fail('That application could not be found', 404);
      if (!isOfficer(db, me!.id, m.clubId)) fail('Only the founder and officers review applications', 403);
      if (m.status !== 'pending') fail('That application was already reviewed', 409);
      if (approve) {
        m.status = 'active';
        m.number = nextMemberNumber(db, m.clubId);
        m.joinedAt = new Date().toISOString();
      } else {
        db.memberships = db.memberships.filter((x) => x !== m);
      }
      db.queue = db.queue.filter((a) => !(a.kind === 'approve' && a.membershipId === membershipId));
      return { success: true };
    }, { write: true });
  }

  static setRole(membershipId: string, role: 'officer' | 'member'): Promise<{ success: boolean }> {
    return call((db, me) => {
      const m = db.memberships.find((x) => x.id === membershipId) ?? fail('That member could not be found', 404);
      if (activeMembership(db, me!.id, m.clubId)?.role !== 'founder') fail('Only the founder can appoint officers', 403);
      if (m.role === 'founder') fail('The founder’s role can’t be changed here', 409);
      m.role = role;
      return { success: true };
    }, { write: true });
  }

  static getMyMemberships(): Promise<{ memberships: Array<{ membership: Membership; club: Club }> }> {
    return call((db, me) => ({
      memberships: db.memberships
        .filter((m) => m.userId === me!.id)
        .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt))
        .map((m) => ({ membership: m, club: toClub(db, db.clubs.find((c) => c.id === m.clubId)!, me!.id) })),
    }));
  }

  // Events
  static listEvents(filters: { clubId?: string; scope?: 'upcoming' | 'past' | 'going' | 'my-clubs'; when?: 'tonight' | 'weekend' | 'week'; category?: string; q?: string; free?: boolean } = {}): Promise<{ events: ClubEvent[] }> {
    return call((db, me) => {
      const scope = filters.scope ?? 'upcoming';
      const q = (filters.q ?? '').trim().toLowerCase();
      const myClubs = new Set(db.memberships.filter((m) => m.userId === me!.id && m.status === 'active').map((m) => m.clubId));
      const myAnswers = new Map(db.rsvps.filter((r) => r.userId === me!.id).map((r) => [r.eventId, r.status]));
      let rows = db.events.filter((e) => !filters.clubId || e.clubId === filters.clubId);
      if (scope === 'past') rows = rows.filter(isPast).sort((a, b) => b.startsAt.localeCompare(a.startsAt));
      else {
        rows = rows.filter((e) => !isPast(e)).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
        if (scope === 'going') rows = rows.filter((e) => ['going', 'waitlist'].includes(myAnswers.get(e.id) ?? '') && !e.canceled);
        if (scope === 'my-clubs') rows = rows.filter((e) => myClubs.has(e.clubId) || myAnswers.has(e.id));
      }
      if (filters.when) rows = rows.filter((e) => inWindow(e.startsAt, filters.when!));
      if (filters.category) rows = rows.filter((e) => db.clubs.find((c) => c.id === e.clubId)?.category === filters.category);
      if (filters.free) rows = rows.filter((e) => e.ticketTypes.some((t) => t.price === 0 && !t.membersOnly) || (e.ticketTypes.some((t) => t.price === 0) && myClubs.has(e.clubId)));
      if (q) rows = rows.filter((e) => [e.title, e.venue, e.description, db.clubs.find((c) => c.id === e.clubId)?.name ?? ''].some((x) => x.toLowerCase().includes(q)));
      return { events: rows.map((e) => toEvent(db, e, me!)) };
    });
  }

  static getEvent(id: string): Promise<{ event: ClubEvent; guests: Array<{ user: User; rsvp: Rsvp }> }> {
    return call((db, me) => {
      const e = db.events.find((x) => x.id === id) ?? fail('That event could not be found', 404);
      const guests = db.rsvps
        .filter((r) => r.eventId === id && r.status === 'going')
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map((r) => ({ user: userById(db, r.userId)!, rsvp: r }))
        .filter((g) => g.user);
      return { event: toEvent(db, e, me!), guests };
    });
  }

  static createEvent(input: EventInput): Promise<{ event: ClubEvent }> {
    return call((db, me) => {
      const club = db.clubs.find((c) => c.id === input.clubId) ?? fail('Choose a club to host this event', 404);
      if (!isOfficer(db, me!.id, club.id)) fail('Only the founder and officers can host events', 403);
      const start = new Date(input.startsAt);
      const end = new Date(input.endsAt);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) fail('Add a date and start and end times');
      if (start.getTime() < Date.now()) fail('The event has to start in the future');
      if (end <= start) fail('The end time has to be after the start time');
      if (!(DRESS_CODES as readonly string[]).includes(input.dressCode)) fail('Choose a dress code');
      const capacity = input.capacity == null || (input.capacity as unknown) === '' ? null : Number(input.capacity);
      if (capacity !== null && (!Number.isInteger(capacity) || capacity < 2 || capacity > 1000)) fail('Capacity is a whole number from 2 to 1,000, or leave it empty');
      const ev: StoredEvent = {
        id: uid(),
        clubId: club.id,
        hostId: me!.id,
        title: clean(input.title, 80, 'Title', 3),
        description: clean(input.description, 1500, 'Description'),
        startsAt: start.toISOString(),
        endsAt: end.toISOString(),
        venue: clean(input.venue, 80, 'Venue', 2),
        address: clean(input.address, 120, 'Address'),
        dressCode: input.dressCode as StoredEvent['dressCode'],
        capacity,
        membersOnly: !!input.membersOnly,
        ticketTypes: cleanTicketTypes(input.ticketTypes, !!input.membersOnly),
        createdAt: new Date().toISOString(),
      };
      db.events.push(ev);
      setRsvp(db, ev, me!.id, 'going', 0); // the host is on their own guest list
      scheduleRsvpWave(db, ev.id, me!.id);
      return { event: toEvent(db, ev, me!) };
    }, { write: true });
  }

  static cancelEvent(id: string): Promise<{ success: boolean }> {
    return call((db, me) => {
      const e = db.events.find((x) => x.id === id) ?? fail('That event could not be found', 404);
      if (!isOfficer(db, me!.id, e.clubId) && e.hostId !== me!.id) fail('Only the host and officers can cancel this event', 403);
      e.canceled = true;
      db.queue = db.queue.filter((a) => !(a.kind === 'rsvp' && a.eventId === id));
      return { success: true };
    }, { write: true });
  }

  /**
   * Get tickets, save an event for later, or say you can't make it. Tickets
   * are checked against the event's ticket types, membership and guest limits;
   * a sold-out event puts you on the waitlist instead.
   */
  static rsvp(eventId: string, status: 'going' | 'maybe' | 'declined', guests = 0, ticketTypeId?: string): Promise<{ rsvp: Rsvp }> {
    return call((db, me) => {
      const e = db.events.find((x) => x.id === eventId) ?? fail('That event could not be found', 404);
      const club = db.clubs.find((c) => c.id === e.clubId)!;
      if (e.canceled) fail('This event was canceled', 409);
      if (isPast(e)) fail('This event has already happened', 409);
      const m = activeMembership(db, me!.id, e.clubId);
      if (e.membersOnly && !m) fail(`This one is for members of ${club.name}. Join to get tickets.`, 403);
      const g = status === 'going' ? Number(guests) : 0;
      if (!Number.isInteger(g) || g < 0) fail('Guests must be a whole number');
      let type: TicketType | undefined;
      if (status === 'going') {
        type = e.ticketTypes.find((t) => t.id === ticketTypeId) ?? (ticketTypeId ? fail('Choose a ticket type') : e.ticketTypes.find((t) => !t.membersOnly || m));
        if (!type) fail('Choose a ticket type');
        if (type!.membersOnly && !m) fail(`${type!.name} tickets are for members of ${club.name}`, 403);
        const tier = m ? club.tiers.find((t) => t.id === m.tierId) : undefined;
        // Member tickets: your tier's guest passes. Public tickets: up to four per order.
        const allowed = type!.membersOnly ? tier?.guestPasses ?? 0 : MAX_TICKETS_PER_ORDER - 1;
        if (g > allowed) {
          fail(type!.membersOnly
            ? allowed === 0 ? 'Your membership doesn’t include guests for this club' : `Your ${tier!.name} membership includes up to ${allowed} ${allowed === 1 ? 'guest' : 'guests'}`
            : `You can get up to ${MAX_TICKETS_PER_ORDER} tickets per order`);
        }
      }
      const current = db.rsvps.find((r) => r.eventId === eventId && r.userId === me!.id);
      if (status === 'going' && current?.status === 'going' && e.capacity != null && seatsTaken(db, e.id, me!.id) + 1 + g > e.capacity) {
        const room = e.capacity - seatsTaken(db, e.id, me!.id) - 1;
        fail(room <= 0 ? 'There’s no room for more tickets at this event' : `There’s room for ${room} more ${room === 1 ? 'ticket' : 'tickets'}`);
      }
      return { rsvp: setRsvp(db, e, me!.id, status, g, type?.id) };
    }, { write: true });
  }

  /** Your tickets: upcoming (held or waitlisted), saved for later, or past. */
  static getMyTickets(scope: 'upcoming' | 'saved' | 'past'): Promise<{ events: ClubEvent[] }> {
    return call((db, me) => {
      const mine = db.rsvps.filter((r) => r.userId === me!.id);
      const want = scope === 'saved' ? ['maybe'] : scope === 'past' ? ['going'] : ['going', 'waitlist'];
      const rows = db.events
        .filter((e) => mine.some((r) => r.eventId === e.id && want.includes(r.status)))
        .filter((e) => (scope === 'past' ? isPast(e) : !isPast(e)))
        .sort((a, b) => (scope === 'past' ? b.startsAt.localeCompare(a.startsAt) : a.startsAt.localeCompare(b.startsAt)));
      return { events: rows.map((e) => toEvent(db, e, me!)) };
    });
  }

  // Posts
  /** Home feed: your clubs' posts, people you follow, and your own. */
  static getFeed(): Promise<{ posts: Post[] }> {
    return call((db, me) => {
      const clubs = new Set(db.memberships.filter((m) => m.userId === me!.id && m.status === 'active').map((m) => m.clubId));
      const following = new Set(db.follows.filter((f) => f.followerId === me!.id).map((f) => f.followeeId));
      return {
        posts: db.posts
          .filter((p) => (p.clubId ? clubs.has(p.clubId) : following.has(p.authorId) || p.authorId === me!.id))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .slice(0, 30)
          .map((p) => toPost(db, p, me!.id)),
      };
    });
  }

  /** Photos to browse in Discover: public posts with a photo, newest first. */
  static getDiscoverPhotos(): Promise<{ posts: Post[] }> {
    return call((db, me) => ({
      posts: db.posts
        .filter((p) => p.photo && canSeePost(db, p, me!.id))
        .sort((a, b) => b.likes.length - a.likes.length || b.createdAt.localeCompare(a.createdAt))
        .map((p) => toPost(db, p, me!.id)),
    }));
  }

  static getUserPosts(userId: string): Promise<{ posts: Post[] }> {
    return call((db, me) => ({
      posts: db.posts
        .filter((p) => p.authorId === userId && canSeePost(db, p, me!.id))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((p) => toPost(db, p, me!.id)),
    }));
  }

  static getClubPosts(clubId: string): Promise<{ posts: Post[]; membersOnly: boolean }> {
    return call((db, me) => {
      const member = !!activeMembership(db, me!.id, clubId);
      return {
        membersOnly: !member,
        posts: db.posts
          .filter((p) => p.clubId === clubId && canSeePost(db, p, me!.id))
          .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt))
          .map((p) => toPost(db, p, me!.id)),
      };
    });
  }

  static getPost(postId: string): Promise<{ post: Post; comments: Comment[] }> {
    return call((db, me) => {
      const p = db.posts.find((x) => x.id === postId) ?? fail('That post could not be found', 404);
      if (!canSeePost(db, p, me!.id)) fail('Join the club to see this post', 403);
      const comments = db.comments
        .filter((c) => c.postId === postId)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map((c) => ({ ...c, author: userById(db, c.authorId) }));
      return { post: toPost(db, p, me!.id), comments };
    });
  }

  static createPost(input: { clubId?: string | null; body: string; photo?: string; kind?: 'note' | 'announcement' }): Promise<{ post: Post }> {
    return call((db, me) => {
      const clubId = input.clubId || null;
      const kind = input.kind === 'announcement' ? 'announcement' : 'note';
      if (clubId && !activeMembership(db, me!.id, clubId)) fail('Join the club to post there', 403);
      if (kind === 'announcement' && (!clubId || !isOfficer(db, me!.id, clubId))) fail('Only the founder and officers post club notices', 403);
      if (input.photo && !input.photo.startsWith('data:image/jpeg')) fail('Upload a photo from your device');
      const body = clean(input.body, 1000, 'Caption', input.photo ? 0 : 1);
      if (!body && !input.photo) fail('Add a photo or write something');
      const post: StoredPost = { id: uid(), clubId, authorId: me!.id, body, photo: input.photo || undefined, kind, pinned: false, likes: [], createdAt: new Date().toISOString() };
      db.posts.push(post);
      scheduleLikes(db, post);
      return { post: toPost(db, post, me!.id) };
    }, { write: true });
  }

  static toggleLike(postId: string): Promise<{ post: Post }> {
    return call((db, me) => {
      const p = db.posts.find((x) => x.id === postId) ?? fail('That post could not be found', 404);
      if (!canSeePost(db, p, me!.id)) fail('Join the club to react to posts', 403);
      if (p.clubId && p.kind === 'note' && !activeMembership(db, me!.id, p.clubId)) fail('Join the club to react to posts', 403);
      p.likes = p.likes.includes(me!.id) ? p.likes.filter((x) => x !== me!.id) : [...p.likes, me!.id];
      return { post: toPost(db, p, me!.id) };
    }, { write: true });
  }

  static addComment(postId: string, body: string): Promise<{ comment: Comment }> {
    return call((db, me) => {
      const p = db.posts.find((x) => x.id === postId) ?? fail('That post could not be found', 404);
      if (!canSeePost(db, p, me!.id) || (p.clubId && !activeMembership(db, me!.id, p.clubId))) fail('Join the club to comment', 403);
      const c = { id: uid(), postId, authorId: me!.id, body: clean(body, 500, 'Comment', 1), createdAt: new Date().toISOString() };
      db.comments.push(c);
      scheduleCommentReply(db, postId, me!.id);
      return { comment: { ...c, author: toUser(me!) } };
    }, { write: true });
  }

  static deleteComment(commentId: string): Promise<{ success: boolean }> {
    return call((db, me) => {
      const c = db.comments.find((x) => x.id === commentId) ?? fail('That comment could not be found', 404);
      const p = db.posts.find((x) => x.id === c.postId);
      if (c.authorId !== me!.id && p?.authorId !== me!.id) fail('You can only delete your own comments', 403);
      db.comments = db.comments.filter((x) => x !== c);
      return { success: true };
    }, { write: true });
  }

  static togglePin(postId: string): Promise<{ post: Post }> {
    return call((db, me) => {
      const p = db.posts.find((x) => x.id === postId) ?? fail('That post could not be found', 404);
      if (!p.clubId || !isOfficer(db, me!.id, p.clubId)) fail('Only the founder and officers pin posts', 403);
      p.pinned = !p.pinned;
      return { post: toPost(db, p, me!.id) };
    }, { write: true });
  }

  static deletePost(postId: string): Promise<{ success: boolean }> {
    return call((db, me) => {
      const p = db.posts.find((x) => x.id === postId) ?? fail('That post could not be found', 404);
      if (p.authorId !== me!.id && !(p.clubId && isOfficer(db, me!.id, p.clubId))) fail('You can only delete your own posts', 403);
      db.posts = db.posts.filter((x) => x !== p);
      db.comments = db.comments.filter((c) => c.postId !== p.id);
      return { success: true };
    }, { write: true });
  }

  // Messages
  static getThreads(): Promise<{ threads: Thread[] }> {
    return call((db, me) => ({
      threads: db.threads
        .filter((t) => canSeeThread(db, t, me!.id) && (t.type !== 'dm' || db.messages.some((m) => m.threadId === t.id)))
        .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt))
        .map(toThread),
    }));
  }

  static openDm(userId: string): Promise<{ thread: Thread }> {
    return call((db, me) => {
      if (userId === me!.id) fail('You can’t message yourself');
      if (!db.users.some((u) => u.id === userId)) fail('That member could not be found', 404);
      return { thread: toThread(getOrCreateThread(db, { type: 'dm', dedupeKey: dmKey(me!.id, userId), participants: [me!.id, userId] })) };
    }, { write: true });
  }

  static openClubChat(clubId: string): Promise<{ thread: Thread }> {
    return call((db, me) => {
      const c = db.clubs.find((x) => x.id === clubId) ?? fail('That club could not be found', 404);
      if (!activeMembership(db, me!.id, clubId)) fail('Join the club to use its chat', 403);
      return { thread: toThread(getOrCreateThread(db, { type: 'club', clubId, title: c.name, dedupeKey: clubKey(clubId), participants: [] })) };
    }, { write: true });
  }

  static getMessages(threadId: string): Promise<{ thread: Thread; messages: Message[] }> {
    return call((db, me) => {
      const t = db.threads.find((x) => x.id === threadId) ?? fail('That conversation could not be found', 404);
      if (!canSeeThread(db, t, me!.id)) fail('You’re not part of this conversation', 403);
      return { thread: toThread(t), messages: db.messages.filter((m) => m.threadId === threadId).sort((a, b) => a.createdAt.localeCompare(b.createdAt)) };
    });
  }

  static sendMessage(threadId: string, content: string): Promise<{ message: Message }> {
    return call((db, me) => {
      const text = clean(content, 2000, 'Message', 1);
      const t = db.threads.find((x) => x.id === threadId) ?? fail('That conversation could not be found', 404);
      if (!canSeeThread(db, t, me!.id)) fail('You’re not part of this conversation', 403);
      const message = insertMessage(db, threadId, me!.id, text);
      scheduleReply(db, t, me!.id, text);
      return { message };
    }, { write: true });
  }

  static getUser(userId: string): Promise<{ user: User | null }> {
    return call((db) => ({ user: userById(db, userId) ?? null }));
  }
}
