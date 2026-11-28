import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { Button } from '../../components/ui/button.js';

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
}: {
  title: string;
  label: string;
  lessonLink?: LessonLink;
  lessonLinkPosition?: 'aside' | 'below';
  subtitle?: string;
  context?: ReactNode;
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
        {lessonLinkPosition === 'below' && lessonLinkButton ? (
          <div className="mt-3">{lessonLinkButton}</div>
        ) : null}
      </div>
      {lessonLinkPosition === 'aside' ? (
        <div className="flex items-center gap-2">{lessonLinkButton}</div>
      ) : null}
    </header>
  );
}
