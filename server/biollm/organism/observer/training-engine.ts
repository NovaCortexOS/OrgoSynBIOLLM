import type { EpochMs } from '../temporal/tick-types';
import { DialogueEngine, createDialogueQuery } from './dialogue-channel';
import { generateVoice, detectRegionFromText } from './voice-templates';
import {
  TrainingCurriculum,
  TrainingResult,
  LessonReport,
  TrainingReport,
  TrainingProgress,
  countTotalQueries,
  computeOverallStats
} from './training-curriculum';

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export class TrainingSession {
  private engine: DialogueEngine;
  private cancelled = false;
  private currentReport: TrainingReport | null = null;

  constructor() {
    this.engine = new DialogueEngine();
  }

  cancel(): void {
    this.cancelled = true;
  }

  isRunning(): boolean {
    return this.currentReport !== null && this.currentReport.endTime === null;
  }

  async run(
    curriculum: TrainingCurriculum,
    onProgress: (progress: TrainingProgress) => void,
    onTrajectoryStep?: (update: any) => void
  ): Promise<TrainingReport> {
    this.cancelled = false;
    this.engine = new DialogueEngine();
    const totalQueries = countTotalQueries(curriculum);
    let completedQueries = 0;

    const report: TrainingReport = {
      curriculumName: curriculum.name,
      startTime: Date.now() as EpochMs,
      endTime: null,
      lessons: [],
      overallStats: null
    };
    this.currentReport = report;

    onProgress({
      phase: 'SESSION_START',
      completedQueries: 0,
      totalQueries,
      lessonIndex: 0,
      totalLessons: curriculum.lessons.length
    });

    for (let lessonIdx = 0; lessonIdx < curriculum.lessons.length; lessonIdx++) {
      if (this.cancelled) break;

      const lesson = curriculum.lessons[lessonIdx];
      const lessonResults: TrainingResult[] = [];

      onProgress({
        phase: 'LESSON_START',
        lessonName: lesson.name,
        lessonIndex: lessonIdx,
        totalLessons: curriculum.lessons.length,
        completedQueries,
        totalQueries,
        queryIndex: 0,
        totalQueriesInLesson: lesson.queries.length
      });

      for (let queryIdx = 0; queryIdx < lesson.queries.length; queryIdx++) {
        if (this.cancelled) break;

        const queryText = lesson.queries[queryIdx];

        onProgress({
          phase: 'QUERY_START',
          lessonName: lesson.name,
          lessonIndex: lessonIdx,
          totalLessons: curriculum.lessons.length,
          query: queryText,
          queryIndex: queryIdx,
          totalQueriesInLesson: lesson.queries.length,
          completedQueries,
          totalQueries
        });

        const query = createDialogueQuery(
          { text: queryText },
          'HEURISTIC'
        );

        let unsubscribe: (() => void) | null = null;
        if (onTrajectoryStep) {
          unsubscribe = this.engine.subscribeToTrajectory(query.id, onTrajectoryStep);
        }

        const response = await this.engine.query(query);
        
        if (unsubscribe) {
          unsubscribe();
        }

        const region = detectRegionFromText(response.answer?.text || queryText);
        const speech = generateVoice(region, queryText, response.answer?.confidence || 0.9);

        const lastWaypoint = response.trajectory.waypoints.length > 0
          ? response.trajectory.waypoints[response.trajectory.waypoints.length - 1]
          : { u: 0, v: 0, w: 0 };
        const finalPosition = { 
          u: lastWaypoint.u, 
          v: lastWaypoint.v, 
          w: lastWaypoint.w ?? 0 
        };

        const result: TrainingResult = {
          query: queryText,
          response: {
            region,
            coordinate: finalPosition,
            speech: speech.text,
            steps: response.trajectory.waypoints.length,
            atpUsed: response.cost.atpUsed,
            oamState: 'FLOWING'
          },
          timestamp: Date.now() as EpochMs
        };

        lessonResults.push(result);
        completedQueries++;

        onProgress({
          phase: 'QUERY_COMPLETE',
          lessonName: lesson.name,
          lessonIndex: lessonIdx,
          totalLessons: curriculum.lessons.length,
          query: queryText,
          queryIndex: queryIdx,
          totalQueriesInLesson: lesson.queries.length,
          response: result.response,
          completedQueries,
          totalQueries
        });

        if (queryIdx < lesson.queries.length - 1) {
          await sleep(lesson.delayMs);
        }
      }

      if (!this.cancelled) {
        const regionDist: Record<string, number> = {};
        let totalSteps = 0;
        let totalATP = 0;

        for (const result of lessonResults) {
          regionDist[result.response.region] = (regionDist[result.response.region] || 0) + 1;
          totalSteps += result.response.steps;
          totalATP += result.response.atpUsed;
        }

        const lessonReport: LessonReport = {
          lessonName: lesson.name,
          results: lessonResults,
          regionDistribution: regionDist,
          avgSteps: lessonResults.length > 0 ? totalSteps / lessonResults.length : 0,
          totalATP
        };

        report.lessons.push(lessonReport);

        onProgress({
          phase: 'LESSON_COMPLETE',
          lessonName: lesson.name,
          lessonIndex: lessonIdx,
          totalLessons: curriculum.lessons.length,
          completedQueries,
          totalQueries
        });

        if (lessonIdx < curriculum.lessons.length - 1) {
          await sleep(300);
        }
      }
    }

    report.endTime = Date.now() as EpochMs;

    report.overallStats = computeOverallStats(report.lessons);
    
    if (this.cancelled) {
      onProgress({
        phase: 'SESSION_CANCELLED',
        completedQueries,
        totalQueries,
        lessonIndex: curriculum.lessons.length - 1,
        totalLessons: curriculum.lessons.length,
        report
      });
    } else {
      onProgress({
        phase: 'SESSION_COMPLETE',
        completedQueries,
        totalQueries,
        lessonIndex: curriculum.lessons.length - 1,
        totalLessons: curriculum.lessons.length,
        report
      });
    }

    this.currentReport = null;
    return report;
  }
}

let activeSession: TrainingSession | null = null;

export function getActiveTrainingSession(): TrainingSession | null {
  return activeSession;
}

export function createTrainingSession(): TrainingSession {
  if (activeSession?.isRunning()) {
    activeSession.cancel();
  }
  activeSession = new TrainingSession();
  return activeSession;
}

export function cancelTrainingSession(): boolean {
  if (activeSession?.isRunning()) {
    activeSession.cancel();
    return true;
  }
  return false;
}
