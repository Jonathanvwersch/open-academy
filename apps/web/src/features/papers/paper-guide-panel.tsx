import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown } from 'lucide-react';
import { Collapsible } from 'radix-ui';
import type { RefObject } from 'react';
import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../../api/authenticated-fetch.js';
import { refreshQueries } from '../../api/refresh-queries.js';
import { Markdown } from '../../components/markdown.js';
import { Button } from '../../components/ui/button.js';
import { Textarea } from '../../components/ui/textarea.js';
import { invalidateLearningProgressQueries } from '../course/queries.js';
import { FeedbackPanel } from '../exercises/feedback-panel.js';
import { sessionQueryKeyRoot } from '../sessions/queries.js';
import { paperQueryOptions, papersQueryOptions } from './queries.js';

const paperGuideStorageKey = 'papers:guide-open';
const paperReadingGuide = `1. **First pass, about 10 minutes.** Read the title, abstract, introduction, section headings, figures and conclusion. Work out what the paper claims and whether it matters to you.
2. **Second pass.** Read the method and the experiments. For each result, ask what it is compared against, on which data, with which metric, and whether the gap is bigger than run-to-run noise.
3. **Third pass, only if you need it.** Work through the maths and details until you could reimplement the idea.

Skip what you don't understand yet; later topics often explain it. Then answer the four questions below: claim, method, evidence and limitations.`;

function readPaperGuideOpen(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(paperGuideStorageKey) !== 'false';
  } catch {
    return true;
  }
}

function writePaperGuideOpen(open: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(paperGuideStorageKey, String(open));
  } catch {
    return;
  }
}

type PaperSummaryJudgement = {
  feedback_md?: string;
  criteria?: Array<{
    id: string;
    judgement: 'met' | 'partial' | 'missing';
    evidence: string | null;
  }>;
};

type PaperSummaryRubric = {
  id: string;
  criterion: string;
  weight: number;
  required: boolean;
};

function paperFeedbackResult(
  judgement: PaperSummaryJudgement,
  rubric: PaperSummaryRubric[],
): Record<string, unknown> {
  const decisions = new Map(judgement.criteria?.map((criterion) => [criterion.id, criterion]));
  const requiredMissing = rubric.some(
    (criterion) =>
      criterion.required && (decisions.get(criterion.id)?.judgement ?? 'missing') === 'missing',
  );
  const totalWeight = rubric.reduce((total, criterion) => total + criterion.weight, 0);
  const earnedWeight = rubric.reduce((total, criterion) => {
    const decision = decisions.get(criterion.id)?.judgement;
    return total + criterion.weight * (decision === 'met' ? 1 : decision === 'partial' ? 0.5 : 0);
  }, 0);
  return {
    status: 'graded',
    correct: requiredMissing || totalWeight === 0 ? 0 : earnedWeight / totalWeight,
    graded_by: 'llm',
    feedback: judgement.feedback_md ?? '',
    rubric: rubric.map((criterion) => ({
      id: criterion.id,
      criterion: criterion.criterion,
      judgement: decisions.get(criterion.id)?.judgement ?? 'missing',
    })),
  };
}

interface PaperGuidePanelProps {
  open: boolean;
  onFocusCapture: () => void;
  paperId: string;
  activity?: string;
  paper: {
    questions: Array<{ id: string; kind: string; prompt: string }>;
    why_this_week: string;
    how_to_read: string;
    summary: {
      prompt: string;
      rubric?: PaperSummaryRubric[];
    };
  };
  progress: {
    notes: Record<string, string>;
    summary: string | null;
    summaryJudgement: unknown;
  } | null;
  progressCreated: RefObject<boolean>;
}

