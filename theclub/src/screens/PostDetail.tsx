import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { API } from '@/lib/api';
import { useMe } from '@/hooks/useMe';
import { useToast } from '@/components/atoms/Toast';
import { Avatar } from '@/components/atoms/Avatar';
import { Icon } from '@/components/atoms/Icon';
import { FeedPost } from '@/components/social';
import { Empty, Loading, TopBar } from '@/components/ui';
import { timeAgo } from '@/lib/format';

export default function PostDetail() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { showToast } = useToast();
  const { data: me } = useMe();
  const [draft, setDraft] = useState('');
  const q = useQuery({ queryKey: ['post', id], queryFn: () => API.getPost(id), retry: false });
  const refresh = () => { void qc.invalidateQueries({ queryKey: ['post', id] }); void qc.invalidateQueries({ queryKey: ['feed'] }); };
  const like = useMutation({ mutationFn: () => API.toggleLike(id), onSuccess: refresh, onError: (e: Error) => showToast(e.message) });
  const comment = useMutation({
    mutationFn: () => API.addComment(id, draft),
    onSuccess: () => { setDraft(''); refresh(); },
    onError: (e: Error) => showToast(e.message),
  });
  const delComment = useMutation({ mutationFn: (cid: string) => API.deleteComment(cid), onSuccess: refresh });
  const delPost = useMutation({
    mutationFn: () => API.deletePost(id),
    onSuccess: () => { void qc.invalidateQueries(); showToast('Post deleted'); navigate(-1); },
  });

  if (q.isLoading) return <Loading />;
  if (!q.data) {
    return <div className="page"><TopBar back /><Empty title="This post isn’t available" desc={(q.error as Error)?.message ?? 'It may have been deleted.'} action={<Link to="/home" className="btn btn-primary">Go home</Link>} /></div>;
  }
  const { post, comments } = q.data;
  const mine = post.authorId === me?.id;

  return (
    <div>
      <TopBar back title="Post" actions={mine ? (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { if (window.confirm('Delete this post?')) delPost.mutate(); }}>{Icon.trash}Delete</button>
      ) : undefined} />
      <div className="page page-narrow" style={{ paddingTop: 8 }}>
        <FeedPost post={post} onLike={() => like.mutate()} />

        <section aria-labelledby="comments-h" style={{ marginTop: 8 }}>
          <h2 id="comments-h" className="display display-s" style={{ margin: '12px 0 4px' }}>Comments</h2>
          {comments.length === 0 && <p className="muted small" style={{ padding: '8px 0' }}>No comments yet.</p>}
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }} aria-live="polite">
            {comments.map((c) => (
              <li key={c.id} className="comment">
                <Link to={`/people/${c.authorId}`} aria-hidden="true" tabIndex={-1}><Avatar src={c.author?.photoUrl} name={c.author?.name} size={32} /></Link>
                <div className="body">
                  <Link to={`/people/${c.authorId}`} className="strong">{c.author?.name}</Link> {c.body}
                  <div className="tiny muted" style={{ marginTop: 2 }}>
                    {timeAgo(c.createdAt)}
                    {(c.authorId === me?.id || mine) && (
                      <button type="button" className="text-link tiny" style={{ marginLeft: 10 }} onClick={() => delComment.mutate(c.id)}>Delete</button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <form className="chat-compose" style={{ position: 'static', marginTop: 8, borderTop: 0 }} onSubmit={(e) => { e.preventDefault(); if (draft.trim()) comment.mutate(); }}>
            <Avatar src={me?.photoUrl} name={me?.name} size={36} />
            <label htmlFor="comment-input" className="sr-only">Add a comment</label>
            <input id="comment-input" className="input" placeholder="Add a comment" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={500} />
            <button type="submit" className="btn btn-primary" disabled={!draft.trim() || comment.isPending}>Post</button>
          </form>
        </section>
      </div>
    </div>
  );
}
