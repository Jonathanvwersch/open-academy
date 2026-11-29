import type { ContentIndex } from '../course/types.js';
import { createEngine, type EngineOperation, type EngineResult } from '../engine/create-engine.js';
import {
  type ImplicitRepetitionTraceEvent,
  setImplicitRepetitionTrace,
} from '../memory/mastery-service.js';
import { localDateKey } from '../progress/xp.js';
import { memoryStore } from '../store/memory-store.js';
import type { MemoryLearnerStore } from '../store/memory-store-state.js';
import type { SimulatorAudit, SimulatorFixtures } from './audit.js';
import {
  type ApiResult,
  httpRequestFor,
  QuizClock,
  RequestRandomness,
  type SimulatedApiFailure,
  SimulatedApiFailureError,
  type SimulatorAfterCall,
  type SimulatorDriver,
  type SimulatorDriverFactory,
  type SimulatorDriverInput,
  type SimulatorOperation,
} from './driver.js';
import { memorySimulatorAudit } from './memory-audit.js';
import { memorySimulatorFixtures } from './memory-fixtures.js';

const learnerId = '00000000-0000-4000-8000-000000000001';

/** Deterministic UUID-shaped ids, so ids look the same to every check as they do over HTTP. */
function uuidCounter() {
  let count = 0;
  return () => `00000000-0000-4000-8000-${(++count).toString(16).padStart(12, '0')}`;
}

/** Runs engine use cases in a fresh in-memory store per learner; no app, database, or keys. */
export class DirectMemoryDriver implements SimulatorDriver {
  private readonly quizClock = new QuizClock();
  private readonly randomness: RequestRandomness;
  private readonly newId = uuidCounter();
  private content: ContentIndex;
  private readonly timeZone: string;
  private store: MemoryLearnerStore | undefined;
  private engine: ReturnType<typeof createEngine> | undefined;
  afterCall: SimulatorAfterCall | undefined;
  activityTrace: ((trace: readonly ImplicitRepetitionTraceEvent[]) => void) | undefined;
  readonly failedRequests: SimulatedApiFailure[] = [];
  readonly audit: SimulatorAudit;
  readonly fixtures: SimulatorFixtures;

  constructor(input: SimulatorDriverInput) {
    this.content = input.content;
    this.timeZone = input.timeZone;
    this.randomness = new RequestRandomness(input.profile, (now) =>
      localDateKey(now, this.timeZone),
    );
    const store = () => {
      if (!this.store) throw new Error('The simulated learner has not made a request yet');
      return this.store;
    };
    this.audit = memorySimulatorAudit(store);
    this.fixtures = memorySimulatorFixtures(store);
  }

  get userId(): string | undefined {
    return this.store ? learnerId : undefined;
  }

  setContent(content: ContentIndex) {
    this.content = content;
  }

  nextQuizTime(now: Date): Date {
    return this.quizClock.next(now);
  }

  private learnerStore(now: Date) {
    if (!this.store) {
      this.store = memoryStore({
        settings: new Map([
          [
            learnerId,
            {
              activeCourseId: null,
              studySetInitializedAt: null,
              startDate: localDateKey(now, this.timeZone),
              timeZone: this.timeZone,
              prefs: { scheduleMinutes: 60, demo: true },
            },
          ],
        ]),
      });
      this.engine = createEngine({
        content: async () => this.content,
        store: this.store,
        newId: this.newId,
        fsrsFuzz: process.env.NODE_ENV !== 'test',
      });
    }
    return this.store;
  }

  async call(operation: SimulatorOperation, now: Date): Promise<ApiResult> {
    const { method, path, body } = httpRequestFor(operation);
    const store = this.learnerStore(now);
    const random = this.randomness.next({ method, path, body }, now);
    const trace: ImplicitRepetitionTraceEvent[] = [];
    setImplicitRepetitionTrace((event) => trace.push(event));
    try {
      const settings = await store.getSettings(learnerId);
      if (settings && settings.timeZone !== this.timeZone) {
        if ((await store.listXpEvents(learnerId, {})).length > 0) {
          throw new Error('The direct driver cannot move XP days to a new time zone');
        }
        await store.patchSettings(learnerId, { timeZone: this.timeZone });
      }
      const clock = () => now;
      const engine = this.engine;
      if (!engine) throw new Error('The simulated learner engine is not initialized');
      const learner = engine.learner({
        id: learnerId,
        timeZone: this.timeZone,
        now: clock,
        random,
      });
      let response: { status: number; body: unknown };
      try {
        const invoke = learner[operation.kind] as (
          operation: EngineOperation,
        ) => Promise<EngineResult>;
        response = await invoke(operation);
      } catch (error) {
        response = {
          status: 500,
          body: { error: error instanceof Error ? error.message : String(error) },
        };
      }
      const data: unknown =
        response.body === undefined ? null : JSON.parse(JSON.stringify(response.body));
      if (response.status >= 500) {
        const failure: SimulatedApiFailure = {
          method,
          path,
          status: response.status,
          ...(body === undefined ? {} : { requestBody: body }),
          responseBody: data,
        };
        this.failedRequests.push(failure);
        throw new SimulatedApiFailureError(failure);
      }
      await this.afterCall?.(method, path, now, trace);
      this.activityTrace?.(trace);
      return { ok: response.status >= 200 && response.status < 300, status: response.status, data };
    } finally {
      setImplicitRepetitionTrace(undefined);
    }
  }

  async require<T>(operation: SimulatorOperation, now: Date): Promise<T> {
    const result = await this.call(operation, now);
    if (!result.ok) {
      const { method, path } = httpRequestFor(operation);
      throw new Error(
        `${method} ${path} failed (${result.status}): ${JSON.stringify(result.data)}`,
      );
    }
    return result.data as T;
  }

  async cleanup() {
    this.store = undefined;
    this.engine = undefined;
  }
}

/** Builds one in-memory driver per simulated learner. */
export const directMemoryDriver: SimulatorDriverFactory = (input) => new DirectMemoryDriver(input);
