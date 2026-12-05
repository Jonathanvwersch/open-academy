import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../api/authenticated-fetch.js';
import { getJson } from '../../api/query-client.js';
import { CopyTextButton } from '../../components/copy-text-button.js';
import { Button } from '../../components/ui/button.js';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card.js';
import { siteUrl } from '../../lib/site-origins.js';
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
  const url = new URL(path, window.location.origin);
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
      const res = await apiFetch(`/api/mcp/connections/${encodeURIComponent(id)}`, {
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
      <p>Add this URL as a remote MCP server in your AI app and choose no authentication.</p>
      <div className="space-y-2">
        <label className="block font-medium" htmlFor="academy-mcp-url">
          Server URL
        </label>
        <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center">
          <input
            id="academy-mcp-url"
            className="min-w-0 w-full rounded-md border bg-background px-3 py-2 font-mono text-xs"
            readOnly
            value={url.href}
            onFocus={(event) => event.currentTarget.select()}
          />
          <CopyTextButton label="Copy server URL" getText={() => url.href} />
        </div>
      </div>
      {['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ? (
        <p>A local AI client can use this address. A cloud client needs a public HTTPS address.</p>
      ) : null}
      <a
        className="inline-block text-primary underline underline-offset-4"
        href={siteUrl('/docs#study')}
      >
        Connect your AI agent to save study progress
      </a>
      {connections.data?.length ? (
        <section className="space-y-2 border-t pt-4">
          <h3 className="font-heading font-medium">Connected apps</h3>
          <ul className="divide-y">
            {connections.data.map(({ id, name, authorEnabled }) => (
              <li
                key={id}
                className="flex flex-col items-start gap-2 py-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="min-w-0 break-words">{name}</span>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={authorEnabled ? 'outline' : 'default'}
                    disabled={editing.isPending}
                    onClick={() => editing.mutate({ id, authorEnabled: !authorEnabled })}
                  >
                    {authorEnabled ? 'Remove course editing' : 'Allow course editing'}
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={disconnect.isPending}
                    onClick={() => disconnect.mutate(id)}
                    aria-label={`Disconnect ${name}`}
                  >
                    Disconnect
                  </Button>
                </div>
              </li>
            ))}
          </ul>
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
