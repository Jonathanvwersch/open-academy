import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiFetch } from '../../api/authenticated-fetch.js';
import { getJson } from '../../api/query-client.js';
import { CopyTextButton } from '../../components/copy-text-button.js';
import { Button } from '../../components/ui/button.js';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card.js';
import { tutorStatusQueryOptions } from './queries.js';

const connectionsKey = ['mcp-connections'] as const;

export function AiConnectionSettings() {
  const { data } = useQuery(tutorStatusQueryOptions());
  if (!data?.publicLessonsMcp) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Use your own AI</CardTitle>
      </CardHeader>
      <CardContent className="pb-6">
        <ConnectYourAi path={data.publicLessonsMcp} />
      </CardContent>
    </Card>
  );
}

function ConnectYourAi({ path }: { path: string }) {
  const [mode, setMode] = useState<'study' | 'library'>('study');
  const study = mode === 'study';
  const url = new URL(study ? `${path}/study` : path, window.location.origin);
  const client = useQueryClient();
  const connections = useQuery({
    queryKey: connectionsKey,
    queryFn: ({ signal }) =>
      getJson<Array<{ id: string; name: string; authorEnabled: boolean }>>(
        '/api/mcp/connections',
        'Could not load connected apps.',
        signal,
      ),
  });
  const editing = useMutation({
    mutationFn: async ({ id, authorEnabled }: { id: string; authorEnabled: boolean }) => {
      const res = await apiFetch('/api/mcp/connections/' + encodeURIComponent(id), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ authorEnabled }),
      });
      if (!res.ok)
        throw new Error(
          res.status === 403
            ? 'Sign in to enable course editing.'
            : 'Could not change course editing permission.',
        );
    },
    onSuccess: () => client.invalidateQueries({ queryKey: connectionsKey }),
  });
  const disconnect = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiFetch(`/api/mcp/connections/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Could not disconnect the app. Try again.');
    },
    onSuccess: () => client.invalidateQueries({ queryKey: connectionsKey }),
  });
  return (
    <div className="space-y-5 text-foreground">
      <fieldset className="space-y-2">
        <legend className="mb-2 font-medium">What would you like to do?</legend>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name="connector-mode"
            checked={study}
            onChange={() => setMode('study')}
          />{' '}
          Study and save my progress
        </label>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name="connector-mode"
            checked={!study}
            onChange={() => setMode('library')}
          />{' '}
          Read public lessons
        </label>
      </fieldset>
      <p>
        {study
          ? 'Add this URL as a remote MCP server in your AI app. Choose OAuth and approve the connection in the browser where you study.'
          : 'Add this URL as a remote MCP server in your AI app and choose no authentication.'}
      </p>
      <div className="space-y-2">
        <label className="block font-medium" htmlFor="academy-mcp-url">
          Server URL
        </label>
        <input
          id="academy-mcp-url"
          className="w-full rounded-md border bg-background px-3 py-2 font-mono text-xs"
          readOnly
          value={url.href}
          onFocus={(event) => event.currentTarget.select()}
        />
        <CopyTextButton label="Copy server URL" getText={() => url.href} />
      </div>
      {['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ? (
        <p>A local AI client can use this address. A cloud client needs a public HTTPS address.</p>
      ) : null}
      <blockquote className="border-l-2 border-primary/40 pl-3">
        {study
          ? '“Start my next Open Academy activity. Ask me one question at a time.”'
          : '“Find an Open Academy lesson on vectors.”'}
      </blockquote>
      <p className="text-muted-foreground">
        Your AI provider handles the conversation.{' '}
        {study
          ? 'Open Academy saves your answers and review dates.'
          : 'Public reading shares no learner records.'}{' '}
        <a className="underline" href="/privacy.html">
          Privacy
        </a>
      </p>
      {connections.data?.length ? (
        <section className="space-y-2">
          <h3 className="font-medium">Connected apps</h3>
          {connections.data.map(({ id, name, authorEnabled }) => (
            <div key={id} className="flex flex-wrap items-center justify-between gap-2">
              <span>{name}</span>
              <Button
                size="sm"
                variant="outline"
                disabled={editing.isPending}
                onClick={() => editing.mutate({ id, authorEnabled: !authorEnabled })}
              >
                {authorEnabled ? 'Remove course editing' : 'Allow course editing'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={disconnect.isPending}
                onClick={() => disconnect.mutate(id)}
                aria-label={`Disconnect ${name}`}
              >
                Disconnect
              </Button>
            </div>
          ))}
        </section>
      ) : null}
      {editing.error || connections.error || disconnect.error ? (
        <p role="alert">
          {editing.error?.message ?? connections.error?.message ?? disconnect.error?.message}
        </p>
      ) : null}
    </div>
  );
}
