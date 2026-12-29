import { parseCourses } from '@open-academy/engine/node';
import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { html } from 'hono/html';
import { z } from 'zod';
import type { Database } from '../../db/client.js';
import { courseReleases } from '../../db/schema.js';
import type { ApiEnv, ApiServices } from '../../http/context.js';
import { DraftError, draftLibrary } from './library.js';
import { enrollPublishedCourse, releaseReference } from './release-content.js';

function renderCourse(
  title: string,
  revision: number,
  files: Record<string, string>,
  published: boolean,
  releaseId?: string,
  publishAction?: string,
) {
  const pack = parseCourses(files);
  return html`<!doctype html><html lang="en"><head><meta charset="utf-8">
   <meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
   <style>body{background:#f6f4ef;color:#263629;margin:0;font:1.05rem/1.6 system-ui}main{max-width:45rem;margin:3rem auto;padding:1rem}h1,h2{font-family:Georgia,serif}summary{cursor:pointer;padding:.5rem 0}article p{white-space:pre-line}a{color:inherit}</style></head>
   <body><main><h1>${title}</h1><p>${published ? 'Published version' : 'Private preview'} ${revision}
   ${published ? html` · <a href="?format=files">Download course files</a>` : ''}</p>
   ${
     publishAction
       ? html`<form method="post" action="${publishAction}">
     <p>Publishing makes this version and its downloadable course files public.</p>
     <button type="submit">Publish this version</button>
   </form>`
       : ''
   }
   ${pack.courses.map(
     (course) => html`<section><h2>${course.title}</h2><p>${course.description}</p>
     ${course.entrySkills?.length ? html`<p>Check these skills before you start.</p><ul>${course.entrySkills.map((skill) => html`<li>${skill.skill}</li>`)}</ul>` : ''}
     ${releaseId ? html`<form method="post" action="/api/course-releases/${releaseId}/${revision}/enroll/${course.id}"><button type="submit">Take this course</button></form>` : ''}
     ${course.units.map(
       (unit) => html`<h2>${unit.title}</h2>
       ${unit.concepts.map(
         (id) => html`<details><summary>${pack.conceptsById.get(id)?.title}</summary>
         ${pack.lessonsByConcept.get(id)?.knowledge_points?.map(
           (point) => html`<article>
           <h3>${point.title}</h3><p>${point.explain}</p><p>${point.worked}</p>
           ${point.problems.map((id) => {
             const q = pack.exercisesById.get(id);
             return q
               ? html`<p>${q.prompt}</p>${q.type === 'mc' ? html`<ul>${q.options.map((option) => html`<li>${option.text}</li>`)}</ul>` : ''}<details><summary>Check your answer</summary><p>${q.solution}</p></details>`
               : '';
           })}
         </article>`,
         )}
       </details>`,
       )}`,
     )}
   </section>`,
   )}
 </main></body></html>`;
}

export function registerReleaseRoutes(app: Hono<ApiEnv>, db: Database) {
  app.get('/api/course-releases/:id/:version', async (c) => {
    const id = z.uuid().safeParse(c.req.param('id'));
    const version = z.coerce
      .number()
      .int()
      .positive()
      .max(2147483647)
      .safeParse(c.req.param('version'));
    if (!id.success || !version.success) return c.notFound();
    const [release] = await db
      .select()
      .from(courseReleases)
      .where(and(eq(courseReleases.draftId, id.data), eq(courseReleases.version, version.data)));
    if (!release) return c.notFound();
    if (c.req.query('format') === 'files')
      return c.json({ title: release.title, version: release.version, files: release.files });
    return c.html(
      renderCourse(release.title, release.version, release.files, true, release.draftId),
    );
  });
}
export function registerDraftRoutes(api: Hono<ApiEnv>, services: ApiServices) {
  api.post('/course-releases/:id/:version/enroll/:courseId', async (c) => {
    const ref = releaseReference.safeParse(c.req.param());
    if (!ref.success) return c.notFound();
    try {
      const enrollment = await enrollPublishedCourse(
        services.db,
        c.get('userId'),
        ref.data,
        c.req.param('courseId'),
        services.requestNow(c),
      );
      return c.redirect(enrollment.path, 303);
    } catch (error) {
      if (error instanceof DraftError) return c.text(error.message, 404);
      throw error;
    }
  });
  const routes = new Hono<ApiEnv>();
  routes.onError((error, c) => {
    if (error instanceof DraftError) return c.json({ error: error.message }, 409);
    throw error;
  });
  routes.use('/:id/*', async (c, next) => {
    if (!z.uuid().safeParse(c.req.param('id')).success) return c.notFound();
    await next();
  });
  const library = (c: Parameters<ApiServices['requestNow']>[0]) =>
    draftLibrary({
      db: services.db,
      userId: c.get('userId'),
      author: Boolean(c.get('signedIn')),
      enabled: (c.get('user').prefs as Record<string, unknown>).reviewsEnabled !== false,
      now: () => services.requestNow(c),
      timeZone: c.get('timeZone'),
    });
  routes.get('/', async (c) => c.json(await library(c).list()));
  routes.delete('/', async (c) => {
    const body = z
      .strictObject({ ids: z.array(z.uuid()).min(1) })
      .safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'Choose drafts to delete.' }, 400);
    await library(c).deleteDrafts(body.data.ids);
    return c.body(null, 204);
  });
  routes.get('/:id/preview/:revision', async (c) => {
    const revision = z.coerce.number().int().positive().safeParse(c.req.param('revision'));
    if (!revision.success) return c.notFound();
    const pack = await library(c).checked(c.req.param('id'), revision.data);
    c.header('Cache-Control', 'private, no-store');
    return c.html(
      renderCourse(
        pack.title,
        revision.data,
        pack.files,
        false,
        undefined,
        `/api/drafts/${c.req.param('id')}/preview/${revision.data}/publish`,
      ),
    );
  });
  routes.post('/:id/preview/:revision/publish', async (c) => {
    if (!c.get('signedIn') || c.req.header('Sec-Fetch-Site') !== 'same-origin')
      return c.json({ error: 'Publish from your signed-in browser preview.' }, 403);
    const revision = z
      .int()
      .positive()
      .safeParse(Number(c.req.param('revision')));
    if (!revision.success) return c.notFound();
    const release = await library(c).publish(c.req.param('id'), revision.data);
    return c.redirect(release.path, 303);
  });
  routes.get('/:id', async (c) => c.json(await library(c).preview(c.req.param('id'))));
  routes.delete('/:id', async (c) => {
    await library(c).deleteDrafts([c.req.param('id')]);
    return c.body(null, 204);
  });
  routes.post('/:id/answers', async (c) => {
    const body = z
      .strictObject({
        revision: z.int().positive(),
        attempt: z.int().positive(),
        option: z.union([z.int().nonnegative(), z.string().trim().min(1).max(2000)]),
      })
      .safeParse(await c.req.json());
    if (!body.success) return c.json({ error: 'Invalid answer.' }, 400);
    return c.json(
      await library(c).answer(
        c.req.param('id'),
        body.data.revision,
        body.data.attempt,
        body.data.option,
      ),
    );
  });
  api.route('/drafts', routes);
}
