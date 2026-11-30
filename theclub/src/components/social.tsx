import React from 'react';
import { Link } from 'react-router';
import type { Club, Post } from '@/types';
import { useTheme } from '@/theme/ThemeContext';
import { Avatar } from '@/components/atoms/Avatar';
import { Seal } from '@/components/atoms/Seal';
import { Icon } from '@/components/atoms/Icon';
import { photoSrc, plural, timeAgo } from '@/lib/format';

/** An Instagram-style post: who, where, the photo, then likes and caption. */
export function FeedPost({ post, onLike, actions }: { post: Post; onLike?: () => void; actions?: React.ReactNode }) {
  const { clubStyle } = useTheme();
  const photo = photoSrc(post.photo);
  const style = post.club ? clubStyle(post.club.colors) : undefined;
  return (
    <article className={`feed-post${photo ? '' : ' text-only'}${post.kind === 'announcement' ? ' notice' : ''}`} style={style} aria-label={`Post by ${post.author?.name ?? 'a member'}`}>
      <header className="feed-post-head">
        <Link to={`/people/${post.authorId}`} tabIndex={-1} aria-hidden="true"><Avatar src={post.author?.photoUrl} name={post.author?.name} size={36} /></Link>
        <div className="who">
          <Link to={`/people/${post.authorId}`} className="name">{post.author?.name ?? 'A member'}</Link>
          {post.club && (
            <Link to={`/clubs/${post.club.id}?tab=posts`} className="where">
              <Seal color={post.club.colors[0]} monogram={post.club.monogram} size={14} />{post.club.name}
            </Link>
          )}
        </div>
        {post.pinned && <span className="pill pill-primary">{Icon.star}Pinned</span>}
        {post.kind === 'announcement' && !post.pinned && <span className="pill">{Icon.megaphone}Club notice</span>}
        {actions}
      </header>
      {photo ? (
        <Link to={`/posts/${post.id}`} className="feed-post-photo" aria-label="Open post">
          <img src={photo} alt={post.body ? `Photo: ${post.body}` : `Photo shared by ${post.author?.name ?? 'a member'}`} loading="lazy" />
        </Link>
      ) : (
        <Link to={`/posts/${post.id}`} className="feed-post-text">{post.body}</Link>
      )}
      <div className="feed-post-actions">
        <button type="button" className="like-btn" aria-pressed={post.likedByMe} onClick={onLike} disabled={!onLike}>
          {post.likedByMe ? Icon.heartFill : Icon.heart}
          <span className="sr-only">{post.likedByMe ? 'Unlike' : 'Like'}</span>
        </button>
        <Link to={`/posts/${post.id}`} className="like-btn" aria-label={`Comments, ${post.commentCount}`}>{Icon.chat}</Link>
      </div>
      <div className="feed-post-foot">
        <p className="strong small">{plural(post.likeCount, 'like')}</p>
        {photo && post.body && (
          <p className="caption"><Link to={`/people/${post.authorId}`} className="strong">{post.author?.name}</Link> {post.body}</p>
        )}
        {post.commentCount > 0 && <Link to={`/posts/${post.id}`} className="small muted view-comments">View {post.commentCount === 1 ? '1 comment' : `all ${post.commentCount} comments`}</Link>}
        <p className="tiny muted">{timeAgo(post.createdAt)}</p>
      </div>
    </article>
  );
}

/** Square photo grid for profiles and clubs. Text posts show as a caption tile. */
export function PostGrid({ posts }: { posts: Post[] }) {
  return (
    <ul className="post-grid">
      {posts.map((p) => {
        const photo = photoSrc(p.photo);
        return (
          <li key={p.id}>
            <Link to={`/posts/${p.id}`} className={photo ? '' : 'text-tile'} aria-label={p.body ? `Post: ${p.body.slice(0, 80)}` : 'Photo post'}>
              {photo ? <img src={photo} alt="" loading="lazy" /> : <span>{p.body}</span>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Your clubs as a row of seals with a gilt ring, like stories. */
export function ClubStories({ clubs }: { clubs: Club[] }) {
  return (
    <ul className="stories" aria-label="Your clubs">
      {clubs.map((c) => (
        <li key={c.id}>
          <Link to={`/clubs/${c.id}`} className="story">
            <span className="story-ring"><Seal color={c.colors[0]} monogram={c.monogram} size={60} /></span>
            <span className="story-name">{c.name}</span>
          </Link>
        </li>
      ))}
      <li>
        <Link to="/discover?tab=clubs" className="story">
          <span className="story-ring add" aria-hidden="true">{Icon.plus}</span>
          <span className="story-name">Find clubs</span>
        </Link>
      </li>
    </ul>
  );
}
