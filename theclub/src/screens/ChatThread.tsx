import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { API } from '@/lib/api';
import type { Message } from '@/types';
import { useMe } from '@/hooks/useMe';
import { useToast } from '@/components/atoms/Toast';
import { Icon } from '@/components/atoms/Icon';
import { Empty, Loading, TopBar } from '@/components/ui';
import { clock } from '@/lib/format';
import { useThreadIdentity } from './Messages';

function Sender({ id }: { id: string }) {
  const u = useQuery({ queryKey: ['user', id], queryFn: () => API.getUser(id).then((r) => r.user), staleTime: 300_000 });
  return <div className="bubble-sender">{u.data?.name ?? ''}</div>;
}

export default function ChatThread() {
  const { threadId = '' } = useParams();
  const qc = useQueryClient();
  const { showToast } = useToast();
  const { data: me } = useMe();
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const q = useQuery({ queryKey: ['messages', threadId], queryFn: () => API.getMessages(threadId), refetchInterval: 4000, retry: false });
  const who = useThreadIdentity(q.data?.thread, me?.id);
  const send = useMutation({
    mutationFn: (text: string) => API.sendMessage(threadId, text),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['messages', threadId] }); void qc.invalidateQueries({ queryKey: ['threads'] }); },
    onError: (e: Error) => showToast(e.message),
  });
  const messages = q.data?.messages ?? [];

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  if (q.isLoading) return <Loading />;
  if (!q.data) return <div className="page"><TopBar back="/messages" /><Empty title="This conversation isn’t available" desc={(q.error as Error)?.message} /></div>;
  const isClub = q.data.thread.type === 'club';

  // Group consecutive messages from the same sender, like a chat app does.
  const groups: Message[][] = [];
  for (const m of messages) {
    const last = groups[groups.length - 1];
    if (last && last[0].senderId === m.senderId) last.push(m);
    else groups.push([m]);
  }

  return (
    <div className="chat">
      <TopBar
        back="/messages"
        title={who.name}
        actions={who.link ? <Link to={who.link} className="btn btn-ghost btn-sm">{isClub ? 'Club' : 'Profile'}</Link> : undefined}
      />
      <div className="page page-narrow" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div className="chat-log" role="log" aria-live="polite" aria-label={`Conversation with ${who.name}`}>
          {messages.length === 0 && <p className="muted" style={{ textAlign: 'center', marginTop: 40 }}>Say hello.</p>}
          {groups.map((g) => {
            const mine = g[0].senderId === me?.id;
            return (
              <div key={g[0].id} className={`bubble-group${mine ? ' mine' : ''}`}>
                {!mine && isClub && <Sender id={g[0].senderId} />}
                {g.map((m) => <div key={m.id} className={`bubble ${mine ? 'mine' : 'theirs'}`}>{m.content}</div>)}
                <div className="bubble-time">{clock(g[g.length - 1].createdAt)}</div>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>
        <form className="chat-compose" onSubmit={(e) => { e.preventDefault(); const t = draft.trim(); if (!t) return; setDraft(''); send.mutate(t); }}>
          <label htmlFor="chat-input" className="sr-only">Message</label>
          <input id="chat-input" className="input" placeholder="Message" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={2000} autoComplete="off" />
          <button type="submit" className="btn btn-primary" aria-label="Send" disabled={!draft.trim()}>{Icon.send}</button>
        </form>
      </div>
    </div>
  );
}
