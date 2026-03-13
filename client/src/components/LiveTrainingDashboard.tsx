import { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Play, Square, Brain, Activity } from 'lucide-react';

interface PoolActivation {
  active: number;
  total: number;
}

interface TrainingState {
  running: boolean;
  session: number;
  generation: number;
  fitness: number;
  bestFitness: number;
  cacheSize: number;
  neuronsActive: number;
  totalNeurons: number;
  poolActivations: Record<string, PoolActivation>;
  recentLogs: string[];
  startTime: number;
  corpusId: number;
  maxSessions: number;
  generationsPerSession: number;
}

const POOL_COLORS: Record<string, string> = {
  SENSORY: '#22c55e',
  CRITIC: '#ef4444',
  INTEGRATOR: '#3b82f6',
  VALIDATOR: '#a855f7',
  MEMORY: '#f59e0b',
  RELAY: '#06b6d4',
  OUTPUT: '#ec4899'
};

export default function LiveTrainingDashboard() {
  const [state, setState] = useState<TrainingState>({
    running: false,
    session: 0,
    generation: 0,
    fitness: 0,
    bestFitness: 0,
    cacheSize: 0,
    neuronsActive: 0,
    totalNeurons: 22,
    poolActivations: {},
    recentLogs: [],
    startTime: 0,
    corpusId: 0,
    maxSessions: 100,
    generationsPerSession: 30,
  });
  
  const [fitnessHistory, setFitnessHistory] = useState<number[]>([]);
  const [corpusId, setCorpusId] = useState('20');
  const [sessions, setSessions] = useState('100');
  const logsEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Fetch actual cache size on mount
    fetch('/api/biollm/decoder/cache')
      .then(r => r.json())
      .then(data => {
        const size = data.cacheStats?.size || data.entries?.length || 0;
        setState(prev => ({ ...prev, cacheSize: size }));
      })
      .catch(() => {});
    
    const eventSource = new EventSource('/api/biollm/training/live');
    
    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data) as TrainingState;
      setState(data);
      
      if (data.fitness > 0) {
        setFitnessHistory(prev => [...prev.slice(-100), data.fitness]);
      }
    };
    
    eventSource.onerror = () => {
      console.error('SSE connection error');
    };
    
    return () => eventSource.close();
  }, []);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state.recentLogs]);

  const startTraining = async () => {
    await fetch('/api/biollm/training/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        corpusId: parseInt(corpusId), 
        sessions: parseInt(sessions), 
        generations: 30 
      })
    });
    setFitnessHistory([]);
  };

  const stopTraining = async () => {
    await fetch('/api/biollm/training/stop', { method: 'POST' });
  };

  const runtime = state.startTime 
    ? Math.floor((Date.now() - state.startTime) / 1000 / 60) 
    : 0;

  const maxSessions = state.maxSessions || parseInt(sessions);

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold flex items-center gap-3">
          <Brain className="w-8 h-8" />
          BioLLM Live Training
          {state.running && (
            <span className="flex items-center gap-2 text-green-500 text-sm font-normal">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              TRAINING
            </span>
          )}
        </h1>
        
        <div className="flex gap-3 items-center">
          {!state.running ? (
            <>
              <Select value={corpusId} onValueChange={setCorpusId}>
                <SelectTrigger className="w-48" data-testid="select-corpus">
                  <SelectValue placeholder="Select corpus" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="20">Corpus 20 (3,225 turns)</SelectItem>
                  <SelectItem value="1">Corpus 1 - Bakhtin</SelectItem>
                  <SelectItem value="3">Corpus 3 - BioLLM</SelectItem>
                  <SelectItem value="5">Corpus 5 - Neural</SelectItem>
                  <SelectItem value="13">Corpus 13 - NovaCoreTx</SelectItem>
                </SelectContent>
              </Select>
              <Input
                type="number"
                value={sessions}
                onChange={(e) => setSessions(e.target.value)}
                className="w-24"
                placeholder="Sessions"
                data-testid="input-sessions"
              />
              <Button onClick={startTraining} data-testid="button-start-training">
                <Play className="w-4 h-4 mr-2" />
                Start Training
              </Button>
            </>
          ) : (
            <Button variant="destructive" onClick={stopTraining} data-testid="button-stop-training">
              <Square className="w-4 h-4 mr-2" />
              Stop
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-3 space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Progress</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span>Session</span>
                  <span>{state.session} / {maxSessions}</span>
                </div>
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-primary transition-all"
                    style={{ width: `${(state.session / maxSessions) * 100}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span>Generation</span>
                  <span>{state.generation} / {state.generationsPerSession || 30}</span>
                </div>
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-green-500 transition-all"
                    style={{ width: `${(state.generation / (state.generationsPerSession || 30)) * 100}%` }}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Metrics</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-2xl font-bold text-green-500">
                    {(state.fitness * 100).toFixed(1)}%
                  </div>
                  <div className="text-xs text-muted-foreground">Current Fitness</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-yellow-500">
                    {(state.bestFitness * 100).toFixed(1)}%
                  </div>
                  <div className="text-xs text-muted-foreground">Best Fitness</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-blue-500">
                    {state.cacheSize}
                  </div>
                  <div className="text-xs text-muted-foreground">Cache Entries</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-purple-500">
                    {runtime}m
                  </div>
                  <div className="text-xs text-muted-foreground">Runtime</div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground flex items-center gap-2">
                <Activity className="w-4 h-4" />
                Neurons: {state.neuronsActive}/{state.totalNeurons}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-11 gap-1">
                {Array.from({ length: state.totalNeurons }).map((_, i) => (
                  <div
                    key={i}
                    className={`w-3 h-3 rounded-sm transition-all ${
                      i < state.neuronsActive 
                        ? 'bg-green-500 shadow-sm shadow-green-500/50' 
                        : 'bg-muted'
                    }`}
                  />
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="col-span-6">
          <Card className="h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Fitness Over Time</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-48 flex items-end gap-0.5">
                {fitnessHistory.length === 0 ? (
                  <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                    Waiting for training data...
                  </div>
                ) : (
                  fitnessHistory.map((f, i) => (
                    <div
                      key={i}
                      className="flex-1 bg-gradient-to-t from-green-600 to-green-400 rounded-t transition-all"
                      style={{ height: `${f * 100}%`, minWidth: '2px' }}
                    />
                  ))
                )}
              </div>
              <div className="flex justify-between text-xs text-muted-foreground mt-2">
                <span>0%</span>
                <span>50%</span>
                <span>100%</span>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="col-span-3">
          <Card className="h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Pool Activations</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {Object.entries(state.poolActivations).length === 0 ? (
                <div className="text-muted-foreground text-sm">No data yet...</div>
              ) : (
                Object.entries(state.poolActivations).map(([pool, data]) => (
                  <div key={pool}>
                    <div className="flex justify-between text-sm mb-1">
                      <span style={{ color: POOL_COLORS[pool] }}>{pool}</span>
                      <span>{data.active}/{data.total}</span>
                    </div>
                    <div className="h-3 bg-muted rounded-full overflow-hidden flex gap-0.5 p-0.5">
                      {Array.from({ length: data.total }).map((_, i) => (
                        <div
                          key={i}
                          className="flex-1 rounded-full transition-all"
                          style={{ 
                            backgroundColor: i < data.active 
                              ? POOL_COLORS[pool] 
                              : 'transparent',
                            boxShadow: i < data.active 
                              ? `0 0 8px ${POOL_COLORS[pool]}` 
                              : 'none'
                          }}
                        />
                      ))}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        <div className="col-span-12">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Training Log</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-32 overflow-y-auto font-mono text-xs bg-muted/50 rounded p-3 space-y-1">
                {state.recentLogs.length === 0 ? (
                  <div className="text-muted-foreground">No logs yet...</div>
                ) : (
                  state.recentLogs.map((log, i) => (
                    <div key={i} className="text-muted-foreground">
                      {log}
                    </div>
                  ))
                )}
                <div ref={logsEndRef} />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
