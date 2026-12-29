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
import {
  type ChangesToDescribe,
  type DescribedChange,
  describeChanges,
  MAX_MESSAGE_LENGTH,
  type Version,
} from '@gabiliz/forge-shared';
import { useMutation } from '@tanstack/react-query';
import { type FormEvent, useId, useMemo, useRef, useState } from 'react';
import { RequestError } from '../api.ts';
import { ErrorMessage } from '../pages/messages.tsx';
import { DEFAULTS } from './defaults.ts';

interface SaveDialogProps extends Required<Omit<ChangesToDescribe, 'defaults'>> {
  disabled: boolean;
  /** Id of the text that says why it is disabled. */
  reasonId: string | undefined;
  save: (message: string) => Promise<Version>;
  onSaved: (version: Version) => void;
  /** A newer version exists. The edits stay and now apply to it. */
  onStale: () => void;
}

export function SaveDialog({
  before,
  after,
  palettes,
  disabled,
  reasonId,
  save,
  onSaved,
  onStale,
}: SaveDialogProps) {
  const [open, setOpen] = useState(false);
  /** What the person typed. Null while the message is still the suggested one. */
  const [typed, setTyped] = useState<string | null>(null);
  const { before: oldPalette, after: palette } = palettes;
  const current = useMemo(
    () =>
      open
        ? describeChanges({
            before,
            after,
            defaults: DEFAULTS,
            palettes: { before: oldPalette, after: palette },
          })
        : null,
    [open, before, after, oldPalette, palette],
  );
  // Stays as it was while the dialog fades out: after a save there are no changes left to show.
  const shown = useRef(current);
  if (current) shown.current = current;
  const { changes, message: suggestion } = shown.current ?? { changes: [], message: '' };
  const message = typed ?? suggestion;
  const selectOnFocus = useRef(false);
  const listTitle = useId();

  const mutation = useMutation({
    mutationFn: save,
    onSuccess: (version) => {
      setOpen(false);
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
        // What was typed for the version before is not about this one.
        if (next && mutation.isSuccess) setTyped(null);
        selectOnFocus.current = next && (typed === null || mutation.isSuccess);
        mutation.reset();
      }}
    >
      <DialogTrigger disabled={disabled} aria-describedby={reasonId}>
        Save version
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Save version</DialogTitle>
        <DialogDescription>Your changes become a new version of this set.</DialogDescription>
        <form className="stack" onSubmit={submit}>
          <div className="save-changes">
            <h3 id={listTitle}>Compared with the saved version</h3>
            <ul aria-labelledby={listTitle}>
              {changes.map((change) => (
                <ChangeLine key={change.name} change={change} />
              ))}
            </ul>
          </div>
          <TextField
            label="What changed?"
            description="Suggested from the list above. You can change it."
            required
            maxLength={MAX_MESSAGE_LENGTH}
            value={message}
            onChange={(event) => setTyped(event.target.value)}
            onFocus={(event) => {
              // Only as the dialog opens, so typing replaces the suggestion.
              if (!selectOnFocus.current) return;
              selectOnFocus.current = false;
              const input = event.currentTarget;
              input.select();
              // The browser scrolls to the end of the selection. A long suggestion shows its start.
              requestAnimationFrame(() => {
                input.scrollLeft = 0;
              });
            }}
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

function ChangeLine({ change: { name, before, after, colors } }: { change: DescribedChange }) {
  return (
    <li>
      <span className="save-change-name">{name}:</span>{' '}
      {before !== undefined && (
        <>
          <Swatch color={colors?.before} />
          {before} to{' '}
        </>
      )}
      <Swatch color={colors?.after} />
      {after}
    </li>
  );
}

const Swatch = ({ color }: { color: string | null | undefined }) =>
  color ? <span aria-hidden="true" className="swatch" style={{ backgroundColor: color }} /> : null;
