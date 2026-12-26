import type { AnswerOptions, ClientExercise } from '@open-academy/engine/api';
import { emptyAnswerMessage, onScreenOptions } from '@open-academy/engine/api';
import type { FormEvent, KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Markdown } from '../../components/markdown.js';
import { Badge } from '../../components/ui/badge.js';
import { Button } from '../../components/ui/button.js';
import { Checkbox } from '../../components/ui/checkbox.js';
import { Input } from '../../components/ui/input.js';
import { Label } from '../../components/ui/label.js';
import { Textarea } from '../../components/ui/textarea.js';
import { DebugExerciseInput, MultipleChoiceInput } from './exercise-option-inputs.js';
import { prefillExerciseAnswer } from './submitted-answer.js';

const EXERCISE_CONTAINER_SELECTOR = '[data-exercise-container]';
const isTextEntryField = (element: Element | null) =>
  element instanceof HTMLTextAreaElement ||
  (element instanceof HTMLInputElement &&
    ![
      'button',
      'checkbox',
      'color',
      'file',
      'hidden',
      'image',
      'radio',
      'range',
      'reset',
      'submit',
    ].includes(element.type)) ||
  (element instanceof HTMLElement && element.isContentEditable);

export function ExerciseForm({
  exercise,
  onSubmit,
  onDontRemember,
  timerResetKey,
  restartTimerOnInteraction = false,
  disabled = false,
  loading = false,
  submitLabel = 'Submit answer',
  explainStep = 'answer',
  readOnlyAnswer,
  submittedAnswer,
  answerOptions,
  locked = false,
  inputAreaMinHeight,
  primaryAction,
  actions,
  compactActions = false,
  autoFocus = true,
}: {
  exercise: ClientExercise;
  onDontRemember?: (durationMs: number) => void;
  onSubmit: (answer: unknown, durationMs: number) => void;
  timerResetKey?: number | string;
  restartTimerOnInteraction?: boolean;
  disabled?: boolean;
  loading?: boolean;
  submitLabel?: string;
  explainStep?: 'answer' | 'self-check';
  readOnlyAnswer?: string;
  submittedAnswer?: unknown;
  answerOptions?: AnswerOptions;
  locked?: boolean;
  inputAreaMinHeight?: number;
  primaryAction?: {
    label: string;
    onClick: () => void;
    loading?: boolean;
    disabled?: boolean;
  };
  actions?: ReactNode;
  compactActions?: boolean;
  autoFocus?: boolean;
}) {
  const [value, setValue] = useState('');
  const [line, setLine] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [criteria, setCriteria] = useState<string[]>([]);
  const [answerError, setAnswerError] = useState('');
  const answerInputRef = useRef<HTMLInputElement>(null);
  const answerTextareaRef = useRef<HTMLTextAreaElement>(null);
  const answerStartedAt = useRef(performance.now());
  const restartTimerAfterFeedback = useRef(false);
  const currentTimerResetKey = useRef(timerResetKey);
  const options = exercise.options;
  const orderedOptions = useMemo(
    () => onScreenOptions(options ?? [], exercise.id),
    [exercise.id, options],
  );
  const fixOptions = (
    exercise as ClientExercise & { fix_options?: Array<{ id: string; text: string }> }
  ).fix_options;
  const orderedFixOptions = useMemo(
    () => onScreenOptions(fixOptions ?? [], exercise.id),
    [exercise.id, fixOptions],
  );
  const inputsLocked = locked || disabled || loading;
  useEffect(() => {
    if (currentTimerResetKey.current !== timerResetKey) {
      answerStartedAt.current = performance.now();
      currentTimerResetKey.current = timerResetKey;
    }
    restartTimerAfterFeedback.current = restartTimerOnInteraction;
  }, [restartTimerOnInteraction, timerResetKey]);
  const startTimerAfterFeedback = () => {
    if (!restartTimerAfterFeedback.current) return;
    answerStartedAt.current = performance.now();
    restartTimerAfterFeedback.current = false;
  };
  useEffect(() => {
    const answerInput = answerInputRef.current ?? answerTextareaRef.current;
    if (!autoFocus || inputsLocked || !answerInput) return;

    const activeElement = document.activeElement;
    if (
      isTextEntryField(activeElement) &&
      activeElement !== answerInput &&
      !answerInput.closest(EXERCISE_CONTAINER_SELECTOR)?.contains(activeElement)
    ) {
      return;
    }

    answerInput.focus({ preventScroll: true });
  }, [autoFocus, inputsLocked]);
  useEffect(() => {
    if (!primaryAction) return;
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      const targetElement = target instanceof Element ? target : null;
      const lockedAnswerField =
        (targetElement instanceof HTMLInputElement ||
          targetElement instanceof HTMLTextAreaElement) &&
        (targetElement.readOnly || targetElement.disabled) &&
        Boolean(targetElement.closest(EXERCISE_CONTAINER_SELECTOR));
      if (
        event.key !== 'Enter' ||
        event.isComposing ||
        event.shiftKey ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        (targetElement instanceof HTMLTextAreaElement && !lockedAnswerField)
      ) {
        return;
      }
      const nonTextInput =
        targetElement instanceof HTMLInputElement &&
        ['checkbox', 'color', 'radio', 'range'].includes(targetElement.type);
      const inExerciseCard = Boolean(targetElement?.closest(EXERCISE_CONTAINER_SELECTOR));
      const isPageTarget = target === document || target === document.body;
      if (!isPageTarget && !inExerciseCard && !nonTextInput) return;
      const interactiveTarget = targetElement?.closest(
        'button, a, area, select, textarea, input, label, summary, [contenteditable]:not([contenteditable="false"]), [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="switch"], [role="tab"], [role="menuitem"], [role="option"], [role="combobox"], [role="slider"], [role="spinbutton"], [role="listbox"], [role="menu"], [role="treeitem"], [role="gridcell"], [tabindex]:not([tabindex="-1"])',
      );
      const isExerciseCard = targetElement?.matches(EXERCISE_CONTAINER_SELECTOR) === true;
      const isRadioGroup = targetElement?.matches('[role="radiogroup"]') === true;
      const disabledRadio = targetElement?.closest(
        '[role="radio"]:disabled, [role="radio"][aria-disabled="true"], input[type="radio"]:disabled',
      );
      if (
        interactiveTarget &&
        !isPageTarget &&
        !(nonTextInput && interactiveTarget === targetElement) &&
        !(isExerciseCard && interactiveTarget === targetElement) &&
        !(isRadioGroup && inExerciseCard && interactiveTarget === targetElement) &&
        !(disabledRadio && inExerciseCard && interactiveTarget === disabledRadio) &&
        !lockedAnswerField
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (!primaryAction.loading && !primaryAction.disabled) primaryAction.onClick();
    };
    window.addEventListener('keydown', handleGlobalKeyDown, true);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown, true);
  }, [primaryAction]);
  useEffect(() => {
    if (answerOptions) {
      if (exercise.type === 'mc') {
        setSelected(answerOptions.selected);
      } else if (exercise.type === 'debug') {
        const selectedLine = answerOptions.selected.find((option) => option.startsWith('line:'));
        const selectedFix = answerOptions.selected.find((option) => option.startsWith('fix:'));
        if (selectedLine) setLine(selectedLine.slice('line:'.length));
        if (selectedFix) setValue(selectedFix.slice('fix:'.length));
      }
    } else if (submittedAnswer !== undefined) {
      const prefilled = prefillExerciseAnswer(exercise.type, submittedAnswer);
      if (prefilled.selected) setSelected(prefilled.selected);
      if (prefilled.line !== undefined) setLine(prefilled.line);
      if (prefilled.value !== undefined) setValue(prefilled.value);
    }
  }, [answerOptions, exercise.type, submittedAnswer]);
  const elapsed = () => Math.max(0, Math.round(performance.now() - answerStartedAt.current));
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inputsLocked) return;
    let answer: unknown;
    if (exercise.type === 'debug') {
      answer = { line: Number(line), fixId: value };
    } else if (exercise.type === 'mc') {
      answer = selected.length === 1 ? selected[0] : selected;
    } else if (exercise.type === 'explain') {
      answer = {
        text: explainStep === 'self-check' ? (readOnlyAnswer ?? value) : value,
        ...(explainStep === 'self-check' ? { metCriteria: criteria } : {}),
      };
    } else if (exercise.type === 'numeric') {
      answer = value.trim();
    } else if (exercise.type === 'code_read') {
      answer =
        value.trim() === '' || !Number.isFinite(Number(value)) ? value.trim() : Number(value);
    } else {
      answer = value;
    }
    const emptyMessage = emptyAnswerMessage(exercise.type, answer);
    if (emptyMessage) {
      setAnswerError(emptyMessage);
      return;
    }
    setAnswerError('');
    startTimerAfterFeedback();
    onSubmit(answer, elapsed());
  };
  const handleKeyDown = (event: ReactKeyboardEvent<HTMLFormElement>) => {
    if (event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)
    ) {
      if (primaryAction) return;
      event.preventDefault();
      if (inputsLocked) {
        return;
      } else {
        event.currentTarget.requestSubmit();
      }
      return;
    }
    if (exercise.type === 'mc' && !inputsLocked && /^[1-9]$/.test(event.key)) {
      const option = orderedOptions[Number(event.key) - 1];
      if (option) {
        event.preventDefault();
        if (exercise.multi) {
          setSelected((current) =>
            current.includes(option.id)
              ? current.filter((id) => id !== option.id)
              : [...current, option.id],
          );
        } else {
          setSelected([option.id]);
        }
      }
    }
  };
  return (
    <form
      onSubmit={submit}
      onKeyDown={handleKeyDown}
      onKeyDownCapture={startTimerAfterFeedback}
      onFocusCapture={startTimerAfterFeedback}
      onPointerDownCapture={startTimerAfterFeedback}
      onChangeCapture={startTimerAfterFeedback}
      className="space-y-4"
    >
      {answerError ? (
        <p role="alert" className="text-sm text-destructive">
          {answerError}
        </p>
      ) : null}
      <div
        data-testid="exercise-inputs"
        style={{ minHeight: inputAreaMinHeight }}
        className="space-y-4"
      >
        {exercise.code ? (
          <pre className="overflow-x-auto rounded-lg bg-neutral-900 p-4 text-sm text-neutral-100">
            <code>{exercise.code}</code>
          </pre>
        ) : null}
        {exercise.type === 'mc' ? (
          <MultipleChoiceInput
            exercise={exercise}
            orderedOptions={orderedOptions}
            selected={selected}
            setSelected={setSelected}
            answerOptions={answerOptions}
            locked={locked}
            inputsLocked={inputsLocked}
          />
        ) : null}
        {exercise.type === 'debug' ? (
          <DebugExerciseInput
            exercise={exercise}
            orderedFixOptions={orderedFixOptions}
            line={line}
            setLine={setLine}
            value={value}
            setValue={setValue}
            answerOptions={answerOptions}
            locked={locked}
            inputsLocked={inputsLocked}
          />
        ) : null}
        {exercise.type === 'explain' && explainStep === 'self-check' ? (
          <Textarea
            className="min-h-28 w-full"
            aria-label="Your answer"
            value={readOnlyAnswer ?? value}
            readOnly
          />
        ) : exercise.type !== 'mc' && exercise.type !== 'debug' ? (
          exercise.type === 'numeric' ||
          exercise.type === 'code_read' ||
          exercise.type === 'text' ? (
            <Input
              ref={answerInputRef}
              className="h-10 w-full"
              aria-label="Your answer"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              readOnly={inputsLocked}
              placeholder="Type your answer"
            />
          ) : (
            <Textarea
              ref={answerTextareaRef}
              className={`min-h-28 w-full ${exercise.type === 'explain' ? '' : 'font-mono'}`}
              aria-label="Your answer"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              readOnly={inputsLocked}
              placeholder={
                exercise.type === 'explain'
                  ? 'Write your explanation'
                  : exercise.type === 'code_complete'
                    ? 'Enter code for the blank'
                    : 'Type your answer'
              }
            />
          )
        ) : null}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type={primaryAction ? 'button' : 'submit'}
          onClick={primaryAction?.onClick}
          disabled={primaryAction?.disabled ?? disabled}
          loading={primaryAction?.loading ?? loading}
          className={`${compactActions ? 'px-3' : 'min-w-[min(12rem,100%)] px-4'} h-auto min-h-10 max-w-full text-center whitespace-normal`}
        >
          {primaryAction?.label ?? submitLabel}
        </Button>
        {actions}
      </div>
      {onDontRemember && !locked && explainStep !== 'self-check' ? (
        <Button
          type="button"
          variant="link"
          className="px-0 font-normal text-muted-foreground"
          disabled={inputsLocked}
          onClick={() => {
            setAnswerError('');
            onDontRemember(elapsed());
          }}
        >
          I don't remember
        </Button>
      ) : null}
      {exercise.type === 'explain' && explainStep === 'self-check' ? (
        <fieldset className="space-y-2">
          <legend className="text-base font-medium">Which of these did your answer include?</legend>
          {(exercise.rubric ?? []).map((item) => {
            const itemId = `${exercise.id}-${item.id}`;
            return (
              <div key={item.id} className="flex items-center gap-2">
                <Checkbox
                  id={itemId}
                  checked={criteria.includes(item.id)}
                  disabled={inputsLocked}
                  onCheckedChange={(checked) =>
                    setCriteria((current) =>
                      checked ? [...current, item.id] : current.filter((id) => id !== item.id),
                    )
                  }
                />
                <Label htmlFor={itemId} className="flex items-center gap-2 text-base">
                  <Markdown inline>{item.criterion}</Markdown>
                  {item.required ? (
                    <Badge
                      variant="outline"
                      className="shrink-0 whitespace-nowrap border-amber-300 bg-amber-50 text-amber-950"
                    >
                      key point
                    </Badge>
                  ) : null}
                </Label>
              </div>
            );
          })}
        </fieldset>
      ) : null}
    </form>
  );
}
