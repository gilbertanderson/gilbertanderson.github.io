import type { MouseEvent } from 'react';
import { goToChapter } from './motion';

/** A plain click scrolls to the chapter; ctrl, cmd, shift and alt clicks stay with the browser. */
export const chapterClick = (id: string) => (e: MouseEvent) => {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  goToChapter(id);
};
