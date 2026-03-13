import { useState, useRef, useCallback, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { ManifoldCanvas, ManifoldCanvasRef } from '@/components/ManifoldCanvas';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { TrainingPanel } from '@/components/TrainingPanel';
import { ConstitutionalTrainingPanel } from '@/components/ConstitutionalTrainingPanel';
import { MetabolicStatus } from '@/components/MetabolicStatus';
import { CubeControls } from '@/components/CubeControls';
import AutonomousTrainingDashboard from '@/components/AutonomousTrainingDashboard';
import { apiRequest } from '@/lib/queryClient';

interface MetabolicStateResponse {
  state: 'AWAKE' | 'DROWSY' | 'SLEEPING' | 'DEEP_SLEEP';
  atp: number;
  maxAtp: number;
  potentialEnergy: number;
  ticksSinceWake: number;
  circadianPhase: number;
  atpDebt: number;
  criticDensity: number;
  ingestionBufferCount: number;
  dreamQueueCount: number;
  pressure: {
    total: number;
    circadian: number;
    metabolic: number;
    critic: number;
    dominant: string;
  };
}

export default function ManifoldPage() {
  const [lastResponse, setLastResponse] = useState<string | null>(null);
  const canvasRef = useRef<ManifoldCanvasRef>(null);

  const { data: metabolicState, refetch: refetchMetabolism } = useQuery<MetabolicStateResponse>({
    queryKey: ['/api/metabolism/state'],
    refetchInterval: 2000
  });

  const sleepMutation = useMutation({
    mutationFn: async (type: 'LIGHT' | 'DEEP') => {
      return apiRequest('POST', '/api/metabolism/sleep', { type });
    },
    onSuccess: () => {
      refetchMetabolism();
    }
  });

  const handleQuery = (response: string) => {
    setLastResponse(response);
    refetchMetabolism();
  };

  const handleTrajectoryStep = useCallback((update: any) => {
    if (canvasRef.current) {
      canvasRef.current.handleTrajectoryStep(update);
    }
  }, []);

  const handleForceSleep = useCallback((type: 'LIGHT' | 'DEEP') => {
    sleepMutation.mutate(type);
  }, [sleepMutation]);

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#0a0a0f]" data-testid="page-manifold">
      <header className="sticky top-0 z-50 flex items-center justify-between px-4 py-2 border-b border-white/10 backdrop-blur-md bg-black/80" data-testid="header-manifold">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-display font-semibold text-foreground">BioLLM Manifold</h1>
          <Badge variant="outline" className="text-xs font-mono" data-testid="badge-version">v5.0</Badge>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground font-mono">
          <span>Observer Mode</span>
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
        </div>
      </header>

      <main className="flex-1 flex gap-4 p-4" data-testid="main-manifold">
        {/* LEFT: Cube Navigation Controller - Physical 18-button grid */}
        <div className="w-72 flex-shrink-0 space-y-3" data-testid="panel-cube-nav">
          <CubeControls onPositionChange={(coords) => {
            if (canvasRef.current) {
              canvasRef.current.handleTrajectoryStep({
                position: coords,
                tick: Date.now()
              });
            }
          }} />
          
          {lastResponse && (
            <Card className="backdrop-blur-md bg-black/60 border-cyan-500/30 p-4" data-testid="card-response">
              <div className="text-xs text-cyan-400 font-mono mb-1">Adam's Response</div>
              <p className="text-sm text-foreground">{lastResponse}</p>
            </Card>
          )}
        </div>
        
        {/* CENTER: Canvas */}
        <div className="flex-1 relative min-h-[500px]">
          <ManifoldCanvas ref={canvasRef} onQuery={handleQuery} className="absolute inset-0" />
        </div>
        
        {/* Right side panels */}
        <div className="w-80 flex-shrink-0 space-y-3 overflow-y-auto max-h-[calc(100vh-5rem)]" data-testid="panel-right">
          
          {/* Autonomous Training Dashboard - Primary v1.2 training UI */}
          <AutonomousTrainingDashboard />
          
          {/* Metabolic Status */}
          {metabolicState && (
            <MetabolicStatus
              atp={metabolicState.atp}
              maxAtp={metabolicState.maxAtp}
              potentialEnergy={metabolicState.potentialEnergy}
              sleepPressure={metabolicState.pressure.total}
              circadian={metabolicState.pressure.circadian}
              metabolic={metabolicState.pressure.metabolic}
              critic={metabolicState.pressure.critic}
              state={metabolicState.state}
              ticksSinceWake={metabolicState.ticksSinceWake}
              ingestionBufferCount={metabolicState.ingestionBufferCount}
              onForceSleep={handleForceSleep}
            />
          )}
          
          {/* Constitutional Training Panel */}
          <ConstitutionalTrainingPanel onTrajectoryStep={handleTrajectoryStep} />
          
          {/* Legacy Training Panel */}
          <TrainingPanel onTrajectoryStep={handleTrajectoryStep} />
        </div>
      </main>
    </div>
  );
}
