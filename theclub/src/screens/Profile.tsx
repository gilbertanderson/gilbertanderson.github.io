import React from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { API } from '@/lib/api';
import { useMe } from '@/hooks/useMe';
import { useAuth } from '@/context/AuthContext';
import { Icon } from '@/components/atoms/Icon';
import { PostGrid } from '@/components/social';
import { ProfileHeader, Wallet } from '@/components/profile';
import { Empty, Loading } from '@/components/ui';
import { resetDemo } from '@/lib/demo/store';

export default function Profile() {
  const { logout } = useAuth();
  const { data: me } = useMe();
  const profile = useQuery({ queryKey: ['profile', me?.id], queryFn: () => API.getProfile(me!.id), enabled: !!me });
  const memberships = useQuery({ queryKey: ['my-memberships'], queryFn: () => API.getMyMemberships().then((r) => r.memberships) });
  const posts = useQuery({ queryKey: ['user-posts', me?.id], queryFn: () => API.getUserPosts(me!.id).then((r) => r.posts), enabled: !!me });

  if (!me || profile.isLoading) return <Loading />;
  const cards = memberships.data ?? [];

  return (
    <div className="page">
      <ProfileHeader
        user={me}
        stats={profile.data!.stats}
        actions={
          <>
            <Link to="/profile/edit" className="btn btn-quiet btn-sm" style={{ flex: 1 }}>{Icon.edit}Edit profile</Link>
            <Link to="/settings/appearance" className="btn btn-quiet btn-sm" style={{ flex: 1 }}>{Icon.palette}Appearance</Link>
          </>
        }
      />

      {me.interests.length > 0 && (
        <ul className="chips" style={{ listStyle: 'none', padding: 0, margin: '16px 0 0' }} aria-label="Interests">
          {me.interests.map((i) => <li key={i} className="pill">{i}</li>)}
        </ul>
      )}

      <section className="section" aria-labelledby="cards-h">
        <div className="section-head">
          <h2 id="cards-h" className="display display-m">Member cards</h2>
          <Link to="/discover?tab=clubs" className="text-link small">Find clubs</Link>
        </div>
        {cards.length === 0 ? (
          <Empty title="No memberships yet" desc="Join a club and its card lands in your wallet." />
        ) : <Wallet items={cards} user={me} />}
      </section>

      <section className="section" aria-labelledby="posts-h">
        <div className="section-head">
          <h2 id="posts-h" className="display display-m">Posts</h2>
          <Link to="/create" className="text-link small">New post</Link>
        </div>
        {(posts.data?.length ?? 0) === 0 ? (
          <Empty title="Share your first photo" desc="Post a moment from an event to your profile or a club." action={<Link to="/create" className="btn btn-primary">New post</Link>} />
        ) : <PostGrid posts={posts.data!} />}
      </section>

      <section className="section">
        <div className="btn-row">
          <button type="button" className="btn btn-ghost" onClick={logout}>{Icon.logout}Log out</button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              if (window.confirm('Reset the demo? This erases your account, tickets and posts in this browser and restores the sample clubs.')) {
                resetDemo();
                window.location.reload();
              }
            }}
          >
            {Icon.reset}Reset demo data
          </button>
        </div>
      </section>
    </div>
  );
}
