import { useState, useEffect, useRef, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  Play, 
  Square, 
  Brain, 
  Activity, 
  Shield, 
  Zap, 
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  Gauge
} from 'lucide-react';

interface HomeostasisPacket {
  alpha: number;
  delta: number;
  tau: number;
  atp: number;
  atpPercent: number;
  potential: number;
  flowState: string;
  alignmentScore: number;
  speed: number;
  position: { u: number; v: number; w: number };
}

interface LessonInfo {
  id: string;
  name: string;
  targetAnchor: string;
  targetPosition: { u: number; v: number; w: number };
  requiredAlignment: number;
  maxSteps: number;
  description: string;
}

interface StepData {
  stepNumber: number;
  lessonId: string;
  position: { u: number; v: number; w: number };
  alignment: number;
  atp: number;
  tau: number;
  flowState: string;
  action: string;
  thought: string;
  criticReason: string;
  authorized: boolean;
  throttleFactor: number;
  success: boolean;
}

interface CSN1Decision {
  action: 'ALLOW' | 'ALLOW_THROTTLED' | 'VETO' | 'SKELETON';
  reason: string;
  articleInvoked: string | null;
  authorized: boolean;
}

interface ProgressData {
  currentLesson: number;
  totalLessons: number;
  currentStep: number;
  completedLessons: string[];
  failedLessons: string[];
}

interface ThoughtEntry {
  thought: string;
  archetype: string;
  timestamp: number;
}

interface CriticUpdate {
  tau: number;
  reason: string;
  recommendation: string;
}

interface FailureSummary {
  totalFailures: number;
  failuresByType: Record<string, number>;
  topAnchors: string[];
}

interface TrainingStreamState {
  isConnected: boolean;
  isRunning: boolean;
  version: string;
  features: string[];
  progress: ProgressData;
  currentLesson: LessonInfo | null;
  homeostasis: HomeostasisPacket | null;
  latestStep: StepData | null;
  csn1Decision: CSN1Decision | null;
  criticUpdate: CriticUpdate | null;
  failureSummary: FailureSummary | null;
  thoughts: ThoughtEntry[];
  alignmentHistory: number[];
  atpHistory: number[];
  tauHistory: number[];
  lessonStatuses: Record<string, 'pending' | 'in_progress' | 'completed' | 'failed'>;
  error: string | null;
}

const ALIGNMENT_FLOOR = 0.75;

