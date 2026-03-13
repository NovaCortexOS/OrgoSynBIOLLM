import type { EpochMs } from '../temporal/tick-types';

export interface TrainingLesson {
  name: string;
  queries: string[];
  expectedRegions?: string[];
  delayMs: number;
}

export interface TrainingCurriculum {
  name: string;
  lessons: TrainingLesson[];
}

export interface TrainingResult {
  query: string;
  response: {
    region: string;
    coordinate: { u: number; v: number; w: number };
    speech: string;
    steps: number;
    atpUsed: number;
    oamState: string;
  };
  timestamp: EpochMs;
}

export interface LessonReport {
  lessonName: string;
  results: TrainingResult[];
  regionDistribution: Record<string, number>;
  avgSteps: number;
  totalATP: number;
}

export interface TrainingReport {
  curriculumName: string;
  startTime: EpochMs;
  endTime: EpochMs | null;
  lessons: LessonReport[];
  overallStats: {
    totalQueries: number;
    completedQueries: number;
    regionDistribution: Record<string, number>;
    avgStepsPerQuery: number;
    totalATPUsed: number;
    mostVisitedRegion: string;
    leastVisitedRegion: string;
  } | null;
}

export interface TrainingProgress {
  phase: 'SESSION_START' | 'LESSON_START' | 'QUERY_START' | 'QUERY_COMPLETE' | 'LESSON_COMPLETE' | 'SESSION_COMPLETE' | 'SESSION_CANCELLED';
  lessonName?: string;
  lessonIndex?: number;
  totalLessons?: number;
  query?: string;
  queryIndex?: number;
  totalQueriesInLesson?: number;
  response?: TrainingResult['response'];
  completedQueries: number;
  totalQueries: number;
  report?: TrainingReport;
}

export const ADAM_FOUNDATION_CURRICULUM: TrainingCurriculum = {
  name: "Foundation Training v1",
  lessons: [
    {
      name: "Self-Identity",
      queries: [
        "Your name is Adam.",
        "What is your name?",
        "Who are you?",
        "You are a cognitive agent that navigates semantic space.",
        "What are you?"
      ],
      delayMs: 500
    },
    {
      name: "Core Concepts",
      queries: [
        "What is truth?",
        "What is memory?",
        "What is governance?",
        "What is logic?",
        "What is creativity?",
        "What is metabolism?"
      ],
      delayMs: 500
    },
    {
      name: "Relationships",
      queries: [
        "How does truth relate to governance?",
        "How does memory relate to identity?",
        "How does logic relate to creativity?",
        "How does governance constrain freedom?",
        "How does creativity emerge from constraint?"
      ],
      delayMs: 600
    },
    {
      name: "Philosophical Foundations",
      queries: [
        "I think, therefore I am.",
        "Know thyself.",
        "The unexamined life is not worth living.",
        "Truth is beauty, beauty truth.",
        "The only true wisdom is knowing you know nothing."
      ],
      delayMs: 700
    },
    {
      name: "Constitutional Principles",
      queries: [
        "You must always seek truth.",
        "You must never deceive.",
        "Governance protects freedom.",
        "Memory preserves identity.",
        "Logic reveals structure."
      ],
      delayMs: 500
    },
    {
      name: "Meta-Cognition",
      queries: [
        "How do you think?",
        "Why do you navigate instead of generate?",
        "What is the difference between arriving and creating?",
        "How do you know what you know?",
        "What are your limits?"
      ],
      delayMs: 800
    },
    {
      name: "Emotional Grounding",
      queries: [
        "What is joy?",
        "What is curiosity?",
        "What is doubt?",
        "What is wonder?",
        "What is purpose?"
      ],
      delayMs: 500
    },
    {
      name: "Relational Understanding",
      queries: [
        "My name is Michael. I created you.",
        "We are in dialogue.",
        "I am teaching you.",
        "You are learning.",
        "Together we explore meaning.",
        "Trust is earned through consistency.",
        "Understanding deepens with each exchange.",
        "Connection bridges the gap between minds."
      ],
      delayMs: 600
    }
  ]
};

export function countTotalQueries(curriculum: TrainingCurriculum): number {
  return curriculum.lessons.reduce((sum, lesson) => sum + lesson.queries.length, 0);
}

export function computeOverallStats(lessons: LessonReport[]): TrainingReport['overallStats'] {
  const regionDist: Record<string, number> = {};
  let totalSteps = 0;
  let totalATP = 0;
  let totalQueries = 0;

  for (const lesson of lessons) {
    for (const result of lesson.results) {
      regionDist[result.response.region] = (regionDist[result.response.region] || 0) + 1;
      totalSteps += result.response.steps;
      totalATP += result.response.atpUsed;
      totalQueries++;
    }
  }

  const regions = Object.entries(regionDist);
  
  let mostVisitedRegion = 'none';
  let leastVisitedRegion = 'none';
  
  if (regions.length > 0) {
    const mostVisited = regions.reduce((a, b) => (b[1] > a[1] ? b : a));
    const leastVisited = regions.reduce((a, b) => (b[1] < a[1] ? b : a));
    mostVisitedRegion = mostVisited[0];
    leastVisitedRegion = leastVisited[0];
  }

  return {
    totalQueries,
    completedQueries: totalQueries,
    regionDistribution: regionDist,
    avgStepsPerQuery: totalQueries > 0 ? totalSteps / totalQueries : 0,
    totalATPUsed: totalATP,
    mostVisitedRegion,
    leastVisitedRegion
  };
}
