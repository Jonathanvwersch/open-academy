import type {
  TutoringMemoryPayload,
  TutoringMemoryUpdate,
  TutoringPreferences,
} from '@open-academy/engine/api';
import { useState } from 'react';
import { Button } from '../../components/ui/button.js';
import { Input } from '../../components/ui/input.js';
import { Label } from '../../components/ui/label.js';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select.js';
import { Textarea } from '../../components/ui/textarea.js';
import type { SaveMemoryChange } from './memory-queries.js';

const exampleLabels = { example_first: 'Example first', quiz_first: 'Question first' };
const hintLabels = { one_nudge: 'One nudge at a time', worked_steps: 'Worked steps' };
const reasoningLabels = { yes: 'Check before submitting', no: 'Skip the reasoning check' };

export function MemorySelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Record<T, string>;
  onChange: (value: T) => void;
}) {
  return (
    <div className="grid gap-2">
      <span className="text-sm font-medium">{label}</span>
      <Select
        value={value}
        onValueChange={(choice) => {
          if (Object.hasOwn(options, choice)) onChange(choice as T);
        }}
      >
        <SelectTrigger aria-label={label} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries<string>(options).map(([key, title]) => (
            <SelectItem key={key} value={key}>
              {title}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function preferenceSummary(preferences: TutoringPreferences) {
  const { exampleOrder, hintStyle, checkReasoningBeforeSubmit, reviewQuietHours, teachingNotes } =
    preferences;
  return [
    exampleOrder && exampleLabels[exampleOrder],
    hintStyle && hintLabels[hintStyle],
    checkReasoningBeforeSubmit !== undefined &&
      reasoningLabels[checkReasoningBeforeSubmit ? 'yes' : 'no'],
    reviewQuietHours &&
      `Daily review quiet hours ${reviewQuietHours.start}–${reviewQuietHours.end}`,
    teachingNotes,
  ]
    .filter(Boolean)
    .join(' · ');
}

type Patch = Extract<TutoringMemoryUpdate, { action: 'set_preferences' }>['preferences'];

export function TeachingPreferences({
  data,
  busy,
  save,
}: {
  data: TutoringMemoryPayload;
  busy: boolean;
  save: SaveMemoryChange;
}) {
  const [editing, setEditing] = useState(false);
  const [patch, setPatch] = useState<Patch>({});
  const [quietEdited, setQuietEdited] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [start, setStart] = useState('21:00');
  const [end, setEnd] = useState('07:00');
  const prefs = { ...data.preferences, ...patch };
  function edit() {
    setPatch({});
    setQuietEdited(false);
    setQuiet(!!data.preferences.reviewQuietHours);
    setStart(data.preferences.reviewQuietHours?.start ?? '21:00');
    setEnd(data.preferences.reviewQuietHours?.end ?? '07:00');
    setEditing(true);
  }
  const quietChanged =
    quietEdited &&
    (quiet !== !!data.preferences.reviewQuietHours ||
      (quiet &&
        (start !== data.preferences.reviewQuietHours?.start ||
          end !== data.preferences.reviewQuietHours?.end)));
  return (
    <section className="space-y-3" aria-label="Teaching preferences">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-heading text-base">Teaching preferences</h3>
        {!editing && (
          <Button size="sm" variant="outline" onClick={edit}>
            Edit preferences
          </Button>
        )}
      </div>
      {editing ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (quiet && (!start || !end || start === end)) return;
            save(
              {
                action: 'set_preferences',
                preferences: {
                  ...patch,
                  ...('teachingNotes' in patch && {
                    teachingNotes: patch.teachingNotes?.trim() || null,
                  }),
                  ...(quietChanged && { reviewQuietHours: quiet ? { start, end } : null }),
                },
              },
              () => setEditing(false),
            );
          }}
        >
          <fieldset disabled={busy} className="grid min-w-0 gap-4">
            <MemorySelect
              label="Start a lesson with"
              options={{ default: 'No preference', ...exampleLabels }}
              value={prefs.exampleOrder ?? 'default'}
              onChange={(v) => setPatch({ ...patch, exampleOrder: v === 'default' ? null : v })}
            />
            <MemorySelect
              label="Hints"
              options={{ default: 'No preference', ...hintLabels }}
              value={prefs.hintStyle ?? 'default'}
              onChange={(v) => setPatch({ ...patch, hintStyle: v === 'default' ? null : v })}
            />
            <MemorySelect
              label="Answer submission"
              options={{ default: 'No preference', ...reasoningLabels }}
              value={
                prefs.checkReasoningBeforeSubmit == null
                  ? 'default'
                  : prefs.checkReasoningBeforeSubmit
                    ? 'yes'
                    : 'no'
              }
              onChange={(v) =>
                setPatch({
                  ...patch,
                  checkReasoningBeforeSubmit: v === 'default' ? null : v === 'yes',
                })
              }
            />
            <div className="grid gap-2">
              <Label htmlFor="memory-teaching-notes">Other teaching preferences</Label>
              <Textarea
                id="memory-teaching-notes"
                maxLength={500}
                value={prefs.teachingNotes ?? ''}
                onChange={(event) =>
                  setPatch({ ...patch, teachingNotes: event.target.value || null })
                }
              />
            </div>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={quiet}
                onChange={(event) => {
                  setQuietEdited(true);
                  setQuiet(event.target.checked);
                }}
              />
              Set daily quiet hours for reviews
            </label>
            {quiet && (
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-2">
                  <Label htmlFor="quiet-start">Start</Label>
                  <Input
                    id="quiet-start"
                    type="time"
                    required
                    value={start}
                    onChange={(event) => {
                      setQuietEdited(true);
                      setStart(event.target.value);
                    }}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="quiet-end">End</Label>
                  <Input
                    id="quiet-end"
                    type="time"
                    required
                    value={end}
                    onChange={(event) => {
                      setQuietEdited(true);
                      setEnd(event.target.value);
                    }}
                  />
                </div>
                <p className="col-span-2 text-xs text-muted-foreground">
                  {start === end ? 'Choose different start and end times.' : data.timeZone}
                </p>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                disabled={(!Object.keys(patch).length && !quietChanged) || (quiet && start === end)}
              >
                Save preferences
              </Button>
              <Button type="button" variant="outline" onClick={() => setEditing(false)}>
                Cancel
              </Button>
            </div>
          </fieldset>
        </form>
      ) : (
        <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
          {preferenceSummary(data.preferences) || 'No standing preferences saved.'}
        </p>
      )}
    </section>
  );
}
