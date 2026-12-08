import type { AnswerOptions, ClientExercise } from '@open-academy/engine/api';
import { Check, X } from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';
import { Markdown } from '../../components/markdown.js';
import { Checkbox } from '../../components/ui/checkbox.js';
import { Label } from '../../components/ui/label.js';
import { RadioGroup, RadioGroupItem } from '../../components/ui/radio-group.js';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select.js';

function optionState(
  answerOptions: AnswerOptions | undefined,
  locked: boolean,
  id: string,
  isSelected: boolean,
) {
  if (!answerOptions) return undefined;
  if (answerOptions.correct?.includes(id)) return 'correct' as const;
  if (answerOptions.selected.includes(id) && isSelected) return 'incorrect' as const;
  if (!locked && isSelected) return undefined;
  return 'muted' as const;
}

function optionClassName(state: 'correct' | 'incorrect' | 'muted' | undefined, isSelected = false) {
  return state === 'correct'
    ? 'border-green-500 bg-green-50 text-green-950 dark:bg-green-950/30 dark:text-green-100'
    : state === 'incorrect'
      ? 'border-red-500 bg-red-50 text-red-950 dark:bg-red-950/30 dark:text-red-100'
      : state === 'muted'
        ? 'border-border bg-muted/50 text-muted-foreground'
        : isSelected
          ? 'border-foreground/35 bg-muted/70 ring-1 ring-foreground/10'
          : 'border-border bg-card hover:bg-muted/40';
}

function optionControlClassName(state: 'correct' | 'incorrect' | 'muted' | undefined) {
  return state === 'correct'
    ? 'border-green-600 bg-green-600 text-white data-checked:bg-green-600'
    : state === 'incorrect'
      ? 'border-red-600 bg-red-600 text-white data-checked:bg-red-600'
      : state === 'muted'
        ? 'opacity-60'
        : undefined;
}

function optionIcon(state: 'correct' | 'incorrect' | 'muted' | undefined) {
  return state === 'correct' ? (
    <Check aria-hidden="true" className="size-3" />
  ) : state === 'incorrect' ? (
    <X aria-hidden="true" className="size-3" />
  ) : undefined;
}

export function MultipleChoiceInput({
  exercise,
  orderedOptions,
  selected,
  setSelected,
  answerOptions,
  locked,
  inputsLocked,
}: {
  exercise: Pick<ClientExercise, 'id' | 'multi'>;
  orderedOptions: Array<{ id: string; text: string }>;
  selected: string[];
  setSelected: (next: string[]) => void;
  answerOptions?: AnswerOptions;
  locked: boolean;
  inputsLocked: boolean;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="sr-only">Choose an answer</legend>
      {exercise.multi ? (
        <div className="space-y-2">
          {orderedOptions.map((option, index) => {
            const optionId = `${exercise.id}-${option.id}`;
            const state = optionState(
              answerOptions,
              locked,
              option.id,
              selected.includes(option.id),
            );
            return (
              <Label
                key={option.id}
                htmlFor={optionId}
                data-option-state={state}
                className={`flex min-h-12 items-start gap-3 rounded-lg border px-4 py-3 focus-within:border-foreground/40 ${
                  inputsLocked ? 'cursor-default' : 'cursor-pointer'
                } ${optionClassName(state, selected.includes(option.id))}`}
              >
                <Checkbox
                  id={optionId}
                  checked={selected.includes(option.id)}
                  disabled={inputsLocked}
                  indicator={optionIcon(state)}
                  className={`mt-1 ${optionControlClassName(state) ?? ''}`}
                  onCheckedChange={(checked) =>
                    setSelected(
                      checked
                        ? [...selected, option.id]
                        : selected.filter((id) => id !== option.id),
                    )
                  }
                />
                <span className="mt-0.5 w-5 shrink-0 text-sm font-medium text-muted-foreground">
                  {String.fromCharCode(65 + index)}.
                </span>
                <span className="min-w-0 flex-1 text-base leading-6 font-normal">
                  <Markdown inline>{option.text}</Markdown>
                </span>
              </Label>
            );
          })}
        </div>
      ) : (
        <RadioGroup
          aria-label="Choose an answer"
          value={selected[0] ?? ''}
          onValueChange={(next) => setSelected([next])}
        >
          {orderedOptions.map((option, index) => {
            const optionId = `${exercise.id}-${option.id}`;
            const state = optionState(
              answerOptions,
              locked,
              option.id,
              selected.includes(option.id),
            );
            return (
              <Label
                key={option.id}
                htmlFor={optionId}
                data-option-state={state}
                className={`flex min-h-12 items-start gap-3 rounded-lg border px-4 py-3 focus-within:border-foreground/40 ${
                  inputsLocked ? 'cursor-default' : 'cursor-pointer'
                } ${optionClassName(state, selected.includes(option.id))}`}
              >
                <RadioGroupItem
                  id={optionId}
                  value={option.id}
                  disabled={inputsLocked}
                  indicator={optionIcon(state)}
                  className={`mt-1 ${optionControlClassName(state) ?? ''}`}
                />
                <span className="mt-0.5 w-5 shrink-0 text-sm font-medium text-muted-foreground">
                  {String.fromCharCode(65 + index)}.
                </span>
                <span className="min-w-0 flex-1 text-base leading-6 font-normal">
                  <Markdown inline>{option.text}</Markdown>
                </span>
              </Label>
            );
          })}
        </RadioGroup>
      )}
    </fieldset>
  );
}

