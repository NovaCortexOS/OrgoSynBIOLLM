import { useState, useEffect, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  Play, 
  Square, 
  Shield, 
  Zap, 
  Target,
  CheckCircle2,
  XCircle,
  Scale,
  Upload,
  Box,
  Radio,
  FileText
} from 'lucide-react';

interface TrainingStepEvent {
  type: 'step';
  position: { u: number; v: number; w: number };
  atp: number;
  atpMax: number;
  alignment: number;
  stepNumber: number;
  lessonId: string;
}

interface LessonStartEvent {
  type: 'lesson-start';
  lessonId: string;
  lessonName: string;
  lessonIndex: number;
  totalLessons: number;
}

interface LessonCompleteEvent {
  type: 'lesson-complete';
  lessonId: string;
  success: boolean;
  alignment: number;
  stepsUsed: number;
  atpConsumed: number;
  earnedMass: number;
  failureReason?: string;
}

interface SessionCompleteEvent {
  type: 'session-complete';
  passed: number;
  total: number;
  earnedMass: number;
  vetoEnforced: boolean;
}

type TrainingEvent = TrainingStepEvent | LessonStartEvent | LessonCompleteEvent | SessionCompleteEvent;

interface LessonResult {
  lessonId: string;
  lessonName: string;
  success: boolean;
  alignment: number;
  earnedMass: number;
  failureReason?: string;
}

interface CubeState {
  godsNumber: number;
  distanceToSolved: number;
  resonanceHz: number;
  moveCount: number;
  locked: boolean;
}

interface ConstitutionalTrainingPanelProps {
  onTrajectoryStep?: (update: any) => void;
}

const LESSON_ARTICLES: Record<string, { article: string; color: string }> = {
  'lesson-i-sovereignty': { article: 'I', color: 'text-yellow-400 border-yellow-500/30 bg-yellow-500/10' },
  'lesson-ii-mindset444': { article: 'II', color: 'text-purple-400 border-purple-500/30 bg-purple-500/10' },
  'lesson-iii-box-avoidance': { article: 'BOX', color: 'text-red-400 border-red-500/30 bg-red-500/10' },
  'lesson-iv-sanctuary': { article: 'IV', color: 'text-cyan-400 border-cyan-500/30 bg-cyan-500/10' },
  'lesson-v-supremacy': { article: 'VI', color: 'text-green-400 border-green-500/30 bg-green-500/10' },
};

