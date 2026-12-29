import { Button } from '@gabiliz/forge-react/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@gabiliz/forge-react/dialog';
import { Textarea } from '@gabiliz/forge-react/textarea';
import {
  type ChangesToDescribe,
  type DescribedChange,
  describeChanges,
  MAX_MESSAGE_LENGTH,
  type Version,
} from '@gabiliz/forge-shared';
import { useMutation } from '@tanstack/react-query';
import {
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { RequestError } from '../api.ts';
import { ErrorMessage } from '../pages/messages.tsx';
import { DEFAULTS } from './defaults.ts';

/** Other pages show the message in one line, such as the options for comparing versions. */
const toOneLine = (text: string) => text.replace(/\s*[\r\n]+\s*/g, ' ');

interface SaveDialogProps extends Required<Omit<ChangesToDescribe, 'defaults'>> {
  disabled: boolean;
  /** Id of the text that says why it is disabled. */
  reasonId: string | undefined;
  save: (message: string) => Promise<Version>;
  onSaved: (version: Version) => void;
  /** A newer version exists. The edits stay and now apply to it. */
  onStale: () => void;
  /** The dialog, which shows any other error, was closed before the save failed. */
  onFailedWhileClosed: () => void;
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
  onFailedWhileClosed,
}: SaveDialogProps) {
  const [open, setOpen] = useState(false);
  // For the end of a save, which can come after the dialog was closed.
  const isOpen = useRef(open);
  isOpen.current = open;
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

  /** `isPending` comes a moment later, and a second Enter can be faster. */
  const saving = useRef(false);
  const mutation = useMutation({
    mutationFn: save,
    onSettled: () => {
      saving.current = false;
    },
    onSuccess: (version) => {
      setOpen(false);
      onSaved(version);
    },
    onError: (error) => {
      if (error instanceof RequestError && error.code === 'stale_version') {
        setOpen(false);
        onStale();
      } else if (!isOpen.current) onFailedWhileClosed();
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (saving.current) return;
    saving.current = true;
    mutation.mutate(message);
  };
  const edit = ({ currentTarget: field }: ChangeEvent<HTMLTextAreaElement>) => {
    const text = toOneLine(field.value);
    if (text !== field.value) {
      // Changed here and not only in the state, which would move the cursor to the end.
      const cursor = toOneLine(field.value.slice(0, field.selectionStart)).length;
      field.value = text;
      field.setSelectionRange(cursor, cursor);
    }
    setTyped(text);
  };
  const saveOnEnter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter') return;
    // That Enter accepts the text of an input method. Safari only says so with the old key code.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    // A key held down since the button that opened the dialog must not save.
    if (!event.repeat) event.currentTarget.form?.requestSubmit();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        // What was typed for the version before is not about this one.
        if (next && mutation.isSuccess) setTyped(null);
        selectOnFocus.current = next && (typed === null || mutation.isSuccess);
        // A save that is still running stays, so the button below can say so.
        if (!saving.current) mutation.reset();
      }}
    >
      {/* One save at a time: a second one would start from a version that is about to be old. */}
      <DialogTrigger disabled={disabled} loading={mutation.isPending} aria-describedby={reasonId}>
        {mutation.isPending ? 'Saving…' : 'Save version'}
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
          <Textarea
            className="save-message"
            label="What changed?"
            description="Suggested from the list above. You can change it. Press Enter to save."
            required
            autoGrow
            rows={5}
            maxLength={MAX_MESSAGE_LENGTH}
            enterKeyHint="done"
            value={message}
            onChange={edit}
            onKeyDown={saveOnEnter}
            onFocus={(event) => {
              // Only as the dialog opens, so typing replaces the suggestion.
              if (selectOnFocus.current) event.currentTarget.select();
              selectOnFocus.current = false;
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