export function DebugExerciseInput({
  exercise,
  orderedFixOptions,
  line,
  setLine,
  value,
  setValue,
  answerOptions,
  locked,
  inputsLocked,
}: {
  exercise: ClientExercise;
  orderedFixOptions: Array<{ id: string; text: string }>;
  line: string;
  setLine: Dispatch<SetStateAction<string>>;
  value: string;
  setValue: Dispatch<SetStateAction<string>>;
  answerOptions?: AnswerOptions;
  locked: boolean;
  inputsLocked: boolean;
}) {
  const lineOptionState = (id: string) =>
    optionState(
      answerOptions,
      locked,
      id,
      id === `line:${line}` && answerOptions?.selected.includes(id) === true,
    );
  const fixOptionState = (id: string) =>
    optionState(
      answerOptions,
      locked,
      id,
      id === `fix:${value}` && answerOptions?.selected.includes(id) === true,
    );
  return (
    <div className="grid gap-3 @min-[34rem]/page:grid-cols-2">
      <div className="grid gap-2.5">
        <Label htmlFor={`${exercise.id}-line`}>Buggy line</Label>
        <div className="relative">
          <Select value={line} onValueChange={setLine} disabled={inputsLocked}>
            <SelectTrigger
              id={`${exercise.id}-line`}
              className={`w-full pr-10 ${optionClassName(lineOptionState(`line:${line}`))}`}
              data-option-state={lineOptionState(`line:${line}`)}
            >
              <SelectValue placeholder="Choose a line" />
            </SelectTrigger>
            <SelectContent>
              {(exercise.code?.split(/\\n|\n/) ?? []).map((_, index) => {
                const lineNumber = index + 1;
                return (
                  <SelectItem key={lineNumber} value={String(lineNumber)}>
                    Line {lineNumber}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
          {optionIcon(lineOptionState(`line:${line}`)) ? (
            <span className="pointer-events-none absolute top-1/2 right-8 -translate-y-1/2">
              {optionIcon(lineOptionState(`line:${line}`))}
            </span>
          ) : null}
        </div>
      </div>
      <div className="grid gap-2.5">
        <Label htmlFor={`${exercise.id}-fix`}>Fix</Label>
        <div className="relative">
          <Select value={value} onValueChange={setValue} disabled={inputsLocked}>
            <SelectTrigger
              id={`${exercise.id}-fix`}
              className={`w-full pr-10 ${optionClassName(fixOptionState(`fix:${value}`))}`}
              data-option-state={fixOptionState(`fix:${value}`)}
            >
              <SelectValue placeholder="Choose a fix" />
            </SelectTrigger>
            <SelectContent>
              {orderedFixOptions.map((option, index) => (
                <SelectItem key={option.id} value={option.id}>
                  {String.fromCharCode(65 + index)}. <Markdown inline>{option.text}</Markdown>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {optionIcon(fixOptionState(`fix:${value}`)) ? (
            <span className="pointer-events-none absolute top-1/2 right-8 -translate-y-1/2">
              {optionIcon(fixOptionState(`fix:${value}`))}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