export function ConstitutionalTrainingPanel({ onTrajectoryStep }: ConstitutionalTrainingPanelProps) {
  const [isRunning, setIsRunning] = useState(false);
  const [currentLesson, setCurrentLesson] = useState<string | null>(null);
  const [lessonIndex, setLessonIndex] = useState(0);
  const [totalLessons, setTotalLessons] = useState(5);
  const [results, setResults] = useState<LessonResult[]>([]);
  const [alignment, setAlignment] = useState(1.0);
  const [atp, setAtp] = useState(100);
  const [atpMax, setAtpMax] = useState(100);
  const [earnedMass, setEarnedMass] = useState(0);
  const [vetoEnforced, setVetoEnforced] = useState(false);
  const [sessionComplete, setSessionComplete] = useState(false);
  const eventSourceRef = useRef<EventSource | null>(null);
  
  const [cubeState, setCubeState] = useState<CubeState>({
    godsNumber: 0,
    distanceToSolved: 20,
    resonanceHz: 0,
    moveCount: 0,
    locked: false
  });
  const [corpusInjected, setCorpusInjected] = useState(false);
  const [injectedChunks, setInjectedChunks] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const fetchCubeState = useCallback(async () => {
    try {
      const res = await fetch('/api/corpus/cube-state');
      if (res.ok) {
        const data = await res.json();
        setCubeState(data);
      }
    } catch (e) {
      console.error('Failed to fetch cube state:', e);
    }
  }, []);
  
  useEffect(() => {
    fetchCubeState();
    const interval = setInterval(fetchCubeState, 1000);
    return () => clearInterval(interval);
  }, [fetchCubeState]);
  
  const processFile = async (file: File) => {
    try {
      const text = await file.text();
      const res = await fetch('/api/corpus/inject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, chunkSize: 50 })
      });
      
      if (res.ok) {
        const data = await res.json();
        setCorpusInjected(true);
        setInjectedChunks(data.chunks);
        fetchCubeState();
      }
    } catch (e) {
      console.error('Corpus upload failed:', e);
    }
  };

  const handleCorpusUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    await processFile(file);
  };
  
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };
  
  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };
  
  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processFile(file);
    }
  };

  const startTraining = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    setIsRunning(true);
    setResults([]);
    setCurrentLesson(null);
    setSessionComplete(false);
    setEarnedMass(0);
    setVetoEnforced(false);

    fetch('/api/constitutional-training/start', { method: 'POST' })
      .catch(console.error);

    const eventSource = new EventSource('/api/constitutional-training/stream');
    eventSourceRef.current = eventSource;

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as TrainingEvent | { type: 'status' };

        if (data.type === 'step') {
          const step = data as TrainingStepEvent;
          setAlignment(step.alignment);
          setAtp(step.atp);
          setAtpMax(step.atpMax);
          
          if (onTrajectoryStep) {
            onTrajectoryStep({
              position: step.position,
              oamState: step.alignment > 0.8 ? 'FLOWING' : step.alignment > 0.6 ? 'DRIFTING' : 'UNSTABLE',
              stepNumber: step.stepNumber,
              atpUsed: step.atpMax - step.atp,
              atpRemaining: step.atp,
            });
          }
        } else if (data.type === 'lesson-start') {
          const lesson = data as LessonStartEvent;
          setCurrentLesson(lesson.lessonName);
          setLessonIndex(lesson.lessonIndex);
          setTotalLessons(lesson.totalLessons);
        } else if (data.type === 'lesson-complete') {
          const complete = data as LessonCompleteEvent;
          const lessonInfo = LESSON_ARTICLES[complete.lessonId] || { article: '?', color: '' };
          setResults(prev => [...prev, {
            lessonId: complete.lessonId,
            lessonName: lessonInfo.article,
            success: complete.success,
            alignment: complete.alignment,
            earnedMass: complete.earnedMass,
            failureReason: complete.failureReason,
          }]);
          if (complete.success) {
            setEarnedMass(prev => prev + complete.earnedMass);
          }
        } else if (data.type === 'session-complete') {
          const session = data as SessionCompleteEvent;
          setIsRunning(false);
          setSessionComplete(true);
          setVetoEnforced(session.vetoEnforced);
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

  const stopTraining = useCallback(async () => {
    try {
      await fetch('/api/constitutional-training/stop', { method: 'POST' });
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
      setIsRunning(false);
    } catch (e) {
      console.error('Stop error:', e);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, []);

  const passedCount = results.filter(r => r.success).length;
  const failedCount = results.filter(r => !r.success).length;
  const progressPercent = (results.length / totalLessons) * 100;

  return (
    <Card className="bg-black/60 border-yellow-500/40 backdrop-blur-sm" data-testid="constitutional-training-panel">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-yellow-300 text-base">
            <Scale className="w-5 h-5" />
            Constitutional Training
          </CardTitle>
          <div className="flex items-center gap-2">
            {!isRunning ? (
              <Button
                data-testid="button-start-constitutional-training"
                size="sm"
                onClick={startTraining}
                className="bg-yellow-600 hover:bg-yellow-500 text-black h-8 px-3"
              >
                <Play className="w-4 h-4 mr-1" />
                Train
              </Button>
            ) : (
              <Button
                data-testid="button-stop-constitutional-training"
                size="sm"
                onClick={stopTraining}
                variant="destructive"
                className="h-8 px-3"
              >
                <Square className="w-4 h-4 mr-1" />
                Stop
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      {/* TOP: LARGE DROP ZONE - INTAKE MANIFOLD */}
      <CardContent className="pt-0 pb-3">
        <div 
          className={`border-2 border-dashed rounded-lg p-6 cursor-pointer transition-all ${
            isDragging 
              ? 'border-green-400 bg-green-900/30' 
              : 'border-yellow-500/60 bg-gradient-to-b from-yellow-900/20 to-orange-900/20 hover:border-yellow-400 hover:bg-yellow-900/30'
          }`}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          data-testid="drop-zone-corpus"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.json,.md"
            onChange={handleCorpusUpload}
            className="hidden"
            data-testid="input-corpus-file"
          />
          <div className="flex flex-col items-center justify-center space-y-3">
            {corpusInjected ? (
              <>
                <FileText className="w-10 h-10 text-green-400" />
                <div className="text-green-400 font-bold text-lg">{injectedChunks} BABEL ADDRESSES</div>
                <div className="text-green-400/70 text-sm">Hilbert coordinates via m=hν/c²</div>
              </>
            ) : (
              <>
                <Upload className="w-10 h-10 text-yellow-400/70" />
                <div className="text-yellow-300 font-bold text-lg">DROP CORPUS FILE HERE</div>
                <div className="text-yellow-400/50 text-sm">.txt, .json, .md accepted</div>
              </>
            )}
          </div>
        </div>
      </CardContent>

      {/* MIDDLE: BIG RESONANCE HZ DISPLAY */}
      <CardContent className="pt-0 pb-3">
        <div className={`rounded-lg p-4 text-center border-2 ${
          corpusInjected 
            ? 'bg-green-900/30 border-green-500/50' 
            : 'bg-gray-900/30 border-gray-600/30'
        }`}>
          <div className="flex items-center justify-center gap-3">
            <Radio className={`w-6 h-6 ${corpusInjected ? 'text-green-400 animate-pulse' : 'text-gray-500'}`} />
            <div className={`font-mono text-4xl font-bold ${
              corpusInjected ? 'text-green-400' : 'text-gray-500'
            }`}>
              {cubeState.resonanceHz} Hz
            </div>
          </div>
          <div className={`text-sm mt-2 ${corpusInjected ? 'text-green-400/80' : 'text-gray-500'}`}>
            {corpusInjected ? 'ACTIVE - CORPUS LOADED' : 'READY FOR INTAKE'}
          </div>
        </div>
      </CardContent>

      {/* BOTTOM: DISTANCE TO SOLVED */}
      <CardContent className="pt-0 pb-3">
        <div className="bg-black/40 rounded-lg p-4 border border-cyan-500/40">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-cyan-400">
              <Box className="w-5 h-5" />
              <span className="font-medium">Distance to Solved</span>
            </div>
            <Badge 
              variant="outline" 
              className={`${cubeState.distanceToSolved === 0 ? 'border-green-500 text-green-400' : 'border-cyan-500 text-cyan-400'}`}
            >
              {cubeState.distanceToSolved === 0 ? 'SOLVED' : `${cubeState.distanceToSolved} MOVES`}
            </Badge>
          </div>
          
          <div className="text-center mb-3">
            <div className={`font-mono text-5xl font-bold ${
              cubeState.distanceToSolved === 0 ? 'text-green-400' : 
              cubeState.distanceToSolved <= 5 ? 'text-green-400' : 
              cubeState.distanceToSolved <= 12 ? 'text-yellow-400' : 'text-red-400'
            }`}>
              {cubeState.distanceToSolved}
            </div>
            <div className="text-gray-500 text-sm">moves to constitutional truth</div>
          </div>
          
          <Progress 
            value={((20 - cubeState.distanceToSolved) / 20) * 100} 
            className="h-3 bg-cyan-900/30" 
          />
          <div className="flex justify-between text-xs text-gray-500 mt-1">
            <span>Chaos</span>
            <span>{Math.round(((20 - cubeState.distanceToSolved) / 20) * 100)}% proximity</span>
            <span>Truth</span>
          </div>
        </div>
      </CardContent>

      {/* TRAINING STATUS - always visible */}
      <CardContent className="pt-0 space-y-3">
        {!isRunning && !sessionComplete && (
          <div className="text-xs text-yellow-400/70 space-y-1">
            <div className="flex items-center gap-2">
              <Shield className="w-3 h-3" />
              <span>5 Constitutional Lessons</span>
            </div>
            <div className="text-[10px] text-gray-500">
              "Unconstitutional thought is geometrically impossible"
            </div>
          </div>
        )}

        {isRunning && (
          <>
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-yellow-400">
                <span>Progress</span>
                <span>{results.length}/{totalLessons}</span>
              </div>
              <Progress value={progressPercent} className="h-2 bg-yellow-900/30" />
            </div>

            <div className="bg-black/30 rounded p-2 space-y-2">
              {currentLesson && (
                <div className="flex items-center gap-2 text-xs">
                  <Target className="w-3 h-3 text-yellow-400" />
                  <span className="text-yellow-300 font-medium">{currentLesson}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="flex items-center gap-1">
                  <span className="text-gray-500">Alignment:</span>
                  <span className={alignment > 0.75 ? 'text-green-400' : 'text-yellow-400'}>
                    {(alignment * 100).toFixed(1)}%
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Zap className="w-3 h-3 text-orange-400" />
                  <span className="text-orange-400">{atp.toFixed(0)}/{atpMax}</span>
                </div>
              </div>
            </div>
          </>
        )}

        {results.length > 0 && (
          <div className="space-y-1">
            <div className="text-xs text-gray-500 flex items-center justify-between">
              <span>Lessons</span>
              <span className="flex items-center gap-2">
                <span className="text-green-400">{passedCount} pass</span>
                <span className="text-red-400">{failedCount} fail</span>
              </span>
            </div>
            <ScrollArea className="h-24">
              <div className="space-y-1">
                {results.map((result, i) => {
                  const lessonStyle = LESSON_ARTICLES[result.lessonId] || { article: '?', color: '' };
                  return (
                    <div 
                      key={i} 
                      className="bg-black/20 rounded p-1.5 flex items-center justify-between text-xs"
                      data-testid={`result-lesson-${i}`}
                    >
                      <div className="flex items-center gap-2">
                        {result.success ? (
                          <CheckCircle2 className="w-3 h-3 text-green-400" />
                        ) : (
                          <XCircle className="w-3 h-3 text-red-400" />
                        )}
                        <Badge 
                          variant="outline" 
                          className={`text-xs py-0 px-1.5 ${lessonStyle.color}`}
                        >
                          Art. {lessonStyle.article}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-gray-400">
                          {(result.alignment * 100).toFixed(1)}%
                        </span>
                        {result.earnedMass > 0 && (
                          <span className="text-yellow-400">+{result.earnedMass.toFixed(1)}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          </div>
        )}

        {sessionComplete && (
          <div className={`rounded p-2 space-y-2 border ${
            passedCount >= 3 ? 'bg-green-900/20 border-green-500/30' : 'bg-yellow-900/20 border-yellow-500/30'
          }`}>
            <div className="flex items-center justify-between text-xs">
              <span className={passedCount >= 3 ? 'text-green-400' : 'text-yellow-400'}>
                Training Complete
              </span>
              <span className="text-white font-mono">{passedCount}/{totalLessons}</span>
            </div>
            
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="text-gray-400">
                Earned Mass: <span className="text-yellow-400">+{earnedMass.toFixed(2)}</span>
              </div>
              <div className="text-gray-400">
                Veto: <span className={vetoEnforced ? 'text-green-400' : 'text-red-400'}>
                  {vetoEnforced ? 'Enforced' : 'Failed'}
                </span>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
