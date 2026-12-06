import { Link } from '@tanstack/react-router';
import { ChevronDown } from 'lucide-react';
import { Collapsible } from 'radix-ui';
import { useState } from 'react';
import { Button } from '../../components/ui/button.js';
import { Card, CardContent } from '../../components/ui/card.js';
import { Dialog, DialogContent, DialogTitle } from '../../components/ui/dialog.js';
import { preferenceSummary, TeachingPreferences } from './memory-preferences.js';
import { type SaveMemoryChange, useLearnerMemory, useSaveMemoryChange } from './memory-queries.js';

export function LearnerMemorySettings() {
  return (
    <Collapsible.Root asChild>
      <Card size="sm" className="gap-0">
        <h2>
          <Collapsible.Trigger
            aria-labelledby="learner-memory-title"
            className="group/memory flex w-full items-center justify-between gap-3 px-(--card-spacing) py-(--card-spacing) text-left hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            <span className="min-w-0">
              <span id="learner-memory-title" className="block font-heading text-base font-medium">
                Learner memory
              </span>
              <span className="mt-1 block text-sm text-muted-foreground">
                Teaching preferences and temporary instructions
              </span>
            </span>
            <ChevronDown
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]/memory:rotate-180"
            />
          </Collapsible.Trigger>
        </h2>
        <Collapsible.Content>
          <CardContent className="border-t">
            <MemoryControls />
          </CardContent>
        </Collapsible.Content>
      </Card>
    </Collapsible.Root>
  );
}

function MemoryControls() {
  const [confirmClear, setConfirmClear] = useState(false);
  const query = useLearnerMemory();
  const update = useSaveMemoryChange();
  const save: SaveMemoryChange = (change, onSaved) => update.mutate(change, { onSuccess: onSaved });
  const data = query.data;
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
  if (!data)
    return (
      loadError || (
        <p role="status" className="text-muted-foreground">
          Loading learner memory…
        </p>
      )
    );
  const formatTime = (value: string) =>
    new Intl.DateTimeFormat(undefined, {
      timeZone: data.timeZone,
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    }).format(new Date(value));
  const updateError = update.isError && (
    <p role="alert" className="text-destructive">
      {update.error.message}
    </p>
  );
  return (
    <div className="space-y-6">
      {loadError}
      {!confirmClear && updateError}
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
      <Button
        variant="destructive"
        disabled={update.isPending}
        size="sm"
        onClick={() => setConfirmClear(true)}
      >
        Clear learner memory
      </Button>
      <Dialog
        open={confirmClear}
        onOpenChange={(next) => {
          if (!next && !update.isPending) setConfirmClear(false);
        }}
      >
        <DialogContent aria-describedby="forget-memory-description">
          <DialogTitle className="pr-6">Clear learner memory?</DialogTitle>
          <p id="forget-memory-description" className="my-3 whitespace-pre-wrap break-words">
            This deletes saved study notes, teaching preferences, and review pauses.
          </p>
          {updateError}
          <div className="flex justify-end gap-2 mt-4">
            <Button
              variant="outline"
              disabled={update.isPending}
              onClick={() => setConfirmClear(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={update.isPending}
              onClick={() => save({ action: 'clear_memory' }, () => setConfirmClear(false))}
            >
              Clear memory
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
