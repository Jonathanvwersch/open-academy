import { type SkillLevel, skillBar, skillLevelLabel } from '@open-academy/engine/api';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card.js';

export interface SkillMapSkill {
  id: string;
  label: string;
  level: SkillLevel | null;
  note?: string;
}

function score(skill: SkillMapSkill): string {
  if (skill.level === null) return skill.note ?? 'not checked';
  return `${skill.level}/5 ${skill.note ?? skillLevelLabel(skill.level)}`;
}

export function SkillMap({ skills, plain = false }: { skills?: SkillMapSkill[]; plain?: boolean }) {
  if (!skills?.length) return null;
  const body = (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        0 unaware · 1 heard of it · 2 can follow along · 3 can do with help · 4 can do independently
        · 5 can teach it
      </p>
      <ul className="space-y-3">
        {skills.map((skill) => (
          <li key={skill.id} className="space-y-1">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0">{skill.label}</span>
              <span className="shrink-0 font-mono text-xs tabular-nums">{score(skill)}</span>
            </div>
            <div
              aria-hidden="true"
              className="font-mono text-xs tracking-tight text-muted-foreground"
            >
              {skillBar(skill.level)}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
  if (plain) return body;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Skill levels</CardTitle>
      </CardHeader>
      <CardContent>{body}</CardContent>
    </Card>
  );
}
