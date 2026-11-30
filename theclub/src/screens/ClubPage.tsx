import React, { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { API } from '@/lib/api';
import type { Club, MemberEntry } from '@/types';
import { useMe } from '@/hooks/useMe';
import { useTheme } from '@/theme/ThemeContext';
import { useToast } from '@/components/atoms/Toast';
import { Seal } from '@/components/atoms/Seal';
import { Avatar } from '@/components/atoms/Avatar';
import { Icon } from '@/components/atoms/Icon';
import { MemberCard, Ticket } from '@/components/club';
import { FeedPost, PostGrid } from '@/components/social';
import { EventCard } from '@/components/tickets';
import { Empty, Loading, Sheet, TopBar } from '@/components/ui';
import { JoinSheet, TierPicker } from '@/components/sheets/JoinSheet';
import { dues, memberNo, photoSrc, plural } from '@/lib/format';

type Tab = 'posts' | 'events' | 'members' | 'about';
const TABS: Array<[Tab, string]> = [['posts', 'Posts'], ['events', 'Events'], ['members', 'Members'], ['about', 'About']];

function EventsTab({ club, canManage }: { club: Club; canManage: boolean }) {
  const upcoming = useQuery({ queryKey: ['events', 'club', club.id], queryFn: () => API.listEvents({ clubId: club.id }).then((r) => r.events) });
  const past = useQuery({ queryKey: ['events', 'club-past', club.id], queryFn: () => API.listEvents({ clubId: club.id, scope: 'past' }).then((r) => r.events) });
  if (upcoming.isLoading) return <Loading />;
  return (
    <div>
      {canManage && <Link to={`/events/new?club=${club.id}`} className="btn btn-primary" style={{ marginBottom: 16 }}>{Icon.plus}Host an event</Link>}
      {(upcoming.data?.length ?? 0) === 0 ? (
        <Empty title="No upcoming events" desc={canManage ? 'Send the first invitation.' : 'When the club announces one, it shows up here and on your Home.'} />
      ) : <div className="event-grid">{upcoming.data!.map((e) => <EventCard key={e.id} event={e} />)}</div>}
      {(past.data?.length ?? 0) > 0 && (
        <>
          <h3 className="display display-s" style={{ margin: '28px 0 12px' }}>Past evenings</h3>
          {past.data!.map((e) => <Ticket key={e.id} event={e} showClub={false} />)}
        </>
      )}
    </div>
  );
}

function PostsTab({ club, canManage }: { club: Club; canManage: boolean }) {
  const qc = useQueryClient();
  const { showToast } = useToast();
  const [view, setView] = useState<'grid' | 'feed'>('grid');
  const posts = useQuery({ queryKey: ['posts', club.id], queryFn: () => API.getClubPosts(club.id) });
  const refresh = () => { void qc.invalidateQueries({ queryKey: ['posts', club.id] }); void qc.invalidateQueries({ queryKey: ['feed'] }); };
  const like = useMutation({ mutationFn: (id: string) => API.toggleLike(id), onSuccess: refresh, onError: (e: Error) => showToast(e.message) });
  const pin = useMutation({ mutationFn: (id: string) => API.togglePin(id), onSuccess: refresh });
  const member = club.myMembership?.status === 'active';
  const list = posts.data?.posts ?? [];

  if (posts.isLoading) return <Loading />;
  return (
    <div>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap' }}>
        {member ? <Link to={`/create?club=${club.id}`} className="btn btn-primary btn-sm">{Icon.create}Post to {club.name}</Link> : <span />}
        {list.length > 0 && (
          <div className="segmented" role="group" aria-label="Layout" style={{ width: 180 }}>
            <button type="button" aria-pressed={view === 'grid'} onClick={() => setView('grid')}>Grid</button>
            <button type="button" aria-pressed={view === 'feed'} onClick={() => setView('feed')}>Feed</button>
          </div>
        )}
      </div>
      {posts.data?.membersOnly && <p className="small muted" style={{ marginBottom: 12 }}>Members see every post. You’re seeing club notices only.</p>}
      {list.length === 0 ? <Empty title="No posts yet" desc={member ? 'Share the first photo from the club.' : 'Club notices will appear here.'} /> : view === 'grid' ? (
        <PostGrid posts={list} />
      ) : (
        <div className="feed">
          {list.map((p) => (
            <FeedPost
              key={p.id}
              post={p}
              onLike={member ? () => like.mutate(p.id) : undefined}
              actions={canManage ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => pin.mutate(p.id)}>{p.pinned ? 'Unpin' : 'Pin'}</button> : undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function MembersTab({ club, canManage, isFounder }: { club: Club; canManage: boolean; isFounder: boolean }) {
  const qc = useQueryClient();
  const { showToast } = useToast();
  const members = useQuery({ queryKey: ['members', club.id], queryFn: () => API.getMembers(club.id) });
  const review = useMutation({
    mutationFn: ({ id, ok }: { id: string; ok: boolean }) => API.reviewApplication(id, ok),
    onSuccess: (_r, v) => { void qc.invalidateQueries(); showToast(v.ok ? 'Application approved' : 'Application declined'); },
  });
  const role = useMutation({
    mutationFn: ({ id, r }: { id: string; r: 'officer' | 'member' }) => API.setRole(id, r),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['members', club.id] }),
  });
  if (members.isLoading) return <Loading />;
  const row = (e: MemberEntry) => (
    <div key={e.membership.id} className="person-row">
      <Link to={`/people/${e.user.id}`} aria-hidden="true" tabIndex={-1}><Avatar src={e.user.photoUrl} name={e.user.name} size={44} /></Link>
      <div className="who">
        <Link to={`/people/${e.user.id}`} className="name" style={{ textDecoration: 'none' }}>{e.user.name}</Link>
        <div className="meta">{e.membership.role === 'member' ? e.tier?.name : `${e.membership.role === 'founder' ? 'Founder' : 'Officer'}, ${e.tier?.name}`}</div>
      </div>
      {isFounder && e.membership.role !== 'founder' && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => role.mutate({ id: e.membership.id, r: e.membership.role === 'officer' ? 'member' : 'officer' })}>
          {e.membership.role === 'officer' ? 'Remove officer' : 'Make officer'}
        </button>
      )}
      <span className="no">{memberNo(e.membership.number)}</span>
    </div>
  );
  return (
    <div>
      {canManage && (members.data?.pending.length ?? 0) > 0 && (
        <section style={{ marginBottom: 24 }}>
          <h3 className="display display-s" style={{ marginBottom: 8 }}>Applications</h3>
          {members.data!.pending.map((e) => (
            <div key={e.membership.id} className="person-row" style={{ alignItems: 'flex-start' }}>
              <Avatar src={e.user.photoUrl} name={e.user.name} size={44} />
              <div className="who">
                <div className="name">{e.user.name}</div>
                <p className="small" style={{ marginTop: 4 }}>“{e.membership.answer}”</p>
                <div className="btn-row" style={{ marginTop: 10 }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => review.mutate({ id: e.membership.id, ok: true })}>Approve</button>
                  <button type="button" className="btn btn-quiet btn-sm" onClick={() => review.mutate({ id: e.membership.id, ok: false })}>Decline</button>
                </div>
              </div>
            </div>
          ))}
        </section>
      )}
      <p className="small muted" style={{ marginBottom: 4 }}>{plural(members.data?.members.length ?? 0, 'member')}</p>
      {members.data?.members.map(row)}
    </div>
  );
}

function AboutTab({ club }: { club: Club }) {
  return (
    <div className="stack-16">
      <div className="prose"><p>{club.description}</p></div>
      <div>
        <h3 className="display display-s" style={{ marginBottom: 12 }}>Memberships</h3>
        {club.tiers.map((t) => (
          <div key={t.id} className="tier-option" style={{ cursor: 'default' }}>
            <div className="tier-head"><span className="tier-name">{t.name}</span><span className="tier-price">{dues(t.price)}</span></div>
            <ul className="perks">{t.perks.map((p) => <li key={p}>{p}</li>)}<li>{t.guestPasses === 0 ? 'No guests at events' : `Bring ${plural(t.guestPasses, 'guest')} to each event`}</li></ul>
          </div>
        ))}
      </div>
      {club.access === 'application' && (
        <p className="small muted">New members apply by answering: “{club.joinQuestion}”</p>
      )}
    </div>
  );
}

export default function ClubPage() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { showToast } = useToast();
  const { clubStyle } = useTheme();
  const { data: me } = useMe();
  const [joining, setJoining] = useState(false);
  const [showCard, setShowCard] = useState(false);
  const [tierId, setTierId] = useState('');
  const tab = (params.get('tab') as Tab) || 'posts';

  const q = useQuery({ queryKey: ['club', id], queryFn: () => API.getClub(id) });
  const leave = useMutation({
    mutationFn: () => API.leaveClub(id),
    onSuccess: () => { void qc.invalidateQueries(); setShowCard(false); showToast(`You left ${q.data?.club.name}`); },
    onError: (e: Error) => showToast(e.message),
  });
  const changeTier = useMutation({
    mutationFn: (t: string) => API.changeTier(id, t),
    onSuccess: () => { void qc.invalidateQueries(); showToast('Membership updated'); },
    onError: (e: Error) => showToast(e.message),
  });
  const openChat = useMutation({ mutationFn: () => API.openClubChat(id), onSuccess: (r) => navigate(`/messages/${r.thread.id}`) });

  if (q.isLoading) return <Loading />;
  if (!q.data) return <div className="page"><TopBar back /><Empty title="That club could not be found" action={<Link to="/explore" className="btn btn-primary">Explore clubs</Link>} /></div>;

  const { club, canManage, isFounder } = q.data;
  const m = club.myMembership;
  const photo = photoSrc(club.coverPhoto);

  return (
    <div style={clubStyle(club.colors)}>
      <div className="club-hero">
        <TopBar back overPhoto actions={canManage ? <Link to={`/clubs/${club.id}/edit`} className="icon-btn on-photo" aria-label="Edit club">{Icon.edit}</Link> : undefined} />
        <div className={`club-cover${photo ? '' : ' plain'}`}>{photo && <img src={photo} alt="" />}</div>
        <div className="page">
          <div className="club-id">
            <Seal color={club.colors[0]} monogram={club.monogram} size={92} label={`${club.name} seal`} />
            <div>
              <h1 className="display display-xl">{club.name}</h1>
              <p className="tagline" style={{ marginTop: 8 }}>{club.tagline}</p>
            </div>
            <div className="club-facts">
              <span>{Icon.people}{plural(club.memberCount, 'member')}</span>
              <span>{Icon.pin}{club.city}</span>
              <span>Founded {club.foundedYear}</span>
              {club.access === 'application' && <span>{Icon.lock}By application</span>}
            </div>
            <div className="btn-row">
              {!m && <button type="button" className="btn btn-primary" onClick={() => setJoining(true)}>{club.access === 'application' ? 'Apply to join' : 'Join the club'}</button>}
              {m?.status === 'pending' && <span className="pill pill-warning" style={{ minHeight: 44, padding: '0 16px' }}>Application under review</span>}
              {m?.status === 'active' && (
                <>
                  <button type="button" className="btn btn-primary" onClick={() => { setTierId(m.tierId); setShowCard(true); }}>{Icon.card}Your member card</button>
                  <button type="button" className="btn btn-quiet" onClick={() => openChat.mutate()}>{Icon.chat}Club chat</button>
                </>
              )}
            </div>
          </div>
          <div className="ribbon" style={{ margin: '28px 0 0' }} />
          <div className="tabs" role="tablist" aria-label="Club sections" style={{ marginTop: 8 }}>
            {TABS.map(([key, label]) => (
              <button key={key} type="button" role="tab" id={`tab-${key}`} aria-controls={`panel-${key}`} aria-selected={tab === key} onClick={() => setParams({ tab: key }, { replace: true })}>
                {label}
              </button>
            ))}
          </div>
          <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} style={{ paddingTop: 20 }}>
            {tab === 'events' && <EventsTab club={club} canManage={canManage} />}
            {tab === 'posts' && <PostsTab club={club} canManage={canManage} />}
            {tab === 'members' && <MembersTab club={club} canManage={canManage} isFounder={isFounder} />}
            {tab === 'about' && <AboutTab club={club} />}
          </div>
        </div>
      </div>

      {joining && <JoinSheet club={club} onClose={() => setJoining(false)} />}
      {showCard && m && me && (
        <Sheet title="Your membership" onClose={() => setShowCard(false)}>
          <div className="stack-16">
            <MemberCard club={club} membership={m} user={me} />
            <h3 className="display display-s" style={{ marginTop: 24 }}>Change tier</h3>
            <TierPicker club={club} value={tierId} onChange={setTierId} name="change-tier" />
            <button type="button" className="btn btn-primary btn-block" disabled={tierId === m.tierId || changeTier.isPending} onClick={() => changeTier.mutate(tierId)}>Save tier</button>
            {m.role !== 'founder' && (
              <button type="button" className="btn btn-danger btn-block" onClick={() => { if (window.confirm(`Leave ${club.name}? Your member number won’t be kept.`)) leave.mutate(); }}>Leave the club</button>
            )}
          </div>
        </Sheet>
      )}
    </div>
  );
}
