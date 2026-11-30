import React from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { API } from '@/lib/api';
import type { ClubEvent } from '@/types';
import { useMe, useUnreadMessages } from '@/hooks/useMe';
import { useTheme } from '@/theme/ThemeContext';
import { Seal } from '@/components/atoms/Seal';
import { Icon } from '@/components/atoms/Icon';
import { useToast } from '@/components/atoms/Toast';
import { RsvpPill } from '@/components/club';
import { ClubCard } from '@/components/club';
import { ClubStories, FeedPost } from '@/components/social';
import { Empty, Loading } from '@/components/ui';
import { APP_NAME } from '@/brand';
import { clock, formalDate, photoSrc, whenLabel } from '@/lib/format';

/** Your next ticket, as large as the screen allows. */
function NextUp({ event }: { event: ClubEvent }) {
  const { clubStyle } = useTheme();
  const photo = photoSrc(event.coverPhoto);
  const holds = event.myRsvp?.status === 'going';
  return (
    <Link to={holds ? `/tickets/${event.id}` : `/events/${event.id}`} className={`hero-event${photo ? '' : ' no-photo'}`} style={clubStyle(event.club.colors)}>
      {photo && <img src={photo} alt="" loading="eager" />}
      <div className="hero-event-body">
        <div className="hero-event-club">
          <Seal color={event.club.colors[0]} monogram={event.club.monogram} size={40} />
          <span className="script">{event.club.name}</span>
        </div>
        <h2 className="display display-l">{event.title}</h2>
        <p className="meta">{formalDate(event.startsAt)}, {clock(event.startsAt)}. {event.venue}.</p>
        <div className="row" style={{ flexWrap: 'wrap', marginTop: 4 }}>
          <span className="pill">{whenLabel(event.startsAt)}</span>
          <span className="pill">{event.dressCode}</span>
          <RsvpPill event={event} />
        </div>
      </div>
    </Link>
  );
}

export default function Home() {
  const qc = useQueryClient();
  const { showToast } = useToast();
  const { data: me } = useMe();
  const unread = useUnreadMessages();
  const tickets = useQuery({ queryKey: ['tickets', 'upcoming'], queryFn: () => API.getMyTickets('upcoming').then((r) => r.events) });
  const clubEvents = useQuery({ queryKey: ['events', 'my-clubs'], queryFn: () => API.listEvents({ scope: 'my-clubs' }).then((r) => r.events) });
  const feed = useQuery({ queryKey: ['feed'], queryFn: () => API.getFeed().then((r) => r.posts) });
  const memberships = useQuery({ queryKey: ['my-memberships'], queryFn: () => API.getMyMemberships().then((r) => r.memberships) });
  const suggested = useQuery({ queryKey: ['suggested'], queryFn: () => API.suggestedClubs().then((r) => r.clubs) });
  const like = useMutation({
    mutationFn: (id: string) => API.toggleLike(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['feed'] }),
    onError: (e: Error) => showToast(e.message),
  });

  // Lead with a ticket you hold, otherwise the soonest invitation from your clubs.
  const held = (tickets.data ?? []).find((e) => e.myRsvp?.status === 'going' && !e.canceled);
  const next = held ?? (clubEvents.data ?? []).find((e) => !e.canceled && e.myRsvp?.status !== 'declined');
  const active = (memberships.data ?? []).filter((m) => m.membership.status === 'active').map((m) => m.club);
  const posts = feed.data ?? [];

  return (
    <div className="page">
      <header className="home-head">
        <h1 className="script">{APP_NAME}</h1>
        <Link to="/create" className="icon-btn phone-only" aria-label="New post">{Icon.create}</Link>
        <Link to="/messages" className="icon-btn icon-link phone-only" aria-label={unread ? 'Messages, new messages' : 'Messages'}>
          {Icon.messages}
          {unread && <span className="badge-dot" />}
        </Link>
      </header>

      <ClubStories clubs={active} />

      {tickets.isLoading || clubEvents.isLoading ? <Loading /> : next ? (
        <section className="section" style={{ marginTop: 20 }} aria-labelledby="next-h">
          <div className="section-head">
            <h2 id="next-h" className="display display-m">{held ? 'Your next ticket' : 'Coming up'}</h2>
            <Link to="/tickets" className="text-link small">All tickets</Link>
          </div>
          <NextUp event={next} />
        </section>
      ) : (
        <section className="section" style={{ marginTop: 20 }}>
          <Empty
            title={active.length ? 'No tickets yet' : 'Your calendar starts with a club'}
            desc={active.length ? 'Find something to dress up for in Discover.' : 'Join a club and its invitations and photos land here.'}
            action={<Link to="/discover" className="btn btn-primary">{active.length ? 'Discover events' : 'Find a club'}</Link>}
          />
        </section>
      )}

      <section className="section" aria-labelledby="feed-h">
        <h2 id="feed-h" className="sr-only">Feed</h2>
        {feed.isLoading ? <Loading /> : posts.length === 0 ? (
          <Empty title="Your feed is empty" desc="Follow members and join clubs to see their photos here." action={<Link to="/discover?tab=photos" className="btn btn-quiet">Browse photos</Link>} />
        ) : (
          <div className="feed">
            {posts.slice(0, 3).map((p) => <FeedPost key={p.id} post={p} onLike={() => like.mutate(p.id)} />)}
            {(suggested.data?.length ?? 0) > 0 && (
              <section aria-labelledby="sugg-h" style={{ padding: '10px 0 14px' }}>
                <div className="section-head">
                  <h2 id="sugg-h" className="display display-m">Clubs you might like</h2>
                  <Link to="/discover?tab=clubs" className="text-link small">See all</Link>
                </div>
                <div className="rail">{suggested.data!.slice(0, 6).map((c) => <ClubCard key={c.id} club={c} />)}</div>
              </section>
            )}
            {posts.slice(3).map((p) => <FeedPost key={p.id} post={p} onLike={() => like.mutate(p.id)} />)}
          </div>
        )}
      </section>
    </div>
  );
}
