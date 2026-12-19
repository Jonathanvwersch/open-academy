export { cursorInstallUrl, vscodeInstallUrl } from '@academy/shared/mcp-install';

export const hostedStudyUrl = 'https://app.openacademy.dev/api/mcp/study';
export const tutorSkillPath = '/skills/tutor/SKILL.md';

export function tutorSkillUrl(origin: string) {
  return new URL(tutorSkillPath, origin).href;
}

export function tutorSkillInstallCommand(skillsDirectory: string, skillUrl: string) {
  return `mkdir -p ${skillsDirectory}/tutor && curl -fsSL ${skillUrl} -o ${skillsDirectory}/tutor/SKILL.md`;
}
