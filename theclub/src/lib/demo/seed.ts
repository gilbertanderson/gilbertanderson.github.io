// Seed data for the static demo: eight Austin clubs, their members, events,
// board posts and a little chat history. Every date is relative to the moment
// the demo is first opened, so the calendar never looks stale.

import type { Membership, Rsvp, Message, Tier, TicketType } from '@/types';
import type { DemoDb, StoredClub, StoredComment, StoredEvent, StoredPost, StoredThread, StoredUser } from './types';
import { ticketCode } from './codes';

import { APP_NAME } from '@/brand';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export const CONCIERGE_ID = 'club-concierge';

export const CLUB = {
  gilded: 'club-gilded-lift',
  oxblood: 'club-oxblood-supper',
  run: 'club-lady-bird-run',
  books: 'club-second-chapter',
  chess: 'club-rook-pawn',
  velvet: 'club-velvet-room',
  fe: 'club-front-end-atx',
  swim: 'club-barton-swim',
} as const;

/** Photos ship in public/photos and are referenced as photo:<name>. */
export const PHOTO = {
  gala: 'photo:black-tie-gala',
  coupes: 'photo:gala-coupes',
  chandelier: 'photo:gala-chandelier',
  supper: 'photo:supper-invitation',
  seal: 'photo:supper-seal',
} as const;

const tt = (id: string, name: string, price: number, membersOnly = false): TicketType => ({ id, name, price, membersOnly });

const tier = (id: string, name: string, price: number, guestPasses: number, perks: string[]): Tier => ({ id, name, price, guestPasses, perks });

