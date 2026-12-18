import { useState, type FormEvent } from 'react';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Rating from '@mui/material/Rating';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { GITHUB_REPOSITORY } from '../github';
import { shape } from '../theme';

type Props =
  | { variant: 'dialog'; open: boolean; onOpenChange: (open: boolean) => void }
  | { variant: 'menu'; onOpen: () => void }
  | { variant?: 'footer' };

export function createFeedbackIssueUrl(rating: number, comment: string): string {
  const url = new URL(`${GITHUB_REPOSITORY}/issues/new`);
  url.searchParams.set('title', 'Website feedback');
  url.searchParams.set('body', `Rating: ${rating}/5\n\n${comment.trim()}`);
  return url.toString();
}

export default function FeedbackButton(props: Props) {
  const [localOpen, setLocalOpen] = useState(false);
  const [rating, setRating] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const menuVariant = props.variant === 'menu';
  const dialogVariant = props.variant === 'dialog';
  const open = dialogVariant ? props.open : localOpen;

  function setDialogOpen(next: boolean) {
    if (dialogVariant) props.onOpenChange(next);
    else setLocalOpen(next);
  }

  function showForm() {
    if (menuVariant) {
      props.onOpen();
      return;
    }
    setDialogOpen(true);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (rating === null || !comment.trim()) return;
    window.open(createFeedbackIssueUrl(rating, comment), '_blank', 'noopener,noreferrer');
    setDialogOpen(false);
  }

  return (
    <>
      {menuVariant ? (
        <ButtonBase
          onClick={showForm}
          aria-haspopup="dialog"
          sx={{
            width: 1,
            justifyContent: 'flex-start',
            alignItems: 'baseline',
            gap: 2,
            py: 1,
            minHeight: 44,
            textAlign: 'left',
            borderRadius: shape.sm,
            '&:hover, &.Mui-focusVisible': { bgcolor: 'action.hover' },
          }}
        >
          <Stack>
            <Typography component="span" sx={{ fontWeight: 600, fontSize: 18, letterSpacing: '-0.02em' }}>Feedback</Typography>
            <Typography component="span" sx={{ fontSize: 13, color: 'text.secondary' }}>Share your experience</Typography>
          </Stack>
        </ButtonBase>
      ) : dialogVariant ? null : (
        <ButtonBase
          onClick={showForm}
          aria-haspopup="dialog"
          sx={{
            minHeight: 44,
            color: 'inherit',
            fontSize: 'inherit',
            textDecoration: 'underline',
            textUnderlineOffset: '3px',
            borderRadius: shape.sm,
            '&:hover': { color: 'primary.main' },
          }}
        >
          Feedback
        </ButtonBase>
      )}
      {open ? (
        <Dialog open onClose={() => setDialogOpen(false)} aria-labelledby="feedback-dialog-title" fullWidth maxWidth="xs">
          <Stack component="form" onSubmit={submit}>
            <DialogTitle id="feedback-dialog-title">Share feedback</DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ pt: 1 }}>
                <Stack spacing={0.75}>
                  <Typography id="feedback-rating-label" variant="body2">Your rating</Typography>
                  <Rating
                    id="feedback-rating"
                    name="feedback-rating"
                    aria-labelledby="feedback-rating-label"
                    value={rating}
                    onChange={(_, value) => setRating(value)}
                    getLabelText={(value) => `${value} ${value === 1 ? 'Star' : 'Stars'}`}
                  />
                </Stack>
                <TextField
                  label="Your feedback"
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  multiline
                  minRows={4}
                  fullWidth
                  slotProps={{ htmlInput: { maxLength: 5000, required: true } }}
                />
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2.5 }}>
              <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button type="submit" variant="contained" disabled={rating === null || !comment.trim()}>Submit feedback</Button>
            </DialogActions>
          </Stack>
        </Dialog>
      ) : null}
    </>
  );
}
