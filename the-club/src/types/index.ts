export type UserRole = 'admin' | 'general';

export interface User {
  id: string;
  email: string;
  name: string;
  handle: string;
  pronouns?: string;
  city?: string;
  bio?: string;
  interests: string[];
  photoUrl?: string;
  role: UserRole;
  onboarded: boolean;
  createdAt: string;
}

export const CATEGORIES = [
  'Social',
  'Food & drink',
  'Music & nightlife',
  'Sports & fitness',
  'Books & ideas',
  'Games',
  'Outdoors',
  'Tech',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const INTERESTS = [
  'Black-tie evenings',
  'Supper clubs',
  'Wine',
  'Cocktails',
  'Jazz',
  'Vinyl',
  'Running',
  'Swimming',
  'Chess',
  'Book clubs',
  'Design',
  'Front-end',
  'Photography',
  'Travel',
] as const;

export const DRESS_CODES = ['Black tie', 'Cocktail', 'Smart casual', 'Casual', 'Athletic'] as const;
export type DressCode = (typeof DRESS_CODES)[number];

export interface Tier {
  id: string;
  name: string;
  /** Monthly dues in US dollars; 0 is free. */
  price: number;
  perks: string[];
  /** Plus-ones a member on this tier may bring to each event. */
  guestPasses: number;
}

export type ClubAccess = 'open' | 'application';
export type ClubRole = 'founder' | 'officer' | 'member';

export interface Membership {
  id: string;
  userId: string;
  clubId: string;
  tierId: string;
  role: ClubRole;
  status: 'active' | 'pending';
  /** Member number, assigned on approval. */
  number: number | null;
  answer?: string;
  joinedAt: string;
}

export interface Club {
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
  /** Wax seal and ribbon colors, first is the seal. */
  colors: [string, string, string];
  monogram: string;
  coverPhoto?: string;
  tiers: Tier[];
  createdAt: string;
  memberCount: number;
  myMembership: Membership | null;
}

export interface MemberEntry {
  membership: Membership;
  user: User;
  tier: Tier | undefined;
}

export interface TicketType {
  id: string;
  name: string;
  /** Price per ticket in US dollars; 0 is free. */
  price: number;
  /** Only active members of the hosting club can buy this ticket. */
  membersOnly: boolean;
}

/** going = holds tickets, maybe = saved for later, waitlist = event was full. */
export type RsvpStatus = 'going' | 'maybe' | 'declined' | 'waitlist';

export interface Rsvp {
  eventId: string;
  userId: string;
  status: RsvpStatus;
  /** Extra tickets beyond your own. */
  guests: number;
  ticketTypeId?: string;
  /** Door code printed on the ticket and in its QR code. */
  code?: string;
  /** Order total in US dollars. */
  total?: number;
  createdAt: string;
}

export interface ClubEvent {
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
  club: Club;
  /** Places taken: everyone going plus their guests. */
  taken: number;
  goingCount: number;
  maybeCount: number;
  waitlistCount: number;
  myRsvp: Rsvp | null;
  /** Position on the waitlist, 1-based, when myRsvp is waitlisted. */
  myWaitlistPosition: number | null;
  canManage: boolean;
}

export interface Post {
  id: string;
  /** null = posted to the author's own profile. */
  clubId: string | null;
  authorId: string;
  body: string;
  photo?: string;
  kind: 'note' | 'announcement';
  pinned: boolean;
  createdAt: string;
  likeCount: number;
  likedByMe: boolean;
  commentCount: number;
  author?: User;
  club?: Pick<Club, 'id' | 'name' | 'colors' | 'monogram'>;
}

export interface Comment {
  id: string;
  postId: string;
  authorId: string;
  body: string;
  createdAt: string;
  author?: User;
}

export interface ProfileStats {
  posts: number;
  followers: number;
  following: number;
  isFollowing: boolean;
  followsYou: boolean;
}

export interface Thread {
  id: string;
  type: 'dm' | 'club' | 'support';
  clubId?: string;
  title?: string;
  participants: string[];
  lastMessage?: string;
  lastMessageAt: string;
  createdAt: string;
}

export interface Message {
  id: string;
  threadId: string;
  senderId: string;
  content: string;
  createdAt: string;
}