export function PaperGuidePanel({
  open,
  onFocusCapture,
  paperId,
  activity,
  paper,
  progress,
  progressCreated,
}: PaperGuidePanelProps) {
  const queryClient = useQueryClient();
  const [readingGuideOpen, setReadingGuideOpen] = useState(readPaperGuideOpen);
  const [notes, setNotes] = useState<Record<string, string>>(progress?.notes ?? {});
  const [noteStatuses, setNoteStatuses] = useState<Record<string, 'saving' | 'saved' | 'error'>>(
    {},
  );
  const noteWrites = useRef(new Map<string, Promise<void>>());
  const savedNotes = useRef({ ...progress?.notes });
  const editingSummary = useRef(false);
  const [summary, setSummary] = useState(progress?.summary ?? '');
  const [judgement, setJudgement] = useState(
    progress?.summaryJudgement as PaperSummaryJudgement | null,
  );
  const [rubric, setRubric] = useState(paper.summary.rubric ?? []);
  const [summaryError, setSummaryError] = useState('');
  const [gradingReason, setGradingReason] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(Boolean(progress?.summary));
  const [submitting, setSubmitting] = useState(false);
  const notesRef = useRef(notes);

  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);

  useEffect(() => {
    const persisted = progress?.notes ?? {};
    const next = { ...notesRef.current };
    let changed = false;
    for (const question of paper.questions) {
      const id = question.id;
      const saved = savedNotes.current[id];
      if (
        noteWrites.current.has(id) ||
        (next[id] ?? '') !== (saved ?? '') ||
        persisted[id] === saved
      ) {
        continue;
      }
      changed = true;
      if (persisted[id] === undefined) {
        delete next[id];
        delete savedNotes.current[id];
      } else {
        next[id] = persisted[id];
        savedNotes.current[id] = persisted[id];
      }
    }
    if (changed) {
      notesRef.current = next;
      setNotes(next);
    }
  }, [paper.questions, progress?.notes]);

  useEffect(() => {
    if (editingSummary.current || submitting) return;
    setSummary(progress?.summary ?? '');
    setJudgement((progress?.summaryJudgement as PaperSummaryJudgement | null) ?? null);
    setSubmitted(Boolean(progress?.summary));
  }, [progress?.summary, progress?.summaryJudgement, submitting]);

  useEffect(() => {
    const timers = paper.questions.map((question) => {
      const text = notes[question.id];
      if (
        text === undefined ||
        (text === (savedNotes.current[question.id] ?? '') && !noteWrites.current.has(question.id))
      )
        return undefined;
      return window.setTimeout(() => {
        const previousWrite = noteWrites.current.get(question.id) ?? Promise.resolve();
        const write = previousWrite
          .then(async () => {
            if (notesRef.current[question.id] !== text) return;
            if (text === (savedNotes.current[question.id] ?? '')) {
              setNoteStatuses((current) => ({ ...current, [question.id]: 'saved' }));
              return;
            }
            setNoteStatuses((current) => ({ ...current, [question.id]: 'saving' }));
            const response = await apiFetch(`/api/papers/${encodeURIComponent(paperId)}/progress`, {
              method: 'PUT',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ notes: { [question.id]: text } }),
            });
            if (response.ok) savedNotes.current[question.id] = text;
            setNoteStatuses((current) => {
              if (notesRef.current[question.id] !== text) return current;
              if (!response.ok) {
                return { ...current, [question.id]: 'error' };
              }
              return { ...current, [question.id]: 'saved' };
            });
            if (response.ok) {
              // Reconcile the latest draft even when it matches the originally loaded note.
              setNotes((current) => ({ ...current }));
              if (!progressCreated.current) {
                progressCreated.current = true;
                void refreshQueries(queryClient, { queryKey: papersQueryOptions().queryKey });
              }
              void refreshQueries(queryClient, { queryKey: paperQueryOptions(paperId).queryKey });
            }
          })
          .catch(() => {
            setNoteStatuses((current) => {
              if (notesRef.current[question.id] !== text) return current;
              return { ...current, [question.id]: 'error' };
            });
          })
          .finally(() => {
            if (noteWrites.current.get(question.id) === write)
              noteWrites.current.delete(question.id);
          });
        noteWrites.current.set(question.id, write);
      }, 700);
    });
    return () => {
      for (const timer of timers) {
        if (timer) window.clearTimeout(timer);
      }
    };
  }, [paper.questions, notes, paperId, progressCreated, queryClient]);

  const submitSummary = async () => {
    if (submitting) return;
    setSummaryError('');
    setSubmitted(false);
    setSubmitting(true);
    try {
      const response = await apiFetch(`/api/papers/${encodeURIComponent(paperId)}/summary`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ summary, ...(activity ? { activityId: activity } : {}) }),
      });
      const result = (await response.json()) as {
        judgement: PaperSummaryJudgement | null;
        rubric?: PaperSummaryRubric[];
        reason?: string;
        error?: string;
      };
      if (!response.ok) {
        setSummaryError(result.error ?? 'Summary could not be saved.');
        return;
      }
      setJudgement(result.judgement);
      setRubric(result.rubric ?? []);
      setGradingReason(result.reason ?? null);
      setSubmitted(true);
      const { queryKey } = paperQueryOptions(paperId);
      await Promise.all([
        refreshQueries(queryClient, { queryKey }),
        refreshQueries(queryClient, { queryKey: papersQueryOptions().queryKey }),
        invalidateLearningProgressQueries(queryClient),
        refreshQueries(queryClient, { queryKey: sessionQueryKeyRoot }),
      ]);
      if (queryClient.getQueryData(queryKey)?.progress?.summary === summary) {
        editingSummary.current = false;
      }
    } catch {
      setSummaryError('Summary could not be saved. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <aside
      id="paper-guide"
      onFocusCapture={onFocusCapture}
      className="min-h-0 w-full shrink-0 space-y-6 overflow-y-auto pt-4 pb-6 @min-[768px]/paper:w-[380px] @min-[768px]/paper:border-l @min-[768px]/paper:pl-4"
    >
      <Collapsible.Root
        open={readingGuideOpen}
        onOpenChange={(nextOpen) => {
          setReadingGuideOpen(nextOpen);
          writePaperGuideOpen(nextOpen);
        }}
      >
        <section className="rounded-lg border px-4 py-3">
          <h2 className="text-sm font-semibold">
            <Collapsible.Trigger className="flex w-full items-center justify-between gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
              <span>How to read any paper</span>
              <ChevronDown
                aria-hidden="true"
                className={`size-4 shrink-0 text-muted-foreground transition-transform ${readingGuideOpen ? 'rotate-180' : ''}`}
              />
            </Collapsible.Trigger>
          </h2>
          <Collapsible.Content className="pt-3">
            <Markdown className="text-sm leading-6">{paperReadingGuide}</Markdown>
          </Collapsible.Content>
        </section>
      </Collapsible.Root>
      <section>
        <h2 className="text-sm font-semibold">Why this paper</h2>
        <Markdown className="text-sm leading-6">{paper.why_this_week}</Markdown>
      </section>
      <section>
        <h2 className="text-sm font-semibold">How to read it</h2>
        <Markdown className="text-sm leading-6">{paper.how_to_read}</Markdown>
      </section>
      {paper.questions.map((question) => (
        <section key={question.id} className="space-y-2">
          <p className="text-sm font-medium text-muted-foreground">
            {question.kind[0]?.toUpperCase()}
            {question.kind.slice(1)}
          </p>
          <h3 className="text-sm font-medium leading-6">
            <Markdown inline>{question.prompt}</Markdown>
          </h3>
          <Textarea
            aria-label={`${question.kind} note`}
            value={notes[question.id] ?? ''}
            maxLength={4000}
            onChange={(event) => {
              const value = event.target.value;
              notesRef.current = { ...notesRef.current, [question.id]: value };
              setNotes((current) => ({ ...current, [question.id]: value }));
              setNoteStatuses((current) => {
                const next = { ...current };
                const saved = savedNotes.current[question.id];
                if (value === (saved ?? '') && !noteWrites.current.has(question.id)) {
                  if (saved === undefined) delete next[question.id];
                  else next[question.id] = 'saved';
                  return next;
                }
                return { ...current, [question.id]: 'saving' };
              });
            }}
          />
          {noteStatuses[question.id] ? (
            <span
              role={noteStatuses[question.id] === 'error' ? 'alert' : 'status'}
              className="text-xs text-muted-foreground"
            >
              {noteStatuses[question.id] === 'saving'
                ? 'Saving…'
                : noteStatuses[question.id] === 'error'
                  ? 'Note was not saved.'
                  : 'Saved'}
            </span>
          ) : null}
          {noteStatuses[question.id] === 'error' ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setNotes((current) => ({ ...current }))}
            >
              Retry saving note
            </Button>
          ) : null}
        </section>
      ))}
      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Summary</h2>
        <Markdown className="text-sm leading-6">{paper.summary.prompt}</Markdown>
        <Textarea
          aria-label="Paper summary"
          value={summary}
          maxLength={4000}
          disabled={submitting}
          onChange={(event) => {
            editingSummary.current = true;
            setSummary(event.target.value);
            setSubmitted(false);
            setSummaryError('');
            setGradingReason(null);
            setJudgement(null);
          }}
        />
        <Button
          disabled={!summary.trim()}
          loading={submitting}
          onClick={() => void submitSummary()}
        >
          Submit summary
        </Button>
        {summaryError ? (
          <p role="alert" className="text-sm text-destructive">
            {summaryError}
          </p>
        ) : null}
        {judgement ? <FeedbackPanel result={paperFeedbackResult(judgement, rubric)} /> : null}
        {gradingReason ? <p className="text-sm text-muted-foreground">{gradingReason}</p> : null}
        {submitted ? <p role="status">Summary saved.</p> : null}
      </section>
    </aside>
  );
}
