import React, { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import type { Club, Membership, ProfileStats, User } from '@/types';
import { API } from '@/lib/api';
import { Avatar } from '@/components/atoms/Avatar';
import { Icon } from '@/components/atoms/Icon';
import { MemberCard } from '@/components/club';
import { Loading, Sheet } from '@/components/ui';

function FollowSheet({ userId, which, onClose }: { userId: string; which: 'followers' | 'following'; onClose: () => void }) {
  const q = useQuery({ queryKey: ['follow-list', userId, which], queryFn: () => API.getFollowList(userId, which).then((r) => r.users) });
  return (
    <Sheet title={which === 'followers' ? 'Followers' : 'Following'} onClose={onClose}>
      {q.isLoading ? <Loading /> : (q.data?.length ?? 0) === 0 ? <p className="muted">No one yet.</p> : q.data!.map((u) => (
        <Link key={u.id} to={`/people/${u.id}`} className="person-row" onClick={onClose}>
          <Avatar src={u.photoUrl} name={u.name} size={44} />
          <div className="who"><div className="name">{u.name}</div><div className="meta">@{u.handle}</div></div>
        </Link>
      ))}
    </Sheet>
  );
}

/** Avatar, counts and bio, laid out the way a social profile is. */
export function ProfileHeader({ user, stats, actions }: { user: User; stats: ProfileStats; actions: React.ReactNode }) {
  const [list, setList] = useState<'followers' | 'following' | null>(null);
  return (
    <>
      <div className="ig-head">
        <Avatar src={user.photoUrl} name={user.name} size={88} />
        <div className="ig-stats">
          <div><b>{stats.posts}</b><span>{stats.posts === 1 ? 'Post' : 'Posts'}</span></div>
          <button type="button" onClick={() => setList('followers')}><b>{stats.followers}</b><span>Followers</span></button>
          <button type="button" onClick={() => setList('following')}><b>{stats.following}</b><span>Following</span></button>
        </div>
      </div>
      <div className="ig-bio">
        <h1 className="display display-m">{user.name}</h1>
        <p className="small muted">
          @{user.handle}{user.pronouns ? `, ${user.pronouns}` : ''}{stats.followsYou ? <span className="pill" style={{ marginLeft: 8 }}>Follows you</span> : null}
        </p>
        {user.bio && <p>{user.bio}</p>}
        {user.city && <p className="small muted" style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ display: 'flex', width: 15 }}>{Icon.pin}</span>{user.city}</p>}
      </div>
      <div className="btn-row" style={{ marginTop: 16 }}>{actions}</div>
      {list && <FollowSheet userId={user.id} which={list} onClose={() => setList(null)} />}
    </>
  );
}

/** Member cards stacked like a wallet; each opens its club. */
export function Wallet({ items, user }: { items: Array<{ membership: Membership; club: Club }>; user: Pick<User, 'name'> }) {
  return (
    <div className="wallet-wrap">
      <ul className="wallet" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {items.map(({ membership, club }) => (
          <li key={membership.id}>
            <Link to={`/clubs/${club.id}`} className="wallet-item" aria-label={`${club.name} member card`}>
              <MemberCard club={club} membership={membership} user={user} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
