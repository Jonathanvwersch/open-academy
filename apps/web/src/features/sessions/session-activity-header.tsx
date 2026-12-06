import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { Button } from '../../components/ui/button.js';
import { SessionHandoff } from './session-handoff.js';

export interface LessonLink {
  conceptId: string;
  from: string;
}

export function SessionActivityHeader({
  title,
  label,
  lessonLink,
  lessonLinkPosition = 'aside',
  subtitle,
  context,
  handoff,
}: {
  title: string;
  label: string;
  lessonLink?: LessonLink;
  lessonLinkPosition?: 'aside' | 'below';
  subtitle?: string;
  context?: ReactNode;
  handoff?: { sessionId: string; courseId?: string; conceptId?: string };
}) {
  const headerSubtitle =
    subtitle ?? (label.toLowerCase() !== title.toLowerCase() ? label : undefined);
  const lessonLinkButton = lessonLink ? (
    <Button asChild variant="outline" size="sm">
      <Link
        to="/lessons/$conceptId"
        params={{ conceptId: lessonLink.conceptId }}
        search={{ from: lessonLink.from, step: undefined }}
      >
        View full lesson
      </Link>
    </Button>
  ) : null;
  const actions = (
    <div className="flex flex-wrap items-center gap-2">
      {lessonLinkButton}
      {handoff && <SessionHandoff key={handoff.sessionId} {...handoff} topic={title} />}
    </div>
  );
  return (
    <header
      className={
        lessonLinkPosition === 'below'
          ? 'flex flex-col items-start gap-3'
          : 'flex flex-wrap items-start justify-between gap-3'
      }
    >
      <div>
        {context}
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        {headerSubtitle !== undefined ? (
          <h2 className="mt-1 text-base text-muted-foreground">{headerSubtitle}</h2>
        ) : null}
        {lessonLinkPosition === 'below' && (lessonLinkButton || handoff) ? (
          <div className="mt-3">{actions}</div>
        ) : null}
      </div>
      {lessonLinkPosition === 'aside' ? actions : null}
    </header>
  );
}
