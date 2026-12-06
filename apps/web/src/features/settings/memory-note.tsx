import {
  type StudyMemory,
  type StudyMemoryNote,
  studyMemoryTopicLimit,
  type TutoringApproach,
} from '@open-academy/engine/api';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Button } from '../../components/ui/button.js';
import { Input } from '../../components/ui/input.js';
import { Label } from '../../components/ui/label.js';
import { Textarea } from '../../components/ui/textarea.js';
import { MemorySelect } from './memory-preferences.js';
import type { SaveMemoryChange } from './memory-queries.js';

const kinds = {
  approach: 'Teaching approach',
  handoff: 'Session handoff',
  misconception: 'Concept to revisit',
};
const approaches: Record<TutoringApproach, string> = {
  worked_example: 'Worked example',
  guiding_questions: 'Guiding questions',
  visual_explanation: 'Visual explanation',
  analogy: 'Analogy',
  direct_explanation: 'Direct explanation',
};

function NoteEditor({
  note,
  busy,
  save,
  close,
}: {
  note: StudyMemory;
  busy: boolean;
  save: SaveMemoryChange;
  close: () => void;
}) {
  const [expectedUpdatedAt] = useState(note.updatedAt);
  const [topic, setTopic] = useState(note.topic);
  const [summary, setSummary] = useState(note.summary);
  const [approach, setApproach] = useState<TutoringApproach>(
    note.kind === 'approach' ? note.approach : 'worked_example',
  );
  const [nextStep, setNextStep] = useState(note.kind === 'handoff' ? note.nextStep : '');
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const content = {
          topic: topic.trim(),
          summary: summary.trim(),
          courseId: note.courseId,
          conceptId: note.conceptId,
          sessionId: note.sessionId,
        };
        const memory: StudyMemoryNote =
          note.kind === 'approach'
            ? { ...content, kind: 'approach', approach }
            : note.kind === 'handoff'
              ? { ...content, kind: 'handoff', nextStep: nextStep.trim() }
              : { ...content, kind: 'misconception' };
        save({ action: 'save_memory', id: note.id, expectedUpdatedAt, memory }, close);
      }}
    >
      <fieldset disabled={busy} className="grid gap-3">
        <div className="grid gap-2">
          <Label htmlFor={`topic-${note.id}`}>Topic</Label>
          <Input
            id={`topic-${note.id}`}
            required
            maxLength={studyMemoryTopicLimit}
            value={topic}
            onChange={(event) => setTopic(event.target.value)}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`note-${note.id}`}>Note</Label>
          <Textarea
            id={`note-${note.id}`}
            required
            maxLength={1200}
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
          />
        </div>
        {note.kind === 'approach' && (
          <MemorySelect
            label="Teaching approach"
            options={approaches}
            value={approach}
            onChange={setApproach}
          />
        )}
        {note.kind === 'handoff' && (
          <div className="grid gap-2">
            <Label htmlFor={`next-${note.id}`}>Next step</Label>
            <Textarea
              id={`next-${note.id}`}
              required
              maxLength={1200}
              value={nextStep}
              onChange={(event) => setNextStep(event.target.value)}
            />
          </div>
        )}
        <div className="flex gap-2">
          <Button
            size="sm"
            type="submit"
            disabled={
              !topic.trim() || !summary.trim() || (note.kind === 'handoff' && !nextStep.trim())
            }
          >
            Save note
          </Button>
          <Button size="sm" type="button" variant="outline" onClick={close}>
            Cancel
          </Button>
        </div>
      </fieldset>
    </form>
  );
}

export function MemoryNote({
  note,
  busy,
  save,
  forget,
  error,
  dismissError,
  timeZone,
}: {
  note: StudyMemory;
  busy: boolean;
  save: SaveMemoryChange;
  forget: () => void;
  error?: string;
  dismissError: () => void;
  timeZone: string;
}) {
  const [editing, setEditing] = useState(false);
  const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone }).format(
    new Date(note.updatedAt),
  );
  return (
    <li className="min-w-0 space-y-2 border-t py-4">
      <p className="text-xs text-muted-foreground">
        {kinds[note.kind]} ·{' '}
        {{ web: 'Web app', mcp: 'Connected AI', engine: 'Study engine' }[note.createdVia]} ·{' '}
        <time dateTime={note.updatedAt}>{date}</time>
      </p>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {editing ? (
        <NoteEditor
          note={note}
          busy={busy}
          save={save}
          close={() => {
            setEditing(false);
            dismissError();
          }}
        />
      ) : (
        <>
          <h4 className="break-words font-medium">{note.topic}</h4>
          {note.courseId && (
            <Link
              className="break-all text-xs underline"
              to="/courses/$courseId"
              params={{ courseId: note.courseId }}
            >
              View course
            </Link>
          )}
          <p className="whitespace-pre-wrap break-words">{note.summary}</p>
          {note.kind === 'handoff' && (
            <p className="whitespace-pre-wrap break-words">
              <strong className="font-medium">Next step</strong> · {note.nextStep}
            </p>
          )}
          {note.kind === 'approach' && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">{approaches[note.approach]}</span>
              {(['helpful', 'unhelpful'] as const).map((feedback) => (
                <Button
                  key={feedback}
                  size="sm"
                  variant={note.feedback === feedback ? 'secondary' : 'outline'}
                  disabled={busy}
                  aria-pressed={note.feedback === feedback}
                  onClick={() =>
                    save({
                      action: 'rate_memory',
                      id: note.id,
                      expectedUpdatedAt: note.updatedAt,
                      feedback,
                    })
                  }
                >
                  {feedback === 'helpful' ? 'Helpful' : 'Unhelpful'}
                </Button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {note.kind === 'handoff' && note.sessionId && note.sessionResumable === false && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                Session ended
                {!note.courseId && (
                  <Link className="underline" to="/">
                    Back to Learn
                  </Link>
                )}
              </div>
            )}
            {note.kind === 'handoff' && note.sessionId && note.sessionResumable === true && (
              <Button asChild size="sm" variant="outline">
                <Link to="/session/$id" params={{ id: note.sessionId }}>
                  Open session
                </Link>
              </Button>
            )}
            <Button size="sm" variant="outline" disabled={busy} onClick={() => setEditing(true)}>
              Edit note
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={forget}>
              Forget
            </Button>
          </div>
        </>
      )}
    </li>
  );
}
