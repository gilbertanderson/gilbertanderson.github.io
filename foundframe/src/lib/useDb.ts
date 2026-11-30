import { useQuery } from '@tanstack/react-query';
import { loadDb } from './store';

/** The demo database. Every view re-reads it when anything changes, in this tab or another. */
export function useDb() {
  return useQuery({ queryKey: ['db'], queryFn: loadDb, staleTime: Infinity, retry: false });
}
