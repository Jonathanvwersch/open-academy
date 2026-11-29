export function initStarterTopic(id: string, subjectTitle: string) {
  return {
    id,
    title: 'First topic',
    description: `The first topic in ${subjectTitle}.`,
    difficulty: 1,
    est_minutes: 30,
    goal_weight: 0,
    dimensions: ['conceptual'],
    prereqs: [],
    related: [],
    objectives: [{ text: `Understand the basics of ${subjectTitle}.`, dimension: 'conceptual' }],
    projects: [],
    sources: [],
    status: 'stub',
  };
}

export function courseStarterTopic(id: string, courseTitle: string) {
  return {
    id,
    title: `${courseTitle} topic`,
    description: `A placeholder topic for ${courseTitle}.`,
    difficulty: 1,
    est_minutes: 30,
    goal_weight: 0,
    dimensions: ['conceptual'],
    prereqs: [],
    related: [],
    objectives: [{ text: `Understand ${courseTitle}.`, dimension: 'conceptual' }],
    projects: [],
    sources: [],
    status: 'stub',
  };
}
