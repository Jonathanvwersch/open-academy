import { createContext, useContext, useLayoutEffect } from 'react';

export interface LearningActivity {
  title: string;
  subtitle?: string;
}

export const LearningActivityContext = createContext<(activity: LearningActivity | null) => void>(
  () => {},
);

export function useReportLearningActivity(title?: string, subtitle?: string) {
  const report = useContext(LearningActivityContext);
  useLayoutEffect(() => {
    if (!title) return;
    report({ title, subtitle });
    return () => report(null);
  }, [report, title, subtitle]);
}
