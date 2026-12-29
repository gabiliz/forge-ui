import { Stack } from '@gabiliz/forge-react';
import { Button } from '@gabiliz/forge-react/button';
import { Card } from '@gabiliz/forge-react/card';
import { TextField } from '@gabiliz/forge-react/text-field';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api, queries } from '../api.ts';
import { formatDate } from '../format.ts';
import { ErrorMessage, Loading } from './messages.tsx';

export function SetsPage() {
  const sets = useQuery(queries.sets);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const create = useMutation({
    mutationFn: api.createSet,
    onSuccess: (set) => {
      queryClient.setQueryData(queries.set(set.id).queryKey, set);
      queryClient.invalidateQueries({ queryKey: queries.sets.queryKey, exact: true });
      navigate(`/sets/${set.id}`);
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate({ name });
  };

  return (
    <>
      <title>Token sets · Token Studio</title>
      <h1>Token sets</h1>
      {sets.isPending && <Loading />}
      {sets.isError && <ErrorMessage error={sets.error} />}
      {sets.data?.length === 0 && <p>You have no token sets yet. Create one to start editing.</p>}
      {sets.data && sets.data.length > 0 && (
        <ul className="cards">
          {sets.data.map((set) => (
            <Card as="li" key={set.id}>
              <Stack direction="row" gap={3} align="center" justify="between" wrap>
                <Link to={`/sets/${set.id}`}>{set.name}</Link>
                <span className="muted">
                  Version {set.versionNumber}, {formatDate(set.updatedAt)}
                </span>
              </Stack>
            </Card>
          ))}
        </ul>
      )}
      <h2>New token set</h2>
      <form className="row form" onSubmit={submit}>
        <TextField
          label="Name"
          description="Starts with the tokens on the main branch."
          required
          maxLength={80}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Button type="submit" loading={create.isPending}>
          {create.isPending ? 'Creating…' : 'Create'}
        </Button>
      </form>
      {create.isError && <ErrorMessage error={create.error} />}
    </>
  );
}
