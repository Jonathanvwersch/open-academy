import { Link } from '@tanstack/react-router';
import { Button } from '../../components/ui/button.js';
import { useStartCourse } from './mutations.js';

const actionClassName = 'h-auto min-h-9 max-w-full py-1.5 text-center whitespace-normal';

export function CourseStartActions({
  courseId,
  courseTitle,
  placementRunId,
}: {
  courseId: string;
  courseTitle: string;
  placementRunId: string | null;
}) {
  const startFromBeginning = useStartCourse(courseId, courseTitle);

  return (
    <section id="course-start-actions" className="space-y-3">
      <h2 className="sr-only">Start {courseTitle}</h2>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Button asChild className={actionClassName}>
          <Link to="/placement" search={{ id: placementRunId ?? undefined, course: courseId }}>
            {placementRunId ? 'Continue placement check' : 'Take the placement check'}
          </Link>
        </Button>
        <Button
          type="button"
          variant="outline"
          className={actionClassName}
          loading={startFromBeginning.isPending}
          onClick={() => startFromBeginning.mutate('active')}
        >
          Start from the beginning
        </Button>
      </div>
      {startFromBeginning.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {startFromBeginning.error.message}
        </p>
      ) : null}
    </section>
  );
}
