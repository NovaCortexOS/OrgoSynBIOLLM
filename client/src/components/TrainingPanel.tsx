import { useState, useEffect, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Play, Square, BookOpen, Brain, Zap, MapPin, ChevronDown, ChevronUp } from 'lucide-react';

interface TrainingProgress {
  phase: string;
  lessonName?: string;
  lessonIndex?: number;
  totalLessons?: number;
  query?: string;
  queryIndex?: number;
  totalQueriesInLesson?: number;
  response?: {
    region: string;
    coordinate: { u: number; v: number; w: number };
    speech: string;
    steps: number;
    atpUsed: number;
    oamState: string;
  };
  completedQueries: number;
  totalQueries: number;
  report?: any;
}

interface CurriculumInfo {
  name: string;
  lessons: Array<{ name: string; queryCount: number; delayMs: number }>;
  totalQueries: number;
}

interface TrainingPanelProps {
  onTrajectoryStep?: (update: any) => void;
}

const REGION_COLORS: Record<string, string> = {
  governance: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
  creativity: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
  logic: 'bg-green-500/20 text-green-300 border-green-500/30',
  memory: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  truth: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
  metabolism: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
  unknown: 'bg-gray-500/20 text-gray-300 border-gray-500/30',
};

export function TrainingPanel({ onTrajectoryStep }: TrainingPanelProps) {
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState<TrainingProgress | null>(null);
  const [curriculum, setCurriculum] = useState<CurriculumInfo | null>(null);
  const [recentResults, setRecentResults] = useState<Array<{ query: string; region: string; speech: string }>>([]);
  const [expanded, setExpanded] = useState(true);
  const [report, setReport] = useState<any>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    fetch('/api/manifold/training/curriculum')
      .then(res => res.json())
      .then(data => setCurriculum(data))
      .catch(console.error);
  }, []);

  const startTraining = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    setIsRunning(true);
    setProgress(null);
    setRecentResults([]);
    setReport(null);

    const eventSource = new EventSource('/api/manifold/training/stream');
    eventSourceRef.current = eventSource;

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        if (data.type === 'progress') {
          setProgress(data.progress);

          if (data.progress.phase === 'QUERY_COMPLETE' && data.progress.response) {
            setRecentResults(prev => [
              { 
                query: data.progress.query || '', 
                region: data.progress.response.region,
                speech: data.progress.response.speech 
              },
              ...prev.slice(0, 9)
            ]);
          }

          if (data.progress.phase === 'SESSION_COMPLETE' || data.progress.phase === 'SESSION_CANCELLED') {
            setIsRunning(false);
            setReport(data.progress.report);
            eventSource.close();
          }
        }

        if (data.type === 'step' && onTrajectoryStep) {
          onTrajectoryStep(data.update);
        }

        if (data.type === 'error') {
          console.error('Training error:', data.error);
          setIsRunning(false);
          eventSource.close();
        }
      } catch (e) {
        console.error('Parse error:', e);
      }
    };

    eventSource.onerror = () => {
      setIsRunning(false);
      eventSource.close();
    };
  }, [onTrajectoryStep]);

  const cancelTraining = useCallback(async () => {
    try {
      await fetch('/api/manifold/training/cancel', { method: 'POST' });
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
      setIsRunning(false);
    } catch (e) {
      console.error('Cancel error:', e);
    }
  }, []);

  const progressPercent = progress && progress.totalQueries > 0
    ? (progress.completedQueries / progress.totalQueries) * 100 
    : 0;

  return (
    <Card className="bg-black/40 border-cyan-500/30 backdrop-blur-sm">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-cyan-300 text-sm">
            <Brain className="w-4 h-4" />
            Training Session
          </CardTitle>
          <div className="flex items-center gap-1">
            {!isRunning ? (
              <Button
                data-testid="button-start-training"
                size="sm"
                onClick={startTraining}
                className="bg-green-600 hover:bg-green-500 text-white h-7 px-2"
              >
                <Play className="w-3 h-3 mr-1" />
                Start
              </Button>
            ) : (
              <Button
                data-testid="button-stop-training"
                size="sm"
                onClick={cancelTraining}
                variant="destructive"
                className="h-7 px-2"
              >
                <Square className="w-3 h-3 mr-1" />
                Stop
              </Button>
            )}
            <Button
              data-testid="button-toggle-training-panel"
              size="icon"
              variant="ghost"
              onClick={() => setExpanded(!expanded)}
              className="h-7 w-7 text-cyan-400"
            >
              {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </Button>
          </div>
        </div>
      </CardHeader>

      {expanded && (
        <CardContent className="pt-0 space-y-3">
          {curriculum && curriculum.lessons && !isRunning && !report && (
            <div className="text-xs text-cyan-400/70 space-y-1">
              <div className="flex items-center gap-2">
                <BookOpen className="w-3 h-3" />
                <span>{curriculum.name}</span>
              </div>
              <div className="flex items-center gap-4">
                <span>{curriculum.lessons.length} Lessons</span>
                <span>{curriculum.totalQueries} Queries</span>
              </div>
            </div>
          )}

          {isRunning && progress && (
            <>
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-cyan-400">
                  <span>Progress</span>
                  <span>{progress.completedQueries ?? 0}/{progress.totalQueries ?? 0}</span>
                </div>
                <Progress value={progressPercent} className="h-2 bg-cyan-900/30" />
              </div>

              <div className="bg-black/30 rounded p-2 space-y-1">
                <div className="flex items-center gap-2 text-xs">
                  <BookOpen className="w-3 h-3 text-purple-400" />
                  <span className="text-purple-300 font-medium">
                    {progress.lessonName}
                  </span>
                  <span className="text-gray-500">
                    ({(progress.lessonIndex ?? 0) + 1}/{progress.totalLessons})
                  </span>
                </div>

                {progress.query && (
                  <div className="text-xs text-gray-300 italic truncate">
                    "{progress.query}"
                  </div>
                )}

                {progress.response && (
                  <div className="flex items-center gap-2 text-xs mt-1">
                    <MapPin className="w-3 h-3 text-cyan-400" />
                    <Badge 
                      variant="outline" 
                      className={`text-xs py-0 ${REGION_COLORS[progress.response.region] || REGION_COLORS.unknown}`}
                    >
                      {progress.response.region}
                    </Badge>
                    <span className="text-orange-400 flex items-center gap-1">
                      <Zap className="w-3 h-3" />
                      {progress.response.atpUsed.toFixed(1)}
                    </span>
                  </div>
                )}
              </div>
            </>
          )}

          {recentResults.length > 0 && (
            <div className="space-y-1">
              <div className="text-xs text-gray-500">Recent Responses</div>
              <ScrollArea className="h-24">
                <div className="space-y-1">
                  {recentResults.map((result, i) => (
                    <div 
                      key={i} 
                      className="bg-black/20 rounded p-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2 mb-0.5">
                        <Badge 
                          variant="outline" 
                          className={`text-xs py-0 px-1 ${REGION_COLORS[result.region] || REGION_COLORS.unknown}`}
                        >
                          {result.region}
                        </Badge>
                        <span className="text-gray-400 truncate flex-1">{result.query}</span>
                      </div>
                      <div className="text-gray-300 truncate pl-1">
                        {result.speech}
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>
          )}

          {report && !isRunning && (
            <div className="bg-green-900/20 border border-green-500/30 rounded p-2 space-y-2">
              <div className="text-xs text-green-400 font-medium">Training Complete</div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="text-gray-400">
                  Total Queries: <span className="text-white">{report.overallStats?.totalQueries}</span>
                </div>
                <div className="text-gray-400">
                  Total ATP: <span className="text-orange-400">{report.overallStats?.totalATPUsed?.toFixed(1)}</span>
                </div>
                <div className="text-gray-400">
                  Avg Steps: <span className="text-cyan-400">{report.overallStats?.avgStepsPerQuery?.toFixed(1)}</span>
                </div>
                <div className="text-gray-400">
                  Most Visited: <span className="text-purple-400">{report.overallStats?.mostVisitedRegion}</span>
                </div>
              </div>

              {report.overallStats?.regionDistribution && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {Object.entries(report.overallStats.regionDistribution).map(([region, count]) => (
                    <Badge 
                      key={region}
                      variant="outline"
                      className={`text-xs py-0 ${REGION_COLORS[region] || REGION_COLORS.unknown}`}
                    >
                      {region}: {count as number}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}
