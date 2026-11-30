import type { User, Membership, Rsvp, Message } from '@/types';
import type { Category, ClubAccess, DressCode, Tier, TicketType } from '@/types';

export type StoredUser = User & {
  /** Simulated member: replies to messages, approves applications, RSVPs on its own. */
  bot?: boolean;
};

export interface StoredClub {
  id: string;
  name: string;
  tagline: string;
  description: string;
  category: Category;
  city: string;
  foundedYear: number;
  ownerId: string;
  access: ClubAccess;
  joinQuestion?: string;
  colors: [string, string, string];
  monogram: string;
  coverPhoto?: string;
  tiers: Tier[];
  createdAt: string;
}

export interface StoredEvent {
  id: string;
  clubId: string;
  hostId: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  venue: string;
  address?: string;
  dressCode: DressCode;
  capacity: number | null;
  membersOnly: boolean;
  coverPhoto?: string;
  canceled?: boolean;
  ticketTypes: TicketType[];
  createdAt: string;
}

export interface StoredPost {
  id: string;
  clubId: string | null;
  authorId: string;
  body: string;
  photo?: string;
  kind: 'note' | 'announcement';
  pinned: boolean;
  likes: string[];
  createdAt: string;
}

export interface StoredThread {
  id: string;
  type: 'dm' | 'club' | 'support';
  clubId?: string;
  title?: string;
  dedupeKey: string;
  participants: string[];
  lastMessage?: string;
  lastMessageAt: string;
  createdAt: string;
}

/** Something a simulated member will do a few seconds from now. */
export type DemoAction =
  | { at: number; kind: 'reply'; threadId: string; fromId: string; text: string }
  | { at: number; kind: 'approve'; membershipId: string }
  | { at: number; kind: 'rsvp'; eventId: string; userId: string; status: 'going' | 'maybe'; guests: number }
  | { at: number; kind: 'like'; postId: string; userId: string }
  | { at: number; kind: 'comment'; postId: string; userId: string; text: string }
  | { at: number; kind: 'follow'; followerId: string; followeeId: string };

export interface StoredComment {
  id: string;
  postId: string;
  authorId: string;
  body: string;
  createdAt: string;
}

export interface DemoDb {
  version: 1;
  users: StoredUser[];
  /** userId → SHA-256 of "theclub:" + password. Local only, never sent anywhere. */
  passwords: Record<string, string>;
  clubs: StoredClub[];
  memberships: Membership[];
  events: StoredEvent[];
  rsvps: Rsvp[];
  posts: StoredPost[];
  comments: StoredComment[];
  follows: Array<{ followerId: string; followeeId: string; createdAt: string }>;
  threads: StoredThread[];
  messages: Message[];
  queue: DemoAction[];
}
