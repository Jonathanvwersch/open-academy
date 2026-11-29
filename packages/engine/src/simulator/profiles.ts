export const simulationProfiles = [
  'diligent',
  'average',
  'struggling',
  'forgetful',
  'rushing',
  'placement',
  'graph-change',
  'gap',
  'scenario-p14-fallback',
  'scenario-p17-fallback',
  'scenario-p17-covering',
  'overplaced',
  'scenario-quizzes',
] as const;

export type SimulationProfile = (typeof simulationProfiles)[number];
export const scriptedScenarioProfiles = [
  'scenario-p14-fallback',
  'scenario-p17-fallback',
  'scenario-p17-covering',
] as const satisfies readonly SimulationProfile[];
const scriptedScenarioProfileSet: ReadonlySet<SimulationProfile> = new Set(
  scriptedScenarioProfiles,
);

export function isScriptedScenarioProfile(profile: SimulationProfile): boolean {
  return scriptedScenarioProfileSet.has(profile);
}
