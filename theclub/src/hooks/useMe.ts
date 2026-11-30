import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { API } from '@/lib/api';

/** Current signed-in person. Cached under ['me']. */
export function useMe() {
  return useQuery({ queryKey: ['me'], queryFn: () => API.getMe().then((r) => r.user), staleTime: 60_000 });
}

const LAST_SEEN = 'theclub_last_seen_messages';

/** True when a conversation has a message newer than the last visit to Messages. */
export function useUnreadMessages() {
  const location = useLocation();
  const [lastSeen, setLastSeen] = useState(() => localStorage.getItem(LAST_SEEN) ?? new Date(0).toISOString());
  const { data } = useQuery({ queryKey: ['threads'], queryFn: () => API.getThreads(), refetchInterval: 20_000 });
  const onMessages = location.pathname.startsWith('/messages');

  useEffect(() => {
    if (!onMessages) return;
    const ts = new Date().toISOString();
    localStorage.setItem(LAST_SEEN, ts);
    setLastSeen(ts);
  }, [onMessages, data]);

  return !onMessages && (data?.threads ?? []).some((t) => t.lastMessageAt > lastSeen && !!t.lastMessage);
}
