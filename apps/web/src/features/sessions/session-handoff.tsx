import { type StudyMemory, studyMemoryTopicLabel } from '@open-academy/engine/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { refreshQueries } from '../../api/refresh-queries.js';
import {
  memoryQueryKey,
  readLearnerMemory,
  writeLearnerMemory,
} from '../../api/tutoring-memory.js';
import { Button } from '../../components/ui/button.js';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '../../components/ui/dialog.js';
import { Label } from '../../components/ui/label.js';
import { Textarea } from '../../components/ui/textarea.js';

interface SessionHandoffProps {
  sessionId: string;
  courseId?: string;
  conceptId?: string;
  topic: string;
}

export function SessionHandoff(props: SessionHandoffProps) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        setSaved(false);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          {saved ? 'Study note saved' : 'Save for later'}
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby="session-handoff-description">
        <DialogTitle className="pr-6">Save for later</DialogTitle>
        <p id="session-handoff-description" className="mb-4 mt-2 text-sm text-muted-foreground">
          Leave a note for the next time you open this session in the app or with your connected AI.
        </p>
        {open && (
          <LoadHandoff
            {...props}
            close={() => {
              setSaved(true);
              setOpen(false);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function LoadHandoff(props: SessionHandoffProps & { close: () => void }) {
  const query = useQuery({
    queryKey: [...memoryQueryKey, 'handoff', props.sessionId],
    queryFn: ({ signal }) =>
      readLearnerMemory({ sourceSessionId: props.sessionId, kind: 'handoff' }, signal),
    staleTime: 0,
  });
  const note = query.data?.memories.find(
    (note) => note.sessionId === props.sessionId && note.kind === 'handoff',
  );
  if (query.isError && !query.data)
    return (
      <div>
        <p role="alert">{query.error.message}</p>
        <Button variant="outline" onClick={() => void query.refetch()}>
          Try again
        </Button>
      </div>
    );
  if (!query.data || !query.isFetchedAfterMount) return <p role="status">Loading study note…</p>;
  return <HandoffForm {...props} previous={note} />;
}

function HandoffForm({
  sessionId,
  courseId,
  conceptId,
  topic,
  previous,
  close,
}: SessionHandoffProps & { previous?: StudyMemory; close: () => void }) {
  const [original] = useState(previous);
  const [creationId] = useState(() => crypto.randomUUID());
  const [summary, setSummary] = useState(previous?.summary ?? '');
  const [nextStep, setNextStep] = useState(previous?.kind === 'handoff' ? previous.nextStep : '');
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: () =>
      writeLearnerMemory({
        action: 'save_memory',
        id: original?.id,
        creationId: original ? undefined : creationId,
        expectedUpdatedAt: original?.updatedAt,
        memory: {
          kind: 'handoff',
          sessionId,
          courseId,
          conceptId,
          topic: studyMemoryTopicLabel(topic),
          summary,
          nextStep,
        },
      }),
    onError: () => void refreshQueries(client, { queryKey: memoryQueryKey }),
    onSuccess: () => {
      close();
      void refreshQueries(client, { queryKey: memoryQueryKey });
    },
  });
  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor="handoff-summary">Where you left off</Label>
        <Textarea
          id="handoff-summary"
          value={summary}
          maxLength={1200}
          required
          onChange={(event) => setSummary(event.target.value)}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="handoff-next">What to pick up next</Label>
        <Textarea
          id="handoff-next"
          value={nextStep}
          maxLength={1200}
          required
          onChange={(event) => setNextStep(event.target.value)}
        />
      </div>
      {save.isError && (
        <p role="alert" className="text-destructive">
          {save.error.message}
        </p>
      )}
      <Button
        type="submit"
        loading={save.isPending}
        disabled={!summary.trim() || !nextStep.trim()}
        className="justify-self-end"
      >
        Save study note
      </Button>
    </form>
  );
}
