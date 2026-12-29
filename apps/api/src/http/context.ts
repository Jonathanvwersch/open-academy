import type {
  ContentIndex,
  EngineGenerateHint,
  EngineGrade,
  EngineHasTutorReply,
  EngineJudgeExplanation,
  EngineLearner,
  EngineTutorPaper,
} from '@open-academy/engine';
import type { EngineLearnerRepository } from '@open-academy/engine/store';
import type { Context } from 'hono';
import type { Database } from '../db/client.js';
import type { users } from '../db/schema.js';
import type { AuthorizationRequest } from '../features/public-lessons/authorization.js';
import type { TutorProvider } from '../features/tutor/provider.js';
import type { TutorService } from '../features/tutor/service.js';
export type ApiEnv = {
  Variables: {
    signedIn?: boolean;
    connectorConsent: { origin: string; request: AuthorizationRequest };
    userId: string;
    timeZone: string;
    user: typeof users.$inferSelect & {
      publishedCourseIds: string[];
      hasCourseExtensions: boolean;
    };
  };
};
export type LearnerOptions = {
  grade?: EngineGrade;
  hasTutorReply?: EngineHasTutorReply;
  generateHint?: EngineGenerateHint;
  tutorPaper?: EngineTutorPaper;
  judgeExplanation?: EngineJudgeExplanation;
};
export interface ApiServices {
  db: Database;
  tutorProvider: TutorProvider | null;
  content: (context: Context<ApiEnv>) => Promise<ContentIndex>;
  withRepo: (context: Context<ApiEnv>) => EngineLearnerRepository;
  tutor: (context: Context<ApiEnv>) => TutorService | null;
  requestNow: (context: Context<ApiEnv>) => Date;
  learner: (context: Context<ApiEnv>, options?: LearnerOptions) => EngineLearner;
}
