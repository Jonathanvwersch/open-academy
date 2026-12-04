import { Link, useRouterState } from '@tanstack/react-router';
import { useState } from 'react';
import { Button } from '../../components/ui/button.js';
import { Card, CardContent } from '../../components/ui/card.js';
import { readBrowserStorage, writeBrowserStorage } from '../../lib/browser-storage.js';

const dismissalKey = 'academy.dismissed-save-progress';

export function SaveProgressPrompt({ lessonId }: { lessonId: string }) {
  const [dismissed, setDismissed] = useState(
    () => readBrowserStorage('localStorage', dismissalKey) === lessonId,
  );
  const location = useRouterState({ select: (state) => state.location.href });
  if (dismissed) return null;
  return (
    <Card className="mb-5">
      <CardContent className="space-y-3">
        <p className="text-sm">Save your first lesson and come back when your reviews are due.</p>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/login" search={{ intent: 'save', lesson: lessonId, redirect: location }}>
              Save my progress
            </Link>
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              writeBrowserStorage('localStorage', dismissalKey, lessonId);
              setDismissed(true);
            }}
          >
            Keep learning
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
