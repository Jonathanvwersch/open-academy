import type { TutoringMemoryUpdate } from '@open-academy/engine/api';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Button } from '../../components/ui/button.js';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/card.js';
import { Dialog, DialogContent, DialogTitle } from '../../components/ui/dialog.js';
import { Input } from '../../components/ui/input.js';
import { MemoryNote } from './memory-note.js';
import { preferenceSummary, TeachingPreferences } from './memory-preferences.js';
import { type SaveMemoryChange, useLearnerMemory, useSaveMemoryChange } from './memory-queries.js';

export function LearnerMemorySettings() {
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Learner memory</CardTitle>
        <CardDescription>
          Manage the preferences and study notes your connected AI can use.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <Button
          variant="outline"
          size="sm"
          aria-expanded={open}
          aria-controls="learner-memory"
          onClick={() => setOpen(!open)}
        >
          {open ? 'Close memory' : 'Manage memory'}
        </Button>
        <div id="learner-memory" hidden={!open}>
          {open && <MemoryControls />}
        </div>
      </CardContent>
    </Card>
  );
}

function MemoryControls() {
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [removal, setRemoval] = useState<{
    change: TutoringMemoryUpdate;
    title: string;
    description: string;
  } | null>(null);
  const query = useLearnerMemory(search);
  const update = useSaveMemoryChange();
  const save: SaveMemoryChange = (change, onSaved) => update.mutate(change, { onSuccess: onSaved });
  const data = query.data?.pages[0];
  const loadError = query.isError && (
    <div className="space-y-2">
      <p role="alert" className="text-destructive">
        Could not load learner memory.
      </p>
      <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
        Try again
      </Button>
    </div>
  );
  if (!query.data || !data)
    return (
      loadError || (
        <p role="status" className="text-muted-foreground">
          Loading learner memory…
        </p>
      )
    );
  const notes = query.data.pages.flatMap((page) => page.memories);
  const formatTime = (value: string) =>
    new Intl.DateTimeFormat(undefined, {
      timeZone: data.timeZone,
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    }).format(new Date(value));
  const noteErrorId =
    update.isError &&
    (update.variables.action === 'save_memory' || update.variables.action === 'rate_memory')
      ? update.variables.id
      : undefined;
  const updateError = update.isError && (
    <p role="alert" className="text-destructive">
      {update.error.message}
    </p>
  );
  return (
    <div className="space-y-6">
      {loadError}
      {!noteErrorId && !removal && updateError}
      <TeachingPreferences data={data} busy={update.isPending} save={save} />
      <section className="space-y-3 border-t pt-4" aria-label="Temporary preferences">
        <h3 className="font-heading text-base">Temporary preferences</h3>
        <p className="text-muted-foreground">
          {data.reviewsPausedUntil
            ? `Reviews paused until ${formatTime(data.reviewsPausedUntil)}.`
            : data.reviewsPaused
              ? `Daily review quiet hours are active in ${data.timeZone}.`
              : 'Reviews follow your study schedule.'}
        </p>
        <Button
          variant="outline"
          size="sm"
          disabled={update.isPending}
          onClick={() =>
            save(
              data.reviewsPausedUntil
                ? { action: 'resume_reviews' }
                : { action: 'pause_reviews', until: 'tonight' },
            )
          }
        >
          {data.reviewsPausedUntil ? 'End temporary pause' : 'Pause reviews until midnight'}
        </Button>
        {data.overrides.map((override) => (
          <div key={override.id} className="space-y-1.5">
            <p className="whitespace-pre-wrap break-words">
              {preferenceSummary(override.preferences)}
            </p>
            <p className="text-xs text-muted-foreground">
              {override.expiresAt
                ? `Until ${formatTime(override.expiresAt)}`
                : 'Until the session ends'}
              {override.sessionId && (
                <>
                  {' '}
                  ·{' '}
                  <Link to="/session/$id" params={{ id: override.sessionId }} className="underline">
                    View session
                  </Link>
                </>
              )}
            </p>
            <Button
              size="sm"
              variant="outline"
              disabled={update.isPending}
              onClick={() => save({ action: 'forget_override', id: override.id })}
            >
              End preference
            </Button>
          </div>
        ))}
      </section>
      <section className="space-y-3 border-t pt-4" aria-label="Study notes">
        <h3 className="font-heading text-base">Study notes</h3>
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setSearch(text.trim());
          }}
        >
          <Input
            type="search"
            aria-label="Search study notes"
            placeholder="Search study notes"
            maxLength={200}
            className="min-w-32 flex-1"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <Button variant="outline" type="submit">
            Search
          </Button>
          {search && (
            <Button
              variant="ghost"
              type="button"
              onClick={() => {
                setText('');
                setSearch('');
              }}
            >
              Clear search
            </Button>
          )}
        </form>
        {notes.length ? (
          <ul>
            {notes.map((note) => (
              <MemoryNote
                key={note.id}
                note={note}
                timeZone={data.timeZone}
                busy={update.isPending}
                error={noteErrorId === note.id ? update.error?.message : undefined}
                dismissError={update.reset}
                save={save}
                forget={() =>
                  setRemoval({
                    change: { action: 'forget_memory', id: note.id },
                    title: 'Forget this note?',
                    description: note.summary,
                  })
                }
              />
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">
            {search ? 'No matching study notes.' : 'No saved study notes yet.'}
          </p>
        )}
        {query.hasNextPage && (
          <Button
            size="sm"
            variant="outline"
            loading={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            Show more notes
          </Button>
        )}
      </section>
      <Button
        variant="destructive"
        disabled={update.isPending}
        size="sm"
        onClick={() =>
          setRemoval({
            change: { action: 'clear_memory' },
            title: 'Clear learner memory?',
            description:
              'This deletes your saved study notes, teaching preferences and review pauses.',
          })
        }
      >
        Clear learner memory
      </Button>
      <Dialog
        open={!!removal}
        onOpenChange={(next) => {
          if (!next && !update.isPending) setRemoval(null);
        }}
      >
        <DialogContent aria-describedby="forget-memory-description">
          <DialogTitle className="pr-6">{removal?.title}</DialogTitle>
          <p id="forget-memory-description" className="my-3 whitespace-pre-wrap break-words">
            {removal?.description}
          </p>
          {updateError}
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" disabled={update.isPending} onClick={() => setRemoval(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={update.isPending}
              onClick={() => {
                if (removal) save(removal.change, () => setRemoval(null));
              }}
            >
              {removal?.change.action === 'clear_memory' ? 'Clear memory' : 'Forget note'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
