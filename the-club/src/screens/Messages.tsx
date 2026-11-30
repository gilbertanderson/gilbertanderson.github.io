import React from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { API } from '@/lib/api';
import type { Thread } from '@/types';
import { useMe } from '@/hooks/useMe';
import { Avatar } from '@/components/atoms/Avatar';
import { Seal } from '@/components/atoms/Seal';
import { Empty, Loading, TopBar } from '@/components/ui';
import { timeAgo } from '@/lib/format';

/** Who a conversation is with: a person, a club's group chat, or the concierge. */
export function useThreadIdentity(thread: Thread | undefined, meId?: string) {
  const otherId = thread?.type === 'club' ? undefined : thread?.participants.find((p) => p !== meId);
  const other = useQuery({ queryKey: ['user', otherId], queryFn: () => API.getUser(otherId!).then((r) => r.user), enabled: !!otherId, staleTime: 300_000 });
  const club = useQuery({ queryKey: ['club-summary', thread?.clubId], queryFn: () => API.getClub(thread!.clubId!).then((r) => r.club), enabled: thread?.type === 'club' && !!thread.clubId, staleTime: 300_000 });
  if (thread?.type === 'club') {
    const c = club.data;
    return { name: thread.title ?? c?.name ?? 'Club chat', sub: 'Club chat', avatar: c ? <Seal color={c.colors[0]} monogram={c.monogram} size={44} /> : <Avatar name={thread.title} size={44} />, link: c ? `/clubs/${c.id}` : undefined };
  }
  const u = other.data;
  return { name: thread?.type === 'support' ? thread.title ?? 'Concierge' : u?.name ?? '…', sub: thread?.type === 'support' ? 'Help with the demo' : u ? `@${u.handle}` : '', avatar: <Avatar src={u?.photoUrl} name={u?.name ?? thread?.title} size={44} />, link: u && thread?.type === 'dm' ? `/people/${u.id}` : undefined };
}

function ThreadRow({ thread, meId }: { thread: Thread; meId?: string }) {
  const who = useThreadIdentity(thread, meId);
  return (
    <Link to={`/messages/${thread.id}`} className="thread-row">
      {who.avatar}
      <div className="who">
        <div className="name"><span>{who.name}</span><span className="time">{timeAgo(thread.lastMessageAt)}</span></div>
        <div className="preview">{thread.lastMessage || 'No messages yet'}</div>
      </div>
    </Link>
  );
}

export default function Messages() {
  const { data: me } = useMe();
  const q = useQuery({ queryKey: ['threads'], queryFn: () => API.getThreads(), refetchInterval: 20_000 });
  const threads = q.data?.threads ?? [];
  return (
    <div>
      <TopBar back="/home" title="Messages" />
      <div className="page">
        {q.isLoading ? <Loading /> : threads.length === 0 ? (
          <Empty title="No conversations yet" desc="Message a member from their profile, or open your club’s chat from its page." />
        ) : threads.map((t) => <ThreadRow key={t.id} thread={t} meId={me?.id} />)}
      </div>
    </div>
  );
}
