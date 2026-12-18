import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type ReactElement, useId, useState } from 'react';
import { apiFetch } from '../../api/authenticated-fetch.js';
import { Button } from '../../components/ui/button.js';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '../../components/ui/dialog.js';
import { libraryDraftKey, libraryDraftsKey } from './library-queries.js';
import type { Draft } from './saved-lesson-series.js';

type DeleteTarget =
  | { kind: 'lesson'; id: string; title: string }
  | { kind: 'course'; id: string; title: string; published?: boolean }
  | { kind: 'series'; ids: string[]; title: string };

export function DeleteSavedLessons({
  target,
  children,
  onDeleted,
}: {
  target: DeleteTarget;
  children?: ReactElement;
  onDeleted?: () => Promise<void>;
}) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const descriptionId = useId();
  const isSeries = target.kind === 'series';
  const buttonLabel =
    target.kind === 'series'
      ? 'Delete series'
      : target.kind === 'course'
        ? 'Delete course draft'
        : 'Delete lesson';
  const deletion = useMutation({
    mutationFn: async (ids: string[]) => {
      const response = await apiFetch('/api/drafts', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      });
      if (!response.ok) {
        const item =
          target.kind === 'series'
            ? 'series'
            : target.kind === 'course'
              ? 'course draft'
              : 'lesson';
        throw new Error(`Could not delete this ${item}. Please try again.`);
      }
    },
    onSuccess: async (_data, ids) => {
      const deleted = new Set(ids);
      await client.cancelQueries({ queryKey: libraryDraftsKey });
      client.setQueryData<Draft[]>(libraryDraftsKey, (drafts) =>
        drafts?.filter((draft) => !deleted.has(draft.id)),
      );
      void client.invalidateQueries({ queryKey: libraryDraftsKey });
      setOpen(false);
      await onDeleted?.();
      for (const id of ids) client.removeQueries({ queryKey: libraryDraftKey(id) });
    },
  });
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!deletion.isPending) {
          if (next) deletion.reset();
          setOpen(next);
        }
      }}
    >
      <DialogTrigger asChild>
        {children ?? (
          <Button type="button" variant="ghost" size="sm" className="text-muted-foreground">
            {buttonLabel}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent aria-describedby={descriptionId}>
        <DialogTitle className="pr-8 text-lg font-semibold wrap-anywhere">
          {isSeries
            ? `Delete ${target.title}?`
            : target.kind === 'course'
              ? 'Delete this course draft?'
              : 'Delete this lesson?'}
        </DialogTitle>
        <p id={descriptionId} className="mt-2 text-sm text-muted-foreground wrap-anywhere">
          {isSeries
            ? `This permanently deletes ${target.ids.length === 1 ? 'the lesson' : `all ${target.ids.length} lessons`} in this series and any scheduled reviews.`
            : target.kind === 'course'
              ? courseDeletionCopy(target.title, target.published)
              : `This permanently deletes “${target.title}” and any scheduled review.`}
        </p>
        {deletion.error && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {deletion.error.message}
          </p>
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={deletion.isPending}
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            loading={deletion.isPending}
            onClick={() => deletion.mutate(isSeries ? target.ids : [target.id])}
          >
            {buttonLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function courseDeletionCopy(title: string, published?: boolean) {
  const name = `“${title}”`;
  if (published === false) return `This permanently deletes the course draft ${name}.`;
  if (published === true) {
    return `This permanently deletes the course draft ${name} and its published link.`;
  }
  return `This permanently deletes the course draft ${name}. If it was published, its public link is removed too.`;
}
