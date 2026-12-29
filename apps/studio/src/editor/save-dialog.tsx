import { Button } from '@gabiliz/forge-react/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@gabiliz/forge-react/dialog';
import { TextField } from '@gabiliz/forge-react/text-field';
import type { Version } from '@gabiliz/forge-shared';
import { useMutation } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { RequestError } from '../api.ts';
import { ErrorMessage } from '../pages/messages.tsx';

interface SaveDialogProps {
  disabled: boolean;
  /** Id of the text that says why it is disabled. */
  reasonId: string | undefined;
  changeCount: number;
  save: (message: string) => Promise<Version>;
  onSaved: (version: Version) => void;
  /** A newer version exists. The edits stay and now apply to it. */
  onStale: () => void;
}

export function SaveDialog({
  disabled,
  reasonId,
  changeCount,
  save,
  onSaved,
  onStale,
}: SaveDialogProps) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const mutation = useMutation({
    mutationFn: save,
    onSuccess: (version) => {
      setOpen(false);
      setMessage('');
      onSaved(version);
    },
    onError: (error) => {
      if (!(error instanceof RequestError) || error.code !== 'stale_version') return;
      setOpen(false);
      onStale();
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    mutation.mutate(message);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        mutation.reset();
      }}
    >
      <DialogTrigger disabled={disabled} aria-describedby={reasonId}>
        Save version
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Save version</DialogTitle>
        <DialogDescription>
          {changeCount === 1 ? '1 token changed.' : `${changeCount} tokens changed.`}
        </DialogDescription>
        <form className="stack" onSubmit={submit}>
          <TextField
            label="What changed?"
            required
            maxLength={200}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
          {mutation.isError && <ErrorMessage error={mutation.error} />}
          <div className="row end">
            <DialogClose>Cancel</DialogClose>
            <Button type="submit" loading={mutation.isPending}>
              {mutation.isPending ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
