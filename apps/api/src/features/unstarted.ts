import { sql } from 'drizzle-orm';

export type Ready = {
  kind: 'deck' | 'lesson' | 'course';
  id: string;
  title: string;
  total: number;
  course?: string;
};

// Only compact metadata from the owner. Never parse course packs or load draft documents here.
export function unstarted(decksOnly: boolean) {
  return sql`(select to_jsonb(candidate) from (
    ${
      decksOnly
        ? sql.empty()
        : sql`
      select d.kind, d.id::text, coalesce(d.study_start->>'title',d.title) as title,
        count(*) over (partition by d.study_start->>'id', case when d.study_start->>'id' is null then d.id end) as total,
        null::text as course, d.created_at as saved,
        coalesce((d.study_start->>'position')::bigint,1) as position
      from course_drafts d where d.user_id=users.id and d.study_start is not null and d.attempts=0 and d.due_at is null
        and d.study_start->>'authoringOnly' is distinct from 'true'
        and (d.kind='lesson' or not exists (
          select 1 from course_enrollments e where e.user_id=users.id
          and e.course_id like 'published-' || d.id || '-' || d.revision || '--%'
        ))
      union all
      select 'course',e.study_start->>'lessonId',e.study_start->>'title',1,e.course_id,e.started_at,1
      from course_enrollments e where e.user_id=users.id and e.status='active' and e.study_start is not null
        -- A first-lesson-only marker cannot establish that the whole course is unstarted.
        and e.study_start ? 'conceptIds'
        and e.study_start->>'authoringOnly' is distinct from 'true'
        and not exists (
          select 1 from jsonb_array_elements_text(e.study_start->'conceptIds') as topic(id)
          where exists (select 1 from lesson_runs r where r.user_id=users.id and r.concept_id=topic.id)
             or exists (select 1 from attempts a where a.user_id=users.id and a.concept_id=topic.id)
        )
      union all`
    }
    select 'deck' as kind,d.id::text,d.title,count(*) as total,null::text as course,max(c.due_at) as saved,1 as position
    from user_decks d join review_items i on i.deck_id=d.id join review_cards c on c.id=i.card_id
    where d.user_id=users.id and c.user_id=users.id and d.catalog_id is null and not d.authoring_only
      and c.suspended_at is null
    group by d.id having max(c.reps)=0
  ) candidate where position=1 order by saved desc,id limit 1)`;
}

export function readyOffer(item: Ready) {
  const title = JSON.stringify(item.title.replace(/[:—–\r\n]/g, ' ').slice(0, 100));
  const unit = item.kind === 'deck' ? 'card' : 'lesson';
  const message = `You have ${item.total} new ${unit}${item.total === 1 ? '' : 's'} ready in ${title}.`;
  const action =
    item.kind === 'deck'
      ? { next: 'get_next_activity', arguments: { deckId: item.id } }
      : {
          next: 'read_lesson',
          arguments: { lessonId: item.id, ...(item.course && { courseId: item.course }) },
        };
  return { message, ...action };
}