export function buildSeed(now = Date.now()): DemoDb {
  const ago = (ms: number) => new Date(now - ms).toISOString();
  // A clock time n days from today, so events land at sensible hours.
  const at = (days: number, hour: number, minute = 0) => {
    const d = new Date(now + days * DAY);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  };

  const person = (id: string, name: string, handle: string, city: string, bio: string, interests: string[], pronouns = ''): StoredUser => ({
    id, email: `${handle}@theclub.example`, name, handle, pronouns, city, bio, interests, photoUrl: '', role: 'general', onboarded: true, createdAt: ago(300 * DAY), bot: true,
  });

  const users: StoredUser[] = [
    { ...person(CONCIERGE_ID, `${APP_NAME} Concierge`, 'concierge', 'Austin, TX', 'Questions about the demo? Ask here.', []), role: 'admin' },
    person('u-simone', 'Simone Okafor', 'simone', 'Austin, TX', 'Founder of The Gilded Lift. Believes every elevator ride deserves a dress code.', ['Black-tie evenings', 'Cocktails', 'Jazz'], 'she/her'),
    person('u-marcus', 'Marcus Bell', 'marcusbell', 'Austin, TX', 'Tuxedo on standby. Officer at The Gilded Lift.', ['Black-tie evenings', 'Wine', 'Running'], 'he/him'),
    person('u-aaliyah', 'Aaliyah Grant', 'aaliyah', 'Austin, TX', 'Feathers, pearls and a very good playlist.', ['Black-tie evenings', 'Vinyl', 'Supper clubs'], 'she/her'),
    person('u-theo', 'Theo Laurent', 'theo', 'Austin, TX', 'Chef. Hosts Oxblood Supper Society, twelve seats at a time.', ['Supper clubs', 'Wine', 'Travel'], 'he/him'),
    person('u-priya', 'Priya Raman', 'priya', 'Austin, TX', 'Runs the Lady Bird loop before most people find their keys.', ['Running', 'Swimming', 'Travel'], 'she/her'),
    person('u-daniel', 'Daniel Kim', 'dkim', 'Austin, TX', 'Second Chapter host. Will lend you a book and expect it back.', ['Book clubs', 'Design', 'Chess'], 'he/him'),
    person('u-ines', 'Inès Moreau', 'ines', 'Austin, TX', 'Sommelier by day, supper club regular by night.', ['Wine', 'Supper clubs', 'Black-tie evenings'], 'she/her'),
    person('u-jordan', 'Jordan Hayes', 'jordan', 'Austin, TX', 'Rook & Pawn founder. Blitz specialist, endgame apologist.', ['Chess', 'Design'], 'they/them'),
    person('u-camille', 'Camille Durand', 'camille', 'Austin, TX', 'Keeper of the Velvet Room crates.', ['Vinyl', 'Jazz', 'Cocktails'], 'she/her'),
    person('u-ravi', 'Ravi Shah', 'ravi', 'Austin, TX', 'Organizes Front-End ATX. Design systems, accessibility, good coffee.', ['Front-end', 'Design', 'Photography'], 'he/him'),
    person('u-nora', 'Nora Lindqvist', 'nora', 'Austin, TX', 'Barton Springs, 68 degrees, every season.', ['Swimming', 'Running', 'Photography'], 'she/her'),
    person('u-malik', 'Malik Johnson', 'malik', 'Austin, TX', 'Here for the galas and the late-night tacos after.', ['Black-tie evenings', 'Jazz', 'Running'], 'he/him'),
    person('u-elena', 'Elena Ruiz', 'elena', 'Austin, TX', 'Photographer. Shoots the Gilded Lift soirées on film.', ['Photography', 'Black-tie evenings', 'Book clubs'], 'she/her'),
    person('u-sam', 'Sam Okoye', 'samokoye', 'Austin, TX', 'Front-end engineer, weekend chess hustler.', ['Front-end', 'Chess', 'Running'], 'he/him'),
  ];

  const clubs: StoredClub[] = [
    {
      id: CLUB.gilded, name: 'The Gilded Lift', tagline: 'A black-tie social club that meets between floors.',
      description: 'Monthly soirées in Austin’s grandest lobbies, a winter gala and a members’ board for everything in between. Dress code is part of the fun: black tie means black tie.',
      category: 'Social', city: 'Austin, TX', foundedYear: 2021, ownerId: 'u-simone', access: 'application',
      joinQuestion: 'Tell us about the best evening you’ve ever dressed up for.',
      colors: ['#9B1C26', '#C9A45C', '#0F0D0B'], monogram: 'GL', coverPhoto: PHOTO.gala, createdAt: ago(1800 * DAY),
      tiers: [
        tier('t-gl-assoc', 'Associate', 0, 0, ['Open evenings', 'The members’ board']),
        tier('t-gl-member', 'Member', 45, 1, ['Every soirée', 'One plus-one per event', 'Winter gala access']),
        tier('t-gl-patron', 'Patron', 150, 3, ['Reserved table at the gala', 'Three plus-ones per event', 'Early RSVP']),
      ],
    },
    {
      id: CLUB.oxblood, name: 'Oxblood Supper Society', tagline: 'Twelve seats, one long table, sealed invitations.',
      description: 'A roving supper club. Each dinner is announced by wax-sealed invitation, cooked by Theo and paired by Inès. Seats are limited and go to members first.',
      category: 'Food & drink', city: 'Austin, TX', foundedYear: 2019, ownerId: 'u-theo', access: 'application',
      joinQuestion: 'What would you bring to a table of twelve?',
      colors: ['#7E1A22', '#F2EADB', '#B89B62'], monogram: 'OS', coverPhoto: PHOTO.supper, createdAt: ago(2400 * DAY),
      tiers: [
        tier('t-os-guest', 'Guest list', 0, 0, ['Invitations to open suppers', 'Waitlist for members’ suppers']),
        tier('t-os-seat', 'Seat holder', 30, 1, ['One guaranteed seat a month', 'Bring a guest', 'Wine pairing included']),
      ],
    },
    {
      id: CLUB.run, name: 'Lady Bird Run Club', tagline: 'Saturday miles on the lake, coffee after.',
      description: 'All paces welcome. We run the Lady Bird Lake loop every Saturday at 7 and hit a trail once a month.',
      category: 'Sports & fitness', city: 'Austin, TX', foundedYear: 2017, ownerId: 'u-priya', access: 'open',
      colors: ['#1F4E79', '#F28C28', '#F2EADB'], monogram: 'LB', createdAt: ago(3000 * DAY),
      tiers: [
        tier('t-lb-runner', 'Runner', 0, 1, ['Every group run', 'Bring a friend']),
        tier('t-lb-supporter', 'Supporter', 8, 1, ['Club singlet', 'Post-run coffee on us']),
      ],
    },
    {
      id: CLUB.books, name: 'Second Chapter', tagline: 'A book club for people who finish the book.',
      description: 'One novel a month, one bar, one honest conversation. Picks rotate among members.',
      category: 'Books & ideas', city: 'Austin, TX', foundedYear: 2020, ownerId: 'u-daniel', access: 'open',
      colors: ['#2F5D50', '#E9DFC8', '#A8823F'], monogram: 'SC', createdAt: ago(1500 * DAY),
      tiers: [tier('t-sc-reader', 'Reader', 0, 1, ['Monthly meetings', 'Vote on the next pick'])],
    },
    {
      id: CLUB.chess, name: 'Rook & Pawn', tagline: 'Blitz nights and long games at the back bar.',
      description: 'Boards and clocks provided. Beginners get a mentor for the night; regulars get rated.',
      category: 'Games', city: 'Austin, TX', foundedYear: 2018, ownerId: 'u-jordan', access: 'open',
      colors: ['#2A2420', '#F7F2E8', '#8C1D25'], monogram: 'RP', createdAt: ago(2600 * DAY),
      tiers: [tier('t-rp-player', 'Player', 0, 1, ['Weekly blitz night', 'Club ladder'])],
    },
    {
      id: CLUB.velvet, name: 'The Velvet Room', tagline: 'Listening sessions for records that deserve silence.',
      description: 'A listening club. One album, start to finish, on a very good system, with the lights low and the phones away.',
      category: 'Music & nightlife', city: 'Austin, TX', foundedYear: 2022, ownerId: 'u-camille', access: 'application',
      joinQuestion: 'Which record would you play first?',
      colors: ['#4B2A6B', '#E3C99A', '#0F0D0B'], monogram: 'VR', createdAt: ago(1000 * DAY),
      tiers: [
        tier('t-vr-listener', 'Listener', 0, 0, ['Monthly listening sessions']),
        tier('t-vr-collector', 'Collector', 20, 1, ['Bring a record to the session', 'One plus-one', 'Pressing-night invitations']),
      ],
    },
    {
      id: CLUB.fe, name: 'Front-End ATX', tagline: 'Design systems, accessibility and the craft of the UI.',
      description: 'Talks, demos and a hallway track for people who build interfaces. Monthly at a rotating studio.',
      category: 'Tech', city: 'Austin, TX', foundedYear: 2016, ownerId: 'u-ravi', access: 'open',
      colors: ['#2D4E9B', '#4FB6A8', '#F2EADB'], monogram: 'FE', createdAt: ago(3500 * DAY),
      tiers: [tier('t-fe-member', 'Member', 0, 1, ['Monthly meetups', 'Speaker slots'])],
    },
    {
      id: CLUB.swim, name: 'Barton Springs Swim Society', tagline: 'Sixty-eight degrees, all year round.',
      description: 'Morning swims at the springs, a winter plunge and a lot of thermos coffee.',
      category: 'Outdoors', city: 'Austin, TX', foundedYear: 2015, ownerId: 'u-nora', access: 'open',
      colors: ['#0E6B82', '#E4694E', '#F8FCFD'], monogram: 'BS', createdAt: ago(3700 * DAY),
      tiers: [tier('t-bs-swimmer', 'Swimmer', 0, 1, ['Weekly swims', 'Winter plunge'])],
    },
  ];

  // [user, club, role, tierId]
  const roster: Array<[string, string, Membership['role'], string]> = [
    ['u-simone', CLUB.gilded, 'founder', 't-gl-patron'],
    ['u-marcus', CLUB.gilded, 'officer', 't-gl-patron'],
    ['u-aaliyah', CLUB.gilded, 'member', 't-gl-member'],
    ['u-malik', CLUB.gilded, 'member', 't-gl-member'],
    ['u-elena', CLUB.gilded, 'member', 't-gl-member'],
    ['u-ines', CLUB.gilded, 'member', 't-gl-assoc'],
    ['u-theo', CLUB.oxblood, 'founder', 't-os-seat'],
    ['u-ines', CLUB.oxblood, 'officer', 't-os-seat'],
    ['u-aaliyah', CLUB.oxblood, 'member', 't-os-seat'],
    ['u-simone', CLUB.oxblood, 'member', 't-os-guest'],
    ['u-elena', CLUB.oxblood, 'member', 't-os-seat'],
    ['u-malik', CLUB.oxblood, 'member', 't-os-seat'],
    ['u-marcus', CLUB.oxblood, 'member', 't-os-guest'],
    ['u-priya', CLUB.run, 'founder', 't-lb-supporter'],
    ['u-nora', CLUB.run, 'officer', 't-lb-supporter'],
    ['u-marcus', CLUB.run, 'member', 't-lb-runner'],
    ['u-malik', CLUB.run, 'member', 't-lb-runner'],
    ['u-sam', CLUB.run, 'member', 't-lb-runner'],
    ['u-daniel', CLUB.books, 'founder', 't-sc-reader'],
    ['u-elena', CLUB.books, 'member', 't-sc-reader'],
    ['u-ines', CLUB.books, 'member', 't-sc-reader'],
    ['u-jordan', CLUB.chess, 'founder', 't-rp-player'],
    ['u-sam', CLUB.chess, 'member', 't-rp-player'],
    ['u-daniel', CLUB.chess, 'member', 't-rp-player'],
    ['u-camille', CLUB.velvet, 'founder', 't-vr-collector'],
    ['u-aaliyah', CLUB.velvet, 'member', 't-vr-collector'],
    ['u-malik', CLUB.velvet, 'member', 't-vr-listener'],
    ['u-ravi', CLUB.fe, 'founder', 't-fe-member'],
    ['u-sam', CLUB.fe, 'officer', 't-fe-member'],
    ['u-jordan', CLUB.fe, 'member', 't-fe-member'],
    ['u-elena', CLUB.fe, 'member', 't-fe-member'],
    ['u-nora', CLUB.swim, 'founder', 't-bs-swimmer'],
    ['u-priya', CLUB.swim, 'member', 't-bs-swimmer'],
  ];
  const counters: Record<string, number> = {};
  const memberships: Membership[] = roster.map(([userId, clubId, role, tierId], i) => {
    counters[clubId] = (counters[clubId] ?? 0) + 1;
    return { id: `m-seed-${i}`, userId, clubId, role, tierId, status: 'active', number: counters[clubId], joinedAt: ago((600 - i * 15) * DAY) };
  });

  const ev = (id: string, clubId: string, hostId: string, title: string, description: string, startsAt: string, hours: number, venue: string, address: string, dressCode: StoredEvent['dressCode'], capacity: number | null, membersOnly: boolean, coverPhoto?: string): StoredEvent => ({
    id, clubId, hostId, title, description, startsAt, endsAt: new Date(new Date(startsAt).getTime() + hours * HOUR).toISOString(),
    venue, address, dressCode, capacity, membersOnly, coverPhoto, ticketTypes: [], createdAt: ago(10 * DAY),
  });

  const events: StoredEvent[] = [
    ev('e-winter-gala', CLUB.gilded, 'u-simone', 'The Winter Gala', 'Our biggest night of the year. Champagne on arrival, a jazz trio in the lobby and dancing until the lift stops running. Patrons have reserved tables.', at(12, 20), 5, 'The Driskill', '604 Brazos St', 'Black tie', 80, true, PHOTO.gala),
    ev('e-champagne-jazz', CLUB.gilded, 'u-marcus', 'Champagne & Jazz', 'An open evening for members and their friends. A trio, a tower of coupes and the good elevator.', at(4, 19, 30), 3, 'Hotel Ella', '1900 Rio Grande St', 'Cocktail', 40, false),
    ev('e-masquerade', CLUB.gilded, 'u-simone', 'Autumn Masquerade', 'Masks required, names optional.', at(-21, 20), 4, 'The Driskill', '604 Brazos St', 'Black tie', 70, true),
    ev('e-supper-14', CLUB.oxblood, 'u-theo', 'Supper No. 14', 'Wild game, Burgundy and a very long table. Seven courses; the menu arrives sealed on your plate.', at(6, 19), 4, 'A private loft on East 6th', 'Address sent to the guest list', 'Cocktail', 12, true, PHOTO.supper),
    ev('e-supper-15', CLUB.oxblood, 'u-theo', 'Supper No. 15', 'A winter feast. Details by sealed letter.', at(27, 19), 4, 'To be revealed', 'Address sent to the guest list', 'Black tie', 12, true),
    ev('e-long-run', CLUB.run, 'u-priya', 'Saturday Long Run', 'Ten miles around the lake at conversation pace, with a 5-mile turnaround for anyone who wants it. Coffee after.', at(2, 7), 2, 'Lou Neff Point', 'Lady Bird Lake Hike-and-Bike Trail', 'Athletic', null, false),
    ev('e-trail-social', CLUB.run, 'u-nora', 'Greenbelt Trail Social', 'Six easy trail miles, then breakfast tacos.', at(9, 8), 3, 'Barton Creek Greenbelt', 'Spyglass access', 'Athletic', 30, false),
    ev('e-book-dec', CLUB.books, 'u-daniel', 'December meeting', 'This month’s pick: a slim novel with a long argument. Come having finished it.', at(10, 19), 2, 'Bar Toti', 'Upstairs room', 'Smart casual', 16, false),
    ev('e-blitz', CLUB.chess, 'u-jordan', 'Blitz Night', 'Three-minute games, a ladder and a mentor table for beginners.', at(3, 19), 3, 'The Back Bar', 'Behind the bookstore', 'Casual', 32, false),
    ev('e-blue-note', CLUB.velvet, 'u-camille', 'Blue Note Night', 'Side A, side B, silence. Phones in the box at the door.', at(5, 21), 2, 'The Velvet Room', 'Unmarked door on Congress', 'Cocktail', 24, true),
    ev('e-ds-night', CLUB.fe, 'u-ravi', 'Design Systems Night', 'Two talks on theming at scale and accessible color, then the hallway track.', at(8, 18, 30), 3, 'Capital Factory', '701 Brazos St', 'Casual', 120, false),
    ev('e-polar-plunge', CLUB.swim, 'u-nora', 'Winter Plunge', 'A sunrise swim and a very warm thermos.', at(14, 7, 30), 2, 'Barton Springs Pool', '2131 William Barton Dr', 'Athletic', null, false),
  ];

  // Ticket types per event: members-only events sell member tickets only;
  // open events add a general admission ticket for non-members.
  const tickets: Record<string, TicketType[]> = {
    'e-winter-gala': [tt('tk-gala-member', 'Member', 95, true), tt('tk-gala-patron', 'Patron table seat', 150, true)],
    'e-champagne-jazz': [tt('tk-cj-member', 'Member', 0, true), tt('tk-cj-ga', 'General admission', 35)],
    'e-masquerade': [tt('tk-masq-member', 'Member', 60, true)],
    'e-supper-14': [tt('tk-s14-seat', 'Seat at the table', 120, true)],
    'e-supper-15': [tt('tk-s15-seat', 'Seat at the table', 120, true)],
    'e-long-run': [tt('tk-run-free', 'Free', 0)],
    'e-trail-social': [tt('tk-trail-free', 'Free', 0)],
    'e-book-dec': [tt('tk-book-free', 'Free', 0)],
    'e-blitz': [tt('tk-blitz-member', 'Member', 0, true), tt('tk-blitz-dropin', 'Drop-in', 5)],
    'e-blue-note': [tt('tk-bn-listener', 'Listener', 15, true)],
    'e-ds-night': [tt('tk-ds-free', 'Free', 0)],
    'e-polar-plunge': [tt('tk-plunge-free', 'Free', 0)],
  };
  for (const e of events) e.ticketTypes = tickets[e.id] ?? [tt(`tk-${e.id}`, 'Free', 0)];

  const rsvp = (eventId: string, userId: string, status: Rsvp['status'] = 'going', guests = 0, hoursAgo = 48): Rsvp => ({ eventId, userId, status, guests, createdAt: ago(hoursAgo * HOUR) });
  const rsvps: Rsvp[] = [
    rsvp('e-winter-gala', 'u-simone', 'going', 3), rsvp('e-winter-gala', 'u-marcus', 'going', 2), rsvp('e-winter-gala', 'u-aaliyah', 'going', 1),
    rsvp('e-winter-gala', 'u-malik', 'going', 1), rsvp('e-winter-gala', 'u-elena', 'going', 0), rsvp('e-winter-gala', 'u-ines', 'maybe'),
    rsvp('e-champagne-jazz', 'u-marcus'), rsvp('e-champagne-jazz', 'u-aaliyah', 'going', 1), rsvp('e-champagne-jazz', 'u-elena'),
    rsvp('e-masquerade', 'u-simone'), rsvp('e-masquerade', 'u-aaliyah'), rsvp('e-masquerade', 'u-malik'),
    // Supper No. 14 is nearly full: 11 of 12 seats, so the next guest takes the last one.
    rsvp('e-supper-14', 'u-theo', 'going', 1), rsvp('e-supper-14', 'u-ines', 'going', 1), rsvp('e-supper-14', 'u-aaliyah', 'going', 1),
    rsvp('e-supper-14', 'u-simone', 'going', 0), rsvp('e-supper-14', 'u-marcus', 'going', 0), rsvp('e-supper-14', 'u-elena', 'going', 1),
    rsvp('e-supper-14', 'u-malik', 'going', 0),
    rsvp('e-long-run', 'u-priya'), rsvp('e-long-run', 'u-nora'), rsvp('e-long-run', 'u-marcus'), rsvp('e-long-run', 'u-sam'), rsvp('e-long-run', 'u-malik', 'maybe'),
    rsvp('e-trail-social', 'u-nora'), rsvp('e-trail-social', 'u-priya'),
    rsvp('e-book-dec', 'u-daniel'), rsvp('e-book-dec', 'u-elena'), rsvp('e-book-dec', 'u-ines', 'maybe'),
    rsvp('e-blitz', 'u-jordan'), rsvp('e-blitz', 'u-sam'), rsvp('e-blitz', 'u-daniel'),
    rsvp('e-blue-note', 'u-camille'), rsvp('e-blue-note', 'u-aaliyah', 'going', 1), rsvp('e-blue-note', 'u-malik'),
    rsvp('e-ds-night', 'u-ravi'), rsvp('e-ds-night', 'u-sam'), rsvp('e-ds-night', 'u-jordan'), rsvp('e-ds-night', 'u-elena'),
    rsvp('e-polar-plunge', 'u-nora'), rsvp('e-polar-plunge', 'u-priya'),
  ];

  // Give everyone going a ticket of the first type they're allowed to buy.
  for (const r of rsvps) {
    if (r.status !== 'going') continue;
    const e = events.find((x) => x.id === r.eventId)!;
    const club = clubs.find((c) => c.id === e.clubId)!;
    const member = memberships.some((m) => m.userId === r.userId && m.clubId === club.id);
    const type = e.ticketTypes.find((t) => !t.membersOnly || member) ?? e.ticketTypes[0];
    r.ticketTypeId = type.id;
    r.total = type.price * (1 + r.guests);
    r.code = ticketCode(club.monogram);
  }

  const post = (id: string, clubId: string | null, authorId: string, body: string, hoursAgo: number, kind: StoredPost['kind'] = 'note', pinned = false, likes: string[] = [], photo?: string): StoredPost => ({ id, clubId, authorId, body, photo, kind, pinned, likes, createdAt: ago(hoursAgo * HOUR) });
  const posts: StoredPost[] = [
    post('p-gl-1', CLUB.gilded, 'u-simone', 'Winter Gala RSVPs are open. Patrons, your tables are held until Friday. Black tie, no exceptions, and yes, feathers count as black tie.', 5, 'announcement', true, ['u-marcus', 'u-aaliyah', 'u-malik']),
    post('p-gl-2', CLUB.gilded, 'u-elena', 'Developed the film from the masquerade. Contact sheets are by the coat check at the next soirée.', 30, 'note', false, ['u-simone', 'u-aaliyah', 'u-malik', 'u-marcus'], PHOTO.coupes),
    post('p-gl-3', CLUB.gilded, 'u-aaliyah', 'Who else is doing ivory for the gala? Thinking we coordinate a photo in the lift.', 50, 'note', false, ['u-elena', 'u-simone', 'u-ines']),
    post('p-me-1', null, 'u-simone', 'Same lift, same rule: ivory and black. Another year of The Gilded Lift.', 70, 'note', false, ['u-marcus', 'u-aaliyah', 'u-elena', 'u-malik', 'u-ines', 'u-theo'], PHOTO.gala),
    post('p-me-2', null, 'u-elena', 'Lobby light at the Driskill, 400 ISO, no flash.', 96, 'note', false, ['u-simone', 'u-ravi', 'u-nora'], PHOTO.chandelier),
    post('p-os-1', CLUB.oxblood, 'u-theo', 'Invitations for Supper No. 14 are sealed and out. One seat left. Seat holders, it’s yours if you want it.', 8, 'announcement', true, ['u-ines', 'u-aaliyah', 'u-simone'], PHOTO.seal),
    post('p-me-3', null, 'u-ines', 'Setting the table for No. 14. Seven courses, seven glasses.', 28, 'note', false, ['u-theo', 'u-aaliyah', 'u-simone', 'u-elena'], PHOTO.supper),
    post('p-os-2', CLUB.oxblood, 'u-ines', 'Pairing preview: a 2017 Gevrey-Chambertin with the venison. Bring an appetite.', 26, 'note', false, ['u-theo']),
    post('p-lb-1', CLUB.run, 'u-priya', 'Saturday is a 10-miler with a 5-mile turnaround. Meet at Lou Neff Point at 6:50.', 12, 'announcement', true, ['u-nora', 'u-sam']),
    post('p-lb-2', CLUB.run, 'u-marcus', 'Found a set of keys on the trail last week. Ask me at the run.', 70, 'note'),
    post('p-sc-1', CLUB.books, 'u-daniel', 'December’s pick is in. It’s short, so no excuses.', 40, 'announcement', true, ['u-elena']),
    post('p-rp-1', CLUB.chess, 'u-jordan', 'Ladder update: Sam is on a nine-game streak. Someone please stop him.', 20, 'note', false, ['u-daniel']),
    post('p-vr-1', CLUB.velvet, 'u-camille', 'This month: a 1959 modal jazz record, original pressing. Bring nothing but your ears.', 16, 'announcement', true, ['u-aaliyah', 'u-malik']),
    post('p-fe-1', CLUB.fe, 'u-ravi', 'Design Systems Night speakers are confirmed: theming at scale, and building color that passes contrast by construction.', 22, 'announcement', true, ['u-sam', 'u-jordan']),
    post('p-bs-1', CLUB.swim, 'u-nora', 'Water was 68 this morning, as promised. Plunge sign-ups are open.', 18, 'note', false, ['u-priya']),
  ];

  const comment = (id: string, postId: string, authorId: string, body: string, hoursAgo: number): StoredComment => ({ id, postId, authorId, body, createdAt: ago(hoursAgo * HOUR) });
  const comments: StoredComment[] = [
    comment('c-1', 'p-me-1', 'u-aaliyah', 'The feathers stayed on all night. Iconic.', 68),
    comment('c-2', 'p-me-1', 'u-marcus', 'Same tux this year. Don’t tell anyone.', 66),
    comment('c-3', 'p-gl-2', 'u-simone', 'Framing one of these for the landing.', 29),
    comment('c-4', 'p-me-3', 'u-theo', 'And seven very small speeches.', 27),
    comment('c-5', 'p-os-1', 'u-aaliyah', 'Taking it!', 7),
    comment('c-6', 'p-me-2', 'u-ravi', 'That light is unreal.', 90),
  ];

  // Who follows whom among the seeded members.
  const followPairs: Array<[string, string[]]> = [
    ['u-simone', ['u-marcus', 'u-aaliyah', 'u-elena', 'u-theo', 'u-ines']],
    ['u-marcus', ['u-simone', 'u-aaliyah', 'u-malik', 'u-priya']],
    ['u-aaliyah', ['u-simone', 'u-elena', 'u-camille', 'u-theo']],
    ['u-elena', ['u-simone', 'u-aaliyah', 'u-ravi', 'u-nora']],
    ['u-theo', ['u-ines', 'u-simone']],
    ['u-ines', ['u-theo', 'u-simone', 'u-aaliyah']],
    ['u-malik', ['u-marcus', 'u-simone', 'u-camille']],
    ['u-ravi', ['u-sam', 'u-jordan', 'u-elena']],
    ['u-sam', ['u-ravi', 'u-jordan', 'u-priya']],
    ['u-priya', ['u-nora', 'u-marcus']],
    ['u-nora', ['u-priya', 'u-elena']],
    ['u-camille', ['u-aaliyah', 'u-malik']],
    ['u-jordan', ['u-sam', 'u-daniel']],
    ['u-daniel', ['u-jordan', 'u-elena']],
  ];
  const follows = followPairs.flatMap(([followerId, list]) => list.map((followeeId, i) => ({ followerId, followeeId, createdAt: ago((200 - i) * DAY) })));

  const threads: StoredThread[] = [
    { id: 'th-gl', type: 'club', clubId: CLUB.gilded, title: 'The Gilded Lift', dedupeKey: `club:${CLUB.gilded}`, participants: [], lastMessageAt: ago(2 * HOUR), createdAt: ago(300 * DAY) },
    { id: 'th-os', type: 'club', clubId: CLUB.oxblood, title: 'Oxblood Supper Society', dedupeKey: `club:${CLUB.oxblood}`, participants: [], lastMessageAt: ago(9 * HOUR), createdAt: ago(300 * DAY) },
    { id: 'th-lb', type: 'club', clubId: CLUB.run, title: 'Lady Bird Run Club', dedupeKey: `club:${CLUB.run}`, participants: [], lastMessageAt: ago(14 * HOUR), createdAt: ago(300 * DAY) },
  ];
  const msg = (id: string, threadId: string, senderId: string, content: string, hoursAgo: number): Message => ({ id, threadId, senderId, content, createdAt: ago(hoursAgo * HOUR) });
  const messages: Message[] = [
    msg('mm-1', 'th-gl', 'u-marcus', 'Valet at the Driskill opens at 7:30 for the gala.', 4),
    msg('mm-2', 'th-gl', 'u-aaliyah', 'Perfect. Lift photo at 9 sharp, ivory and black only.', 3),
    msg('mm-3', 'th-gl', 'u-simone', 'I’ll have the champagne waiting on the landing.', 2),
    msg('mm-4', 'th-os', 'u-theo', 'Supper No. 14 menu is final. Seven courses.', 10),
    msg('mm-5', 'th-os', 'u-ines', 'And seven glasses.', 9),
    msg('mm-6', 'th-lb', 'u-priya', 'Forecast says 48 and clear for Saturday. Gloves optional.', 14),
  ];
  for (const t of threads) {
    const last = messages.filter((m) => m.threadId === t.id).at(-1);
    if (last) { t.lastMessage = last.content; t.lastMessageAt = last.createdAt; }
  }

  return { version: 1, users, passwords: {}, clubs, memberships, events, rsvps, posts, comments, follows, threads, messages, queue: [] };
}