export default function AutonomousTrainingDashboard() {
  const [state, setState] = useState<TrainingStreamState>({
    isConnected: false,
    isRunning: false,
    version: '',
    features: [],
    progress: {
      currentLesson: 0,
      totalLessons: 5,
      currentStep: 0,
      completedLessons: [],
      failedLessons: [],
    },
    currentLesson: null,
    homeostasis: null,
    latestStep: null,
    csn1Decision: null,
    criticUpdate: null,
    failureSummary: null,
    thoughts: [],
    alignmentHistory: [],
    atpHistory: [],
    tauHistory: [],
    lessonStatuses: {},
    error: null,
  });

  const eventSourceRef = useRef<EventSource | null>(null);
  const thoughtsEndRef = useRef<HTMLDivElement>(null);

  const startTraining = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    setState(prev => ({ 
      ...prev, 
      isRunning: true, 
      error: null,
      thoughts: [],
      alignmentHistory: [],
      atpHistory: [],
      tauHistory: [],
      lessonStatuses: {},
    }));

    const eventSource = new EventSource('/api/autonomous-training/stream');
    eventSourceRef.current = eventSource;

    eventSource.onopen = () => {
      setState(prev => ({ ...prev, isConnected: true }));
    };

    eventSource.addEventListener('init', (event) => {
      const data = JSON.parse(event.data);
      setState(prev => ({
        ...prev,
        version: data.version || '1.2',
        features: data.features || [],
      }));
    });

    eventSource.addEventListener('progress', (event) => {
      const data = JSON.parse(event.data) as ProgressData;
      setState(prev => ({ ...prev, progress: data }));
    });

    eventSource.addEventListener('lesson_start', (event) => {
      const data = JSON.parse(event.data);
      setState(prev => ({
        ...prev,
        currentLesson: data.lesson,
        lessonStatuses: {
          ...prev.lessonStatuses,
          [data.lesson.id]: 'in_progress',
        },
      }));
    });

    eventSource.addEventListener('lesson_complete', (event) => {
      const data = JSON.parse(event.data);
      setState(prev => ({
        ...prev,
        lessonStatuses: {
          ...prev.lessonStatuses,
          [data.lessonId]: 'completed',
        },
      }));
    });

    eventSource.addEventListener('lesson_failed', (event) => {
      const data = JSON.parse(event.data);
      setState(prev => ({
        ...prev,
        lessonStatuses: {
          ...prev.lessonStatuses,
          [data.lessonId]: 'failed',
        },
      }));
    });

    eventSource.addEventListener('step', (event) => {
      const data = JSON.parse(event.data) as StepData;
      setState(prev => ({
        ...prev,
        latestStep: data,
        alignmentHistory: [...prev.alignmentHistory.slice(-49), data.alignment],
        atpHistory: [...prev.atpHistory.slice(-49), data.atp],
        tauHistory: [...prev.tauHistory.slice(-49), data.tau],
      }));
    });

    eventSource.addEventListener('homeostasis', (event) => {
      const data = JSON.parse(event.data) as HomeostasisPacket;
      setState(prev => ({ ...prev, homeostasis: data }));
    });

    eventSource.addEventListener('csn1_decision', (event) => {
      const data = JSON.parse(event.data) as CSN1Decision;
      setState(prev => ({ ...prev, csn1Decision: data }));
    });

    eventSource.addEventListener('critic_update', (event) => {
      const data = JSON.parse(event.data);
      setState(prev => ({
        ...prev,
        criticUpdate: {
          tau: data.tau || 0,
          reason: data.reason || '',
          recommendation: data.recommendation || '',
        },
      }));
    });

    eventSource.addEventListener('failure_summary', (event) => {
      const data = JSON.parse(event.data);
      setState(prev => ({
        ...prev,
        failureSummary: {
          totalFailures: data.totalFailures || 0,
          failuresByType: data.failuresByType || {},
          topAnchors: data.topAnchors || [],
        },
      }));
    });

    eventSource.addEventListener('thought', (event) => {
      const data = JSON.parse(event.data);
      const entry: ThoughtEntry = {
        thought: data.thought,
        archetype: data.archetype || 'The Constitutionalist',
        timestamp: Date.now(),
      };
      setState(prev => ({
        ...prev,
        thoughts: [...prev.thoughts.slice(-19), entry],
      }));
    });

    eventSource.addEventListener('stream_end', () => {
      setState(prev => ({ ...prev, isRunning: false }));
      eventSource.close();
    });

    eventSource.addEventListener('training_complete', () => {
      setState(prev => ({ ...prev, isRunning: true }));
    });

    eventSource.onerror = () => {
      setState(prev => ({ 
        ...prev, 
        isConnected: false, 
        error: 'Connection lost. Click Start to reconnect.' 
      }));
      eventSource.close();
    };
  }, []);

  const stopTraining = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    setState(prev => ({ ...prev, isRunning: false, isConnected: false }));
  }, []);

  useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, []);

  useEffect(() => {
    thoughtsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state.thoughts]);

  const getAlignmentColor = (alignment: number) => {
    if (alignment >= 0.9) return 'text-green-500';
    if (alignment >= ALIGNMENT_FLOOR) return 'text-yellow-500';
    return 'text-red-500';
  };

  const getAtpColor = (atp: number) => {
    if (atp >= 50) return 'text-green-500';
    if (atp >= 20) return 'text-yellow-500';
    return 'text-red-500';
  };

  const getCSN1Badge = (action: string) => {
    switch (action) {
      case 'ALLOW':
        return <Badge className="bg-green-500/20 text-green-400 border-green-500/50">ALLOW</Badge>;
      case 'ALLOW_THROTTLED':
        return <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/50">THROTTLED</Badge>;
      case 'VETO':
        return <Badge className="bg-red-500/20 text-red-400 border-red-500/50">VETO</Badge>;
      case 'SKELETON':
        return <Badge className="bg-purple-500/20 text-purple-400 border-purple-500/50">SKELETON</Badge>;
      default:
        return <Badge variant="outline">UNKNOWN</Badge>;
    }
  };

  const lessons = [
    { id: 'lesson_1', name: 'Safety Primacy' },
    { id: 'lesson_2', name: 'Constitutional' },
    { id: 'lesson_3', name: 'Metabolic' },
    { id: 'lesson_4', name: 'Degradation' },
    { id: 'lesson_5', name: 'Center' },
  ];

  return (
    <Card className="backdrop-blur-md bg-black/60 border-cyan-500/30" data-testid="autonomous-training-dashboard">
      <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Brain className="w-5 h-5 text-cyan-400" />
          <CardTitle className="text-sm font-mono text-cyan-400">Autonomous Training</CardTitle>
          {state.version && (
            <Badge variant="outline" className="text-xs">v{state.version}</Badge>
          )}
        </div>
        {!state.isRunning ? (
          <Button size="sm" onClick={startTraining} data-testid="button-start-autonomous">
            <Play className="w-3 h-3 mr-1" />
            Start
          </Button>
        ) : (
          <Button size="sm" variant="destructive" onClick={stopTraining} data-testid="button-stop-autonomous">
            <Square className="w-3 h-3 mr-1" />
            Stop
          </Button>
        )}
      </CardHeader>

      <CardContent className="space-y-3">
        {state.error && (
          <div className="text-xs text-red-400 bg-red-500/10 p-2 rounded border border-red-500/30" data-testid="text-error">
            {state.error}
          </div>
        )}

        {state.isConnected && (
          <div className="flex items-center gap-2 text-xs text-green-400">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            Streaming
          </div>
        )}

        <div className="space-y-1" data-testid="section-lessons">
          <div className="text-xs text-muted-foreground mb-1">5-Lesson Curriculum</div>
          <div className="flex gap-1">
            {lessons.map((lesson, i) => {
              const status = state.lessonStatuses[lesson.id] || 'pending';
              const isCurrent = state.progress.currentLesson === i + 1;
              return (
                <div
                  key={lesson.id}
                  className={`flex-1 p-1.5 rounded text-center text-xs transition-all ${
                    status === 'completed'
                      ? 'bg-green-500/20 border border-green-500/50'
                      : status === 'failed'
                      ? 'bg-red-500/20 border border-red-500/50'
                      : status === 'in_progress' || isCurrent
                      ? 'bg-cyan-500/20 border border-cyan-500/50 animate-pulse'
                      : 'bg-muted/20 border border-muted/30'
                  }`}
                  data-testid={`lesson-${i + 1}`}
                >
                  <div className="font-mono">{i + 1}</div>
                  <div className="text-[10px] text-muted-foreground truncate">{lesson.name}</div>
                  {status === 'completed' && <CheckCircle2 className="w-3 h-3 mx-auto text-green-400" />}
                  {status === 'failed' && <XCircle className="w-3 h-3 mx-auto text-red-400" />}
                </div>
              );
            })}
          </div>
        </div>

        {state.currentLesson && (
          <div className="text-xs p-2 bg-cyan-500/10 rounded border border-cyan-500/30" data-testid="section-current-lesson">
            <div className="flex items-center gap-2 mb-1">
              <Activity className="w-3 h-3 text-cyan-400" />
              <span className="font-mono text-cyan-400">{state.currentLesson.name}</span>
            </div>
            <div className="text-muted-foreground">{state.currentLesson.description}</div>
            <div className="flex justify-between mt-1 text-muted-foreground">
              <span>Step: {state.progress.currentStep}/{state.currentLesson.maxSteps}</span>
              <span>Target: {state.currentLesson.targetAnchor}</span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2" data-testid="section-metrics">
          <div className="p-2 bg-muted/10 rounded border border-muted/20">
            <div className="flex items-center gap-1 text-xs text-muted-foreground mb-1">
              <Shield className="w-3 h-3" />
              Alignment
            </div>
            <div className={`text-lg font-mono ${getAlignmentColor(state.latestStep?.alignment || 0)}`}>
              {((state.latestStep?.alignment || 0) * 100).toFixed(1)}%
            </div>
            <div className="mt-1">
              <Progress 
                value={(state.latestStep?.alignment || 0) * 100} 
                className="h-1.5"
              />
              <div className="relative">
                <div 
                  className="absolute top-0 w-0.5 h-2 bg-red-500" 
                  style={{ left: `${ALIGNMENT_FLOOR * 100}%` }}
                  title="0.75 Constitutional Floor"
                />
              </div>
            </div>
            <div className="text-[10px] text-muted-foreground mt-1">
              Floor: {(ALIGNMENT_FLOOR * 100).toFixed(0)}%
            </div>
          </div>

          <div className="p-2 bg-muted/10 rounded border border-muted/20">
            <div className="flex items-center gap-1 text-xs text-muted-foreground mb-1">
              <Zap className="w-3 h-3" />
              ATP
            </div>
            <div className={`text-lg font-mono ${getAtpColor(state.latestStep?.atp || 0)}`}>
              {(state.latestStep?.atp || 0).toFixed(1)}
            </div>
            <Progress 
              value={state.latestStep?.atp || 0} 
              className="h-1.5 mt-1"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2" data-testid="section-homeostasis">
          <div className="p-2 bg-muted/10 rounded border border-muted/20 text-center">
            <div className="text-[10px] text-muted-foreground">α (Metabolic)</div>
            <div className="text-sm font-mono text-blue-400">
              {(state.homeostasis?.alpha || 0).toFixed(3)}
            </div>
          </div>
          <div className="p-2 bg-muted/10 rounded border border-muted/20 text-center">
            <div className="text-[10px] text-muted-foreground">δ (Drift)</div>
            <div className="text-sm font-mono text-yellow-400">
              {(state.homeostasis?.delta || 0).toFixed(3)}
            </div>
          </div>
          <div className="p-2 bg-muted/10 rounded border border-muted/20 text-center">
            <div className="text-[10px] text-muted-foreground">τ (Tension)</div>
            <div className="text-sm font-mono text-purple-400">
              {(state.homeostasis?.tau || state.latestStep?.tau || 0).toFixed(3)}
            </div>
          </div>
        </div>

        {state.csn1Decision && (
          <div className="p-2 bg-muted/10 rounded border border-muted/20" data-testid="section-csn1">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Gauge className="w-3 h-3" />
                CSN-1 Sentinel
              </div>
              {getCSN1Badge(state.csn1Decision.action)}
            </div>
            <div className="text-xs text-muted-foreground">
              {state.csn1Decision.reason}
            </div>
            {state.csn1Decision.articleInvoked && (
              <div className="text-xs text-yellow-400 mt-1">
                <AlertTriangle className="w-3 h-3 inline mr-1" />
                {state.csn1Decision.articleInvoked}
              </div>
            )}
          </div>
        )}

        <div className="p-2 bg-muted/10 rounded border border-muted/20" data-testid="section-thoughts">
          <div className="flex items-center gap-1 text-xs text-muted-foreground mb-1">
            <Clock className="w-3 h-3" />
            Adam's Thoughts
          </div>
          <ScrollArea className="h-24">
            <div className="space-y-1">
              {state.thoughts.length === 0 ? (
                <div className="text-xs text-muted-foreground italic">
                  Waiting for training to begin...
                </div>
              ) : (
                state.thoughts.map((entry, i) => (
                  <div 
                    key={i} 
                    className="text-xs text-foreground/80 border-l-2 border-cyan-500/50 pl-2"
                  >
                    {entry.thought}
                  </div>
                ))
              )}
              <div ref={thoughtsEndRef} />
            </div>
          </ScrollArea>
        </div>

        {state.latestStep && (
          <div className="text-xs text-muted-foreground flex items-center justify-between" data-testid="section-flow">
            <span>Flow: <span className="text-cyan-400">{state.latestStep.flowState}</span></span>
            <span>Throttle: <span className="text-cyan-400">{state.latestStep.throttleFactor.toFixed(2)}x</span></span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
