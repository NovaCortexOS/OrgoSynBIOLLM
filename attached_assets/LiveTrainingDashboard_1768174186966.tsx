import React, { useState, useEffect, useRef } from 'react';

/**
 * LIVE TRAINING DASHBOARD
 * =======================
 * 
 * Real-time visualization of BioLLM training.
 * Connects via Server-Sent Events for live updates.
 */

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
}

const POOL_COLORS: Record<string, string> = {
  SENSORY: '#22c55e',     // green
  CRITIC: '#ef4444',      // red
  INTEGRATOR: '#3b82f6',  // blue
  VALIDATOR: '#a855f7',   // purple
  MEMORY: '#f59e0b',      // amber
  RELAY: '#06b6d4',       // cyan
  OUTPUT: '#ec4899'       // pink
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
    corpusId: 0
  });
  
  const [fitnessHistory, setFitnessHistory] = useState<number[]>([]);
  const [corpusId, setCorpusId] = useState(20);
  const [sessions, setSessions] = useState(100);
  const eventSourceRef = useRef<EventSource | null>(null);
  const logsEndRef = useRef<HTMLDivElement>(null);

  // Connect to SSE
  useEffect(() => {
    const eventSource = new EventSource('/api/biollm/training/live');
    eventSourceRef.current = eventSource;
    
    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data) as TrainingState;
      setState(data);
      
      // Track fitness history for chart
      if (data.fitness > 0) {
        setFitnessHistory(prev => [...prev.slice(-100), data.fitness]);
      }
    };
    
    eventSource.onerror = () => {
      console.error('SSE connection error');
    };
    
    return () => eventSource.close();
  }, []);

  // Auto-scroll logs
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state.recentLogs]);

  const startTraining = async () => {
    await fetch('/api/biollm/training/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ corpusId, sessions, generations: 30 })
    });
    setFitnessHistory([]);
  };

  const stopTraining = async () => {
    await fetch('/api/biollm/training/stop', { method: 'POST' });
  };

  const runtime = state.startTime 
    ? Math.floor((Date.now() - state.startTime) / 1000 / 60) 
    : 0;

  return (
    <div className="min-h-screen bg-gray-900 text-white p-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold flex items-center gap-3">
          <span className="text-3xl">🧠</span>
          BioLLM Live Training
          {state.running && (
            <span className="flex items-center gap-2 text-green-400 text-sm font-normal">
              <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
              TRAINING
            </span>
          )}
        </h1>
        
        <div className="flex gap-3">
          {!state.running ? (
            <>
              <select 
                value={corpusId}
                onChange={(e) => setCorpusId(Number(e.target.value))}
                className="bg-gray-800 border border-gray-700 rounded px-3 py-2"
              >
                <option value={20}>Corpus 20 (3,225 turns)</option>
                <option value={1}>Corpus 1</option>
                <option value={2}>Corpus 2</option>
                <option value={3}>Corpus 3</option>
              </select>
              <input
                type="number"
                value={sessions}
                onChange={(e) => setSessions(Number(e.target.value))}
                className="bg-gray-800 border border-gray-700 rounded px-3 py-2 w-24"
                placeholder="Sessions"
              />
              <button
                onClick={startTraining}
                className="bg-green-600 hover:bg-green-700 px-6 py-2 rounded font-semibold"
              >
                ▶ Start Training
              </button>
            </>
          ) : (
            <button
              onClick={stopTraining}
              className="bg-red-600 hover:bg-red-700 px-6 py-2 rounded font-semibold"
            >
              ⬛ Stop
            </button>
          )}
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-12 gap-6">
        
        {/* Left Column - Stats */}
        <div className="col-span-3 space-y-4">
          
          {/* Progress Card */}
          <div className="bg-gray-800 rounded-xl p-4">
            <h3 className="text-gray-400 text-sm mb-3">Progress</h3>
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span>Session</span>
                  <span>{state.session} / {sessions}</span>
                </div>
                <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-blue-500 transition-all"
                    style={{ width: `${(state.session / sessions) * 100}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span>Generation</span>
                  <span>{state.generation} / 30</span>
                </div>
                <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-green-500 transition-all"
                    style={{ width: `${(state.generation / 30) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Metrics Card */}
          <div className="bg-gray-800 rounded-xl p-4">
            <h3 className="text-gray-400 text-sm mb-3">Metrics</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-2xl font-bold text-green-400">
                  {(state.fitness * 100).toFixed(1)}%
                </div>
                <div className="text-xs text-gray-500">Current Fitness</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-yellow-400">
                  {(state.bestFitness * 100).toFixed(1)}%
                </div>
                <div className="text-xs text-gray-500">Best Fitness</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-blue-400">
                  {state.cacheSize}
                </div>
                <div className="text-xs text-gray-500">Cache Entries</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-purple-400">
                  {runtime}m
                </div>
                <div className="text-xs text-gray-500">Runtime</div>
              </div>
            </div>
          </div>

          {/* Neurons Card */}
          <div className="bg-gray-800 rounded-xl p-4">
            <h3 className="text-gray-400 text-sm mb-3">
              Neurons Active: {state.neuronsActive}/{state.totalNeurons}
            </h3>
            <div className="grid grid-cols-11 gap-1">
              {Array.from({ length: state.totalNeurons }).map((_, i) => (
                <div
                  key={i}
                  className={`w-4 h-4 rounded-sm transition-all ${
                    i < state.neuronsActive 
                      ? 'bg-green-500 shadow-lg shadow-green-500/50' 
                      : 'bg-gray-700'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Center Column - Fitness Chart */}
        <div className="col-span-6">
          <div className="bg-gray-800 rounded-xl p-4 h-full">
            <h3 className="text-gray-400 text-sm mb-3">Fitness Over Time</h3>
            <div className="h-48 flex items-end gap-0.5">
              {fitnessHistory.length === 0 ? (
                <div className="w-full h-full flex items-center justify-center text-gray-600">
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
            <div className="flex justify-between text-xs text-gray-500 mt-2">
              <span>0%</span>
              <span>50%</span>
              <span>100%</span>
            </div>
          </div>
        </div>

        {/* Right Column - Pool Activations */}
        <div className="col-span-3">
          <div className="bg-gray-800 rounded-xl p-4">
            <h3 className="text-gray-400 text-sm mb-3">Pool Activations</h3>
            <div className="space-y-3">
              {Object.entries(state.poolActivations).map(([pool, data]) => (
                <div key={pool}>
                  <div className="flex justify-between text-sm mb-1">
                    <span style={{ color: POOL_COLORS[pool] }}>{pool}</span>
                    <span>{data.active}/{data.total}</span>
                  </div>
                  <div className="h-3 bg-gray-700 rounded-full overflow-hidden flex gap-0.5 p-0.5">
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
              ))}
            </div>
          </div>
        </div>

        {/* Full Width - Logs */}
        <div className="col-span-12">
          <div className="bg-gray-800 rounded-xl p-4">
            <h3 className="text-gray-400 text-sm mb-3">Training Log</h3>
            <div className="h-32 overflow-y-auto font-mono text-xs bg-gray-900 rounded p-3 space-y-1">
              {state.recentLogs.length === 0 ? (
                <div className="text-gray-600">No logs yet...</div>
              ) : (
                state.recentLogs.map((log, i) => (
                  <div key={i} className="text-gray-400">
                    {log}
                  </div>
                ))
              )}
              <div ref={logsEndRef} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
