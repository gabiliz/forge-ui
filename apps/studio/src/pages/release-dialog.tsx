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
import type { CreateRelease, VersionSummary } from '@gabiliz/forge-shared';
import { useMutation } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { api } from '../api.ts';
import { Select } from '../select.tsx';
import { ErrorMessage } from './messages.tsx';

const BUMP_OPTIONS = [
  { value: 'patch', label: 'Patch: small visual fixes' },
  { value: 'minor', label: 'Minor: a visible change' },
  { value: 'major', label: 'Major: users must adapt' },
];

export function ReleaseDialog({
  version,
  onReleased,
}: {
  version: VersionSummary;
  onReleased: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [bump, setBump] = useState<CreateRelease['bump']>('patch');
  const [summary, setSummary] = useState(version.message);
  const release = useMutation({
    mutationFn: api.release,
    onSuccess: () => {
      setOpen(false);
      onReleased();
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    release.mutate({ tokenVersionId: version.id, bump, summary });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        release.reset();
      }}
    >
      <DialogTrigger size="sm" aria-label={`Release version ${version.number}`}>
        Release
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Release version {version.number}</DialogTitle>
        <DialogDescription>
          Opens a public pull request on GitHub, from your account. Nothing is published until it is
          merged.
        </DialogDescription>
        <form className="stack" onSubmit={submit}>
          <Select
            label="Version bump"
            options={BUMP_OPTIONS}
            value={bump}
            onChange={(event) => setBump(event.target.value as CreateRelease['bump'])}
          />
          <TextField
            label="Changelog entry"
            required
            maxLength={500}
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
          />
          {release.isError && <ErrorMessage error={release.error} />}
          <div className="row end">
            <DialogClose>Cancel</DialogClose>
            <Button type="submit" disabled={release.isPending}>
              {release.isPending ? 'Opening…' : 'Open pull request'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
