import React from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { API } from '@/lib/api';
import { useMe } from '@/hooks/useMe';
import { useToast } from '@/components/atoms/Toast';
import { Seal } from '@/components/atoms/Seal';
import { Icon } from '@/components/atoms/Icon';
import { PostGrid } from '@/components/social';
import { ProfileHeader } from '@/components/profile';
import { Empty, Loading, TopBar } from '@/components/ui';

export default function PersonProfile() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { showToast } = useToast();
  const { data: me } = useMe();
  const q = useQuery({ queryKey: ['profile', id], queryFn: () => API.getProfile(id) });
  const posts = useQuery({ queryKey: ['user-posts', id], queryFn: () => API.getUserPosts(id).then((r) => r.posts) });
  const follow = useMutation({
    mutationFn: (on: boolean) => API.follow(id, on),
    onSuccess: (_r, on) => { void qc.invalidateQueries({ queryKey: ['profile'] }); void qc.invalidateQueries({ queryKey: ['feed'] }); showToast(on ? `Following ${q.data?.profile.name}` : 'Unfollowed'); },
  });
  const dm = useMutation({ mutationFn: () => API.openDm(id), onSuccess: (r) => navigate(`/messages/${r.thread.id}`) });

  if (me && id === me.id) return <Navigate to="/profile" replace />;
  if (q.isLoading) return <Loading />;
  if (!q.data) return <div className="page"><TopBar back /><Empty title="That member could not be found" /></div>;
  const { profile, memberships, stats } = q.data;

  return (
    <div>
      <TopBar back title={`@${profile.handle}`} />
      <div className="page">
        <ProfileHeader
          user={profile}
          stats={stats}
          actions={
            <>
              <button type="button" className={`btn btn-sm ${stats.isFollowing ? 'btn-quiet' : 'btn-primary'}`} style={{ flex: 1 }} aria-pressed={stats.isFollowing} disabled={follow.isPending} onClick={() => follow.mutate(!stats.isFollowing)}>
                {stats.isFollowing ? 'Following' : stats.followsYou ? 'Follow back' : 'Follow'}
              </button>
              <button type="button" className="btn btn-quiet btn-sm" style={{ flex: 1 }} onClick={() => dm.mutate()}>{Icon.chat}Message</button>
            </>
          }
        />

        {memberships.length > 0 && (
          <section className="section" aria-labelledby="their-clubs">
            <h2 id="their-clubs" className="display display-s" style={{ marginBottom: 10 }}>Member of</h2>
            <ul className="chips" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {memberships.map(({ club, membership }) => (
                <li key={club.id}>
                  <Link to={`/clubs/${club.id}`} className="chip" style={{ paddingLeft: 6 }}>
                    <Seal color={club.colors[0]} monogram={club.monogram} size={26} />
                    {club.name}{membership.role !== 'member' ? `, ${membership.role}` : ''}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="section" aria-labelledby="their-posts">
          <h2 id="their-posts" className="display display-s" style={{ marginBottom: 10 }}>Posts</h2>
          {(posts.data?.length ?? 0) === 0 ? <p className="muted">No posts you can see yet.</p> : <PostGrid posts={posts.data!} />}
        </section>
      </div>
    </div>
  );
}
