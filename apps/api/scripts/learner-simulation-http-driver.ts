import type { ContentIndex } from '@open-academy/engine';
import { localDateKey } from '@open-academy/engine';
import {
  type ApiResult,
  httpRequestFor,
  type ImplicitRepetitionTraceEvent,
  QuizClock,
  RequestRandomness,
  type SimulatedApiFailure,
  SimulatedApiFailureError,
  type SimulatorAfterCall,
  type SimulatorAudit,
  type SimulatorDriver,
  type SimulatorDriverFactory,
  type SimulatorDriverInput,
  type SimulatorFixtures,
  type SimulatorOperation,
  setImplicitRepetitionTrace,
} from '@open-academy/engine/simulator';
import { eq } from 'drizzle-orm';
import { createApp } from '../src/app.js';
import type { Database } from '../src/db/client.js';
import { users } from '../src/db/schema.js';
import {
  postgresSimulatorAudit,
  postgresSimulatorFixtures,
} from './learner-simulation-postgres.js';

/** Drives the real Hono app with a fake clock, and checks learner state in PostgreSQL. */
class HttpPostgresDriver implements SimulatorDriver {
  private readonly quizClock = new QuizClock();
  private readonly randomness: RequestRandomness;
  private app: ReturnType<typeof createApp>;
  private content: ContentIndex;
  private readonly timeZone: string;
  private now: Date;
  private cookie: string | undefined;
  afterCall: SimulatorAfterCall | undefined;
  activityTrace: ((trace: readonly ImplicitRepetitionTraceEvent[]) => void) | undefined;
  readonly failedRequests: SimulatedApiFailure[] = [];
  readonly audit: SimulatorAudit;
  readonly fixtures: SimulatorFixtures;

  constructor(
    readonly db: Database,
    input: SimulatorDriverInput,
  ) {
    this.content = input.content;
    this.timeZone = input.timeZone;
    this.now = input.initialNow;
    this.randomness = new RequestRandomness(input.profile, (now) =>
      localDateKey(now, this.timeZone),
    );
    this.app = this.createApp();
    this.audit = postgresSimulatorAudit(db);
    this.fixtures = postgresSimulatorFixtures(db);
  }

  private createApp() {
    return createApp({
      db: this.db,
      content: this.content,
      demo: { ttlHours: 9_600 },
      tutorProvider: null,
      authClock: () => this.now,
    });
  }

  setContent(content: ContentIndex) {
    this.content = content;
    this.app = this.createApp();
  }

  get userId(): string | undefined {
    return this.cookie?.match(/^academy_demo=([^;]+)/)?.[1];
  }

  nextQuizTime(now: Date): Date {
    return this.quizClock.next(now);
  }

  async call(operation: SimulatorOperation, now: Date): Promise<ApiResult> {
    const { method, path, body } = httpRequestFor(operation);
    this.now = now;
    const headers = new Headers({
      'X-Now': now.toISOString(),
      'X-Time-Zone': this.timeZone,
    });
    if (!this.cookie) {
      const demo = await this.app.request('http://academy.local/api/auth/demo', {
        method: 'POST',
        headers,
      });
      const cookie = demo.headers.get('set-cookie');
      if (!demo.ok || !cookie?.startsWith('academy_demo=')) {
        throw new Error(`Could not start the simulation's demo learner (${demo.status}).`);
      }
      this.cookie = cookie.split(';', 1)[0];
    }
    headers.set('cookie', this.cookie);
    const random = this.randomness.next({ method, path, body }, now);
    const originalRandom = Math.random;
    Math.random = random;
    if (body !== undefined) headers.set('content-type', 'application/json');
    const trace: ImplicitRepetitionTraceEvent[] = [];
    setImplicitRepetitionTrace((event) => trace.push(event));
    try {
      const response = await this.app.request(`http://academy.local/api${path}`, {
        method,
        headers,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      const setCookie = response.headers.get('set-cookie');
      if (setCookie) this.cookie = setCookie.split(';', 1)[0];
      let data: unknown = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }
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
      return { ok: response.ok, status: response.status, data };
    } finally {
      setImplicitRepetitionTrace(undefined);
      Math.random = originalRandom;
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
    if (this.userId) {
      await this.db.delete(users).where(eq(users.id, this.userId));
    }
  }
}

/** Builds one HTTP+PostgreSQL driver per simulated learner. */
export function httpPostgresDriver(db: Database): SimulatorDriverFactory {
  return (input) => new HttpPostgresDriver(db, input);
}
