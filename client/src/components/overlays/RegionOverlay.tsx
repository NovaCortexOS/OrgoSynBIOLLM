import { useState, useEffect, useRef } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Slider } from '@/components/ui/slider';
import { useMotorCommands } from '@/hooks/useMotorCommands';
import type { SemanticRegion, PerceptPacket, GravityWell, WORMReceipt } from '@/pap/pap-types';
import { Search, Lock, Unlock, Plus, Minus, ChevronDown, ChevronUp, Zap, Shield, Upload, Moon, Sun, Activity, AlertTriangle, XCircle } from 'lucide-react';
import { checkCrystallizationEntitlement, clampATP } from '@/lib/l5-arbiter';
import { ThoughtStream, CognitiveHUD, SomaticHalo } from '@/components/emergence/ThoughtStream';
import { useDMNStream } from '@/hooks/useDMNStream';

interface RegionOverlayProps {
  region: SemanticRegion;
  percept: PerceptPacket;
}

export function RegionOverlay({ region, percept }: RegionOverlayProps) {
  return (
    <div 
      className="absolute bottom-20 left-1/2 -translate-x-1/2 w-96 max-w-[90vw]"
      data-testid={`overlay-${region.type.toLowerCase()}`}
    >
      <Card className="bg-black/80 backdrop-blur-md border-cyan-500/50 p-6 shadow-[0_0_20px_rgba(6,182,212,0.3)]">
        {region.type === 'METABOLISM' && <MetabolismOverlay percept={percept} />}
        {region.type === 'COGNITION' && <CognitionOverlay percept={percept} />}
        {region.type === 'CONSTITUTION' && <ConstitutionOverlay percept={percept} />}
        {region.type === 'MEMORY_HOT' && <MemoryHotOverlay percept={percept} />}
        {region.type === 'MEMORY_COLD' && <MemoryColdOverlay percept={percept} />}
        {region.type === 'CRYSTALLIZATION' && <CrystallizationOverlay percept={percept} />}
        {region.type === 'AUDIT' && <AuditOverlay percept={percept} />}
        {region.type === 'TELEMETRY' && <TelemetryOverlay percept={percept} />}
        {region.type === 'LORENZ' && <LorenzOverlay percept={percept} />}
        
        <div className="mt-4 text-[10px] text-cyan-900 text-center font-mono italic">
          Navigate away to dismiss
        </div>
      </Card>
    </div>
  );
}

function AtpCostIndicator({ cost, className = '' }: { cost: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-mono text-red-400 ${className}`}>
      <Zap className="w-3 h-3" />
      -{clampATP(cost)} ATP
    </span>
  );
}

interface QueryResultData {
  query: string;
  crystallizedOutput?: string | null;
  winningTower?: string | null;
  towersAligned: number;
  towerCount: number;
  snrMinimum?: number;
  phaseLockThreshold?: number;
  basinsLoaded?: boolean;
  atpCost?: number;
  decodeEvidence?: {
    cubeDistance: number;
    expressionRate: number;
    alignedCount: number;
    totalChars: number;
  };
  queryIntent?: string;
  topKTowers?: Array<{
    towerId: string;
    alignment: number;
    similarity: number;
    distance: number;
  }>;
  normalizedVariants?: string[];
  fallbackUsed?: boolean;
  fallbackReason?: string;
  routingStatus?: 'MATCH' | 'NO_MATCH' | 'PHATIC' | 'IDENTITY';
  
  // PAP MANIFOLD ENHANCEMENT: Query trace data for visualization
  queryTrace?: {
    queryCoordinates?: { u: number; v: number; w: number };
    winningTowerCoordinates?: { u: number; v: number; w: number };
    trajectory?: {
      basePosition: { u: number; v: number; w: number };
      jitteredPosition: { u: number; v: number; w: number };
      finalPosition: { u: number; v: number; w: number };
      orbitClass: string;
      closestApproach?: number;
      capturedBasinId?: string;
    };
    constitutional?: {
      sovereignty: {
        checked: boolean;
        violations: string[];
        constraintsApplied: string[];
      };
      trinity: {
        evidenceCount: number;
        riskLevel: string;
        forTGA1Review: boolean;
      };
      socratic: {
        challengeCount: number;
        challenges: string[];
      };
    };
    confidence?: number;
  };
}

function CognitionOutputPanel({ result, outputRef }: { result: QueryResultData; outputRef: React.RefObject<HTMLDivElement> }) {
  const [proofOpen, setProofOpen] = useState(false);
  const [showConstitutional, setShowConstitutional] = useState(false);
  
  const entitlement = checkCrystallizationEntitlement(result);
  const trace = result.queryTrace;
  
  return (
    <div 
      ref={outputRef}
      className="bg-black/90 border border-cyan-900/50 rounded p-3 font-mono text-xs max-h-80 overflow-y-auto"
      data-testid="output-terminal"
    >
      <div className="text-cyan-600 mb-2">
        &gt; "{result.query}"
      </div>
      
      {/* PAP MANIFOLD: Semantic Coordinates Display */}
      {trace?.queryCoordinates && (
        <div className="bg-indigo-950/50 border border-indigo-500/30 rounded p-2 mb-3">
          <div className="flex items-center justify-between mb-1">
            <span className="text-indigo-400 text-[10px] font-bold">SEMANTIC COORDINATES</span>
            <span className={`text-[10px] px-1 rounded ${
              trace.trajectory?.orbitClass === 'CAPTURE' ? 'bg-green-900 text-green-400' :
              trace.trajectory?.orbitClass === 'ESCAPE' ? 'bg-red-900 text-red-400' :
              'bg-yellow-900 text-yellow-400'
            }`}>
              {trace.trajectory?.orbitClass || 'NAVIGATING'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-[11px] mb-2">
            <div className="text-center">
              <div className="text-indigo-300">U</div>
              <div className="text-white font-bold">{trace.queryCoordinates.u.toFixed(1)}</div>
            </div>
            <div className="text-center">
              <div className="text-indigo-300">V</div>
              <div className="text-white font-bold">{trace.queryCoordinates.v.toFixed(1)}</div>
            </div>
            <div className="text-center">
              <div className="text-indigo-300">W</div>
              <div className="text-white font-bold">{trace.queryCoordinates.w.toFixed(1)}</div>
            </div>
          </div>
          {trace.trajectory?.capturedBasinId && (
            <div className="text-[10px] text-green-400">
              → Basin: {trace.trajectory.capturedBasinId}
            </div>
          )}
          {trace.trajectory?.closestApproach !== undefined && trace.trajectory.orbitClass === 'ESCAPE' && (
            <div className="text-[10px] text-red-400">
              Closest approach: {trace.trajectory.closestApproach.toFixed(2)}
            </div>
          )}
        </div>
      )}
      
      {/* Constitutional Processing Toggle */}
      {trace?.constitutional && (
        <div className="mb-2">
          <button 
            onClick={() => setShowConstitutional(!showConstitutional)}
            className="text-[10px] text-amber-400 hover:text-amber-300 flex items-center gap-1"
          >
            {showConstitutional ? '▼' : '▶'} Constitutional Processing
            <span className="text-amber-600">
              ({trace.constitutional.trinity.evidenceCount} evidence, {trace.constitutional.socratic.challengeCount} challenges)
            </span>
          </button>
          {showConstitutional && (
            <div className="bg-amber-950/30 border border-amber-700/30 rounded p-2 mt-1 text-[10px]">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="text-amber-400 font-bold mb-1">Trinity</div>
                  <div className="text-white">Evidence: {trace.constitutional.trinity.evidenceCount}</div>
                  <div className="text-white">Risk: {trace.constitutional.trinity.riskLevel}</div>
                  <div className={trace.constitutional.trinity.forTGA1Review ? 'text-yellow-400' : 'text-green-400'}>
                    TGA1 Review: {trace.constitutional.trinity.forTGA1Review ? 'REQUIRED' : 'NO'}
                  </div>
                </div>
                <div>
                  <div className="text-amber-400 font-bold mb-1">Sovereignty</div>
                  <div className={trace.constitutional.sovereignty.violations.length > 0 ? 'text-red-400' : 'text-green-400'}>
                    Violations: {trace.constitutional.sovereignty.violations.length}
                  </div>
                  <div className="text-amber-400 font-bold mb-1 mt-2">Socratic</div>
                  <div className="text-white">Challenges: {trace.constitutional.socratic.challengeCount}</div>
                </div>
              </div>
              {trace.constitutional.socratic.challenges.length > 0 && (
                <div className="mt-2 border-t border-amber-700/30 pt-2">
                  <div className="text-amber-400 font-bold mb-1">Premise Challenges:</div>
                  {trace.constitutional.socratic.challenges.slice(0, 3).map((c, i) => (
                    <div key={i} className="text-amber-200 text-[9px]">• {c}</div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
      
      {entitlement.entitled ? (
        <>
          <div className="text-green-500 font-bold mb-1">CRYSTALLIZED OUTPUT:</div>
          <div className="text-green-300 mb-3 whitespace-pre-wrap font-mono">
            {result.crystallizedOutput}
          </div>
          
          {result.decodeEvidence && (
            <div className="bg-cyan-950/50 p-2 rounded mb-2">
              <div className="text-cyan-400 text-[10px] mb-1">CUBE CRYSTALLIZATION</div>
              <div className="flex gap-4 text-[11px]">
                <div>
                  <span className="text-cyan-600">Distance:</span>{' '}
                  <span className={result.decodeEvidence.cubeDistance < 5 ? 'text-green-400' : result.decodeEvidence.cubeDistance < 15 ? 'text-yellow-400' : 'text-red-400'}>
                    {result.decodeEvidence.cubeDistance.toFixed(1)}
                  </span>
                </div>
                <div>
                  <span className="text-cyan-600">Clarity:</span>{' '}
                  <span className={result.decodeEvidence.expressionRate > 0.8 ? 'text-green-400' : result.decodeEvidence.expressionRate > 0.4 ? 'text-yellow-400' : 'text-red-400'}>
                    {(result.decodeEvidence.expressionRate * 100).toFixed(0)}%
                  </span>
                </div>
                <div>
                  <span className="text-cyan-600">Aligned:</span>{' '}
                  <span className="text-white">
                    {result.decodeEvidence.alignedCount}/{result.decodeEvidence.totalChars}
                  </span>
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        <NoMatchCard entitlement={entitlement} result={result} />
      )}
      
      <ProofDrawer 
        result={result} 
        entitlement={entitlement}
        isOpen={proofOpen} 
        onToggle={() => setProofOpen(!proofOpen)} 
      />
    </div>
  );
}

function NoMatchCard({ entitlement, result }: { entitlement: { reason: string; suggestions?: string[] }; result: QueryResultData }) {
  return (
    <div className="bg-red-950/50 border border-red-500/50 rounded p-3 mb-3" data-testid="card-no-match">
      <div className="flex items-center gap-2 text-red-400 font-bold mb-2">
        <XCircle className="w-4 h-4" />
        NO ENTITLED TOWER MATCHED
      </div>
      <div className="text-red-300 text-[11px] mb-2">
        {entitlement.reason}
      </div>
      <div className="grid grid-cols-2 gap-2 text-[10px] text-white/70 mb-2">
        <div>towersAligned: <span className="text-red-400">{result.towersAligned}</span></div>
        <div>winningTower: <span className="text-yellow-400">{result.winningTower || 'none'}</span></div>
      </div>
      {entitlement.suggestions && entitlement.suggestions.length > 0 && (
        <div className="border-t border-red-900/50 pt-2 mt-2">
          <div className="text-yellow-500 text-[10px] mb-1">Did you mean:</div>
          {entitlement.suggestions.map((suggestion, i) => (
            <div key={i} className="text-cyan-400 text-[11px] italic">"{suggestion}"</div>
          ))}
        </div>
      )}
    </div>
  );
}

function ProofDrawer({ 
  result, 
  entitlement, 
  isOpen, 
  onToggle 
}: { 
  result: QueryResultData; 
  entitlement: { entitled: boolean; reason: string; displayMode: string };
  isOpen: boolean; 
  onToggle: () => void;
}) {
  return (
    <div className="border-t border-cyan-900/30 pt-2 mt-2">
      <button 
        onClick={onToggle}
        className="flex items-center gap-1 text-cyan-600 hover:text-cyan-400 transition-colors w-full text-left"
        data-testid="button-toggle-proof"
      >
        {isOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        <span className="text-[10px]">Query Trace (Proof)</span>
        {!entitlement.entitled && (
          <span className="ml-auto text-[9px] text-yellow-500">NOT ENTITLED</span>
        )}
      </button>
      
      {isOpen && (
        <div className="mt-2 space-y-2 text-[10px]">
          <div>
            <div className="text-cyan-700">Raw Query:</div>
            <div className="text-white ml-2">"{result.query}"</div>
          </div>
          
          {result.normalizedVariants && result.normalizedVariants.length > 0 && (
            <div>
              <div className="text-cyan-700">Normalized Variants:</div>
              {result.normalizedVariants.map((v, i) => (
                <div key={i} className="text-cyan-400 ml-2">"{v}"</div>
              ))}
            </div>
          )}
          
          <div>
            <div className="text-cyan-700">Intent:</div>
            <div className="text-yellow-400 ml-2">{result.queryIntent || 'UNKNOWN'}</div>
          </div>
          
          {result.topKTowers && result.topKTowers.length > 0 && (
            <div>
              <div className="text-cyan-700">Top-10 Candidates:</div>
              <div className="ml-2 max-h-24 overflow-y-auto">
                {result.topKTowers.slice(0, 10).map((t, i) => (
                  <div key={i} className="flex gap-2 text-[9px]">
                    <span className="text-white/50">{i + 1}.</span>
                    <span className="text-white truncate max-w-[100px]">{t.towerId}</span>
                    <span className="text-green-400">{(t.alignment * 100).toFixed(0)}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          
          <div>
            <div className="text-cyan-700">Winner + Reason:</div>
            <div className="ml-2">
              <span className={entitlement.entitled ? 'text-green-400' : 'text-red-400'}>
                {result.winningTower || 'none'}
              </span>
              <span className="text-white/50 ml-2">({entitlement.displayMode})</span>
            </div>
          </div>
          
          <div className="text-cyan-500 space-y-0.5">
            <div>├─ towersAligned: <span className="text-white">{result.towersAligned}</span></div>
            <div>├─ towerCount: <span className="text-white">{result.towerCount}</span></div>
            <div>├─ SNR threshold: <span className="text-white">{result.snrMinimum}</span></div>
            <div>├─ phaseLock: <span className="text-white">{result.phaseLockThreshold}</span></div>
            <div>└─ basinsLoaded: <span className={result.basinsLoaded ? 'text-green-400' : 'text-red-400'}>{result.basinsLoaded ? 'true' : 'false'}</span></div>
          </div>
        </div>
      )}
    </div>
  );
}

function MetabolismOverlay({ percept }: { percept: PerceptPacket }) {
  const { telemetry } = percept;
  const { lastAtpCost, setMetabolicMode: emitMetabolicMode, isPending } = useMotorCommands();
  const [showDeduction, setShowDeduction] = useState(false);
  const [metabolicMode, setMetabolicMode] = useState<'ACTIVE' | 'REST' | 'DEEP'>('ACTIVE');
  const prevAtpRef = useRef(telemetry.atp);
  
  useEffect(() => {
    if (lastAtpCost && lastAtpCost > 0) {
      setShowDeduction(true);
      const timer = setTimeout(() => setShowDeduction(false), 1500);
      return () => clearTimeout(timer);
    }
  }, [lastAtpCost]);
  
  const atpDelta = telemetry.atp - prevAtpRef.current;
  useEffect(() => {
    prevAtpRef.current = telemetry.atp;
  }, [telemetry.atp]);
  
  const handleModeChange = async (mode: 'ACTIVE' | 'REST' | 'DEEP') => {
    setMetabolicMode(mode);
    await emitMetabolicMode(mode);
  };
  
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-red-400 text-lg">ATP</span>
          <span className="text-white/80 font-mono text-lg">{Math.round(telemetry.atp * 100)}%</span>
        </div>
        {showDeduction && lastAtpCost && (
          <span className="text-red-400 font-mono text-sm animate-pulse">
            -{lastAtpCost.toFixed(2)}
          </span>
        )}
      </div>
      
      <div className="relative">
        <Progress value={telemetry.atp * 100} className="h-3 bg-white/10" />
        {atpDelta < 0 && (
          <div 
            className="absolute top-0 h-3 bg-red-500/50 transition-all duration-300"
            style={{ 
              width: `${Math.abs(atpDelta) * 100}%`,
              left: `${telemetry.atp * 100}%`
            }}
          />
        )}
      </div>
      
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-white/60 text-xs">Metabolic Mode</span>
          <AtpCostIndicator cost={1} />
        </div>
        <div className="flex items-center justify-center gap-2">
          <Button
            size="sm"
            variant={metabolicMode === 'ACTIVE' ? 'default' : 'outline'}
            onClick={() => handleModeChange('ACTIVE')}
            disabled={isPending}
            className="text-xs"
            data-testid="button-mode-active"
          >
            <Activity className="w-3 h-3 mr-1" />
            Active
          </Button>
          <Button
            size="sm"
            variant={metabolicMode === 'REST' ? 'default' : 'outline'}
            onClick={() => handleModeChange('REST')}
            disabled={isPending}
            className="text-xs"
            data-testid="button-mode-rest"
          >
            <Sun className="w-3 h-3 mr-1" />
            Rest
          </Button>
          <Button
            size="sm"
            variant={metabolicMode === 'DEEP' ? 'default' : 'outline'}
            onClick={() => handleModeChange('DEEP')}
            disabled={isPending}
            className="text-xs"
            data-testid="button-mode-deep"
          >
            <Moon className="w-3 h-3 mr-1" />
            Deep
          </Button>
        </div>
      </div>
      
      <div className="grid grid-cols-2 gap-2 text-xs font-mono">
        <div className="text-white/60">Stress</div>
        <div className="text-orange-400">{(telemetry.stress * 100).toFixed(1)}%</div>
        
        <div className="text-white/60">Coherence</div>
        <div className="text-cyan-400">{(telemetry.coherence * 100).toFixed(1)}%</div>
        
        <div className="text-white/60">Heartbeat</div>
        <div className="text-pink-400">{telemetry.heartbeatBPM.toFixed(0)} BPM</div>
        
        <div className="text-white/60">Regen Rate</div>
        <div className="text-green-400">{telemetry.atpRegenRate.toFixed(2)}/s</div>
      </div>
      
      <div className="text-center text-sm text-white/40">
        Lorenz: ({telemetry.lorenzState.x.toFixed(1)}, {telemetry.lorenzState.y.toFixed(1)}, {telemetry.lorenzState.z.toFixed(1)})
      </div>
    </div>
  );
}

// Chat message type for history
interface ChatMessage {
  id: string;
  type: 'user' | 'system';
  content: string;
  timestamp: number;
  queryResult?: QueryResultData;
}

function CognitionOverlay({ percept }: { percept: PerceptPacket }) {
  const [query, setQuery] = useState('');
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const { submitQuery, isPending, lastQueryResult } = useMotorCommands();
  const inputRef = useRef<HTMLInputElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const lastProcessedResultRef = useRef<string | null>(null);
  
  // DMN (Default Mode Network) - Organism's internal monologue
  const { thoughts, somaticState, setProcessing } = useDMNStream();

  // ALL hooks must be before any returns
  const { phaseLock, currentQuery } = percept;
  
  // Track processing state for DMN
  useEffect(() => {
    setProcessing(isPending);
  }, [isPending, setProcessing]);
  
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Add system response to chat when we get a result
  useEffect(() => {
    if (lastQueryResult && lastQueryResult.query) {
      const resultId = `${lastQueryResult.query}-${lastQueryResult.crystallizedOutput || ''}-${Date.now()}`;
      // Check if this is a new result (not already in chat)
      const alreadyExists = chatHistory.some(
        msg => msg.type === 'system' && msg.queryResult?.query === lastQueryResult.query && 
               msg.queryResult?.crystallizedOutput === lastQueryResult.crystallizedOutput
      );
      if (!alreadyExists && lastProcessedResultRef.current !== lastQueryResult.query) {
        lastProcessedResultRef.current = lastQueryResult.query;
        setChatHistory(prev => [...prev, {
          id: `sys-${Date.now()}`,
          type: 'system',
          content: lastQueryResult.crystallizedOutput || 'Processing complete.',
          timestamp: Date.now(),
          queryResult: lastQueryResult,
        }]);
      }
    }
  }, [lastQueryResult, chatHistory]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [chatHistory]);

  if (!percept) return null;
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      // Add user message to chat
      setChatHistory(prev => [...prev, {
        id: `user-${Date.now()}`,
        type: 'user',
        content: query.trim(),
        timestamp: Date.now(),
      }]);
      const q = query.trim();
      setQuery('');
      await submitQuery(q);
    }
  };
  
  // Get somatic state from percept if available (for HUD display)
  const stress = somaticState?.stress ?? percept.telemetry.stress ?? 0.2;
  const coherence = somaticState?.coherence ?? percept.telemetry.coherence ?? 0.5;
  const entropy = somaticState?.entropy ?? 0.3;
  
  return (
    <SomaticHalo stress={stress} coherence={coherence} entropy={entropy} isProcessing={isPending}>
    <div className="flex flex-col h-full max-h-[600px] relative">
      {/* Cognitive HUD - Shows somatic metrics */}
      {somaticState && (
        <CognitiveHUD
          coherence={somaticState.coherence}
          stress={somaticState.stress}
          entropy={somaticState.entropy}
          cognitiveLoad={somaticState.cognitiveLoad}
          dominantTopic={somaticState.dominantTopic}
          activeTowerCount={somaticState.activeTowerCount}
          candidateCount={somaticState.candidateCount}
          autonomicAction={percept.sx1Action ?? null}
          winner={somaticState.winner}
        />
      )}
      
      <h2 className="text-cyan-400 font-mono text-xl flex items-center gap-2 mb-3">
        <span className="w-2 h-2 bg-cyan-400 rounded-full animate-pulse" />
        COGNITION
      </h2>
      
      {/* DMN Thought Stream - Continuous cognition visible at top */}
      <div className="relative h-24 mb-2 overflow-hidden rounded border border-cyan-900/30 bg-black/40">
        <ThoughtStream dmnStream={thoughts} isProcessingQuery={isPending} maxThoughts={6} />
        <div className="absolute bottom-1 left-2 text-[9px] text-cyan-700/50 font-mono">
          DMN ACTIVE
        </div>
      </div>
      
      {/* Status bar - compact */}
      <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs mb-3 pb-2 border-b border-cyan-900/30 relative z-10">
        <span className={currentQuery.processingState !== 'IDLE' ? 'text-yellow-400' : 'text-cyan-600'}>
          {currentQuery.processingState}
        </span>
        <span className={phaseLock.active ? 'text-green-400' : 'text-red-400'}>
          {phaseLock.active ? 'LOCKED' : 'SEARCHING'}
        </span>
        <span className="text-cyan-500">{percept.towerGrid.activeTowers}/{percept.towerGrid.totalTowers} towers</span>
        <span className="text-cyan-500">SNR: {percept.telemetry.globalSNR.toFixed(2)}</span>
      </div>

      {/* Chat container */}
      <div 
        ref={chatContainerRef}
        className="flex-1 overflow-y-auto space-y-3 mb-3 min-h-[200px] max-h-[350px] pr-2 relative z-10"
      >
        {chatHistory.length === 0 && (
          <div className="text-cyan-700/50 text-sm text-center py-8 font-mono">
            Type a message to begin conversation...
          </div>
        )}
        
        {chatHistory.map((msg) => (
          <div 
            key={msg.id}
            className={`flex ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div 
              className={`max-w-[85%] rounded-lg p-3 ${
                msg.type === 'user' 
                  ? 'bg-cyan-900/60 border border-cyan-700/50 text-cyan-100' 
                  : 'bg-gray-900/80 border border-gray-700/50 text-gray-100'
              }`}
            >
              {/* Message header */}
              <div className={`text-[10px] mb-1 ${msg.type === 'user' ? 'text-cyan-500' : 'text-green-500'}`}>
                {msg.type === 'user' ? 'YOU' : 'NOVA'}
                <span className="text-gray-600 ml-2">
                  {new Date(msg.timestamp).toLocaleTimeString()}
                </span>
              </div>
              
              {/* Message content */}
              <div className="font-mono text-sm whitespace-pre-wrap">
                {msg.content}
              </div>
              
              {/* System message extra info */}
              {msg.type === 'system' && msg.queryResult?.queryTrace?.queryCoordinates && (
                <div className="mt-2 pt-2 border-t border-gray-700/50 text-[10px] text-gray-500">
                  <span className="text-indigo-400">Coords:</span>{' '}
                  ({msg.queryResult.queryTrace.queryCoordinates.u.toFixed(0)}, 
                  {msg.queryResult.queryTrace.queryCoordinates.v.toFixed(0)}, 
                  {msg.queryResult.queryTrace.queryCoordinates.w.toFixed(0)})
                  {msg.queryResult.queryTrace.trajectory?.orbitClass && (
                    <span className={`ml-2 ${
                      msg.queryResult.queryTrace.trajectory.orbitClass === 'CAPTURE' ? 'text-green-500' : 'text-red-500'
                    }`}>
                      [{msg.queryResult.queryTrace.trajectory.orbitClass}]
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
        
        {/* Typing indicator when processing */}
        {isPending && (
          <div className="flex justify-start">
            <div className="bg-gray-900/60 border border-gray-700/50 rounded-lg p-3">
              <div className="text-[10px] text-green-500 mb-1">NOVA</div>
              <div className="flex items-center gap-1">
                <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}
      </div>
      
      {/* Input form at bottom */}
      <form onSubmit={handleSubmit} className="relative mt-auto z-10">
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Type your message..."
          disabled={isPending}
          className="w-full bg-black border border-cyan-800 p-3 pr-20 rounded-lg font-mono text-cyan-100 focus:outline-none focus:border-cyan-400 transition-colors"
          data-testid="input-query"
        />
        <button 
          type="submit"
          disabled={isPending || !query.trim()}
          className="absolute right-2 top-2 px-4 py-1.5 bg-cyan-700 hover:bg-cyan-600 text-white rounded text-sm transition-all disabled:opacity-50 disabled:bg-cyan-900"
          data-testid="button-submit-query"
        >
          Send
        </button>
      </form>
      
      {/* ATP cost indicator */}
      <div className="mt-2 text-right relative z-10">
        <AtpCostIndicator cost={lastQueryResult?.atpCost ?? 0} className="inline-block" />
      </div>
    </div>
    </SomaticHalo>
  );
}

function ConstitutionOverlay({ percept }: { percept: PerceptPacket }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [pulsePhase, setPulsePhase] = useState(0);
  const { balloonMemory, isPending } = useMotorCommands();
  
  const { telemetry } = percept;
  const isSovereign = telemetry.heartbeatBPM > 0 && telemetry.coherence > 0.3;
  
  useEffect(() => {
    const interval = setInterval(() => {
      setPulsePhase(p => (p + 1) % 60);
    }, 1000 / telemetry.heartbeatBPM * 60);
    return () => clearInterval(interval);
  }, [telemetry.heartbeatBPM]);
  
  const constitutionalBasins = percept.gravityWells.filter(w => w.denomination === 'CONSTITUTIONAL');
  const filteredBasins = constitutionalBasins.filter(b => 
    b.label.toLowerCase().includes(searchTerm.toLowerCase())
  );
  
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };
  
  const handleDragLeave = () => {
    setIsDragOver(false);
  };
  
  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    
    const files = Array.from(e.dataTransfer.files);
    const validFiles = files.filter(f => 
      f.name.endsWith('.txt') || f.name.endsWith('.json') || f.name.endsWith('.md')
    );
    
    if (validFiles.length === 0) {
      setUploadStatus('Only .txt, .json, .md files accepted');
      setTimeout(() => setUploadStatus(null), 3000);
      return;
    }
    
    for (const file of validFiles) {
      try {
        const content = await file.text();
        const serialNumber = `CORPUS-${Date.now().toString(36).toUpperCase()}`;
        await balloonMemory(serialNumber, content, 'KNOWLEDGE');
        setUploadStatus(`Injected: ${file.name}`);
      } catch (err) {
        setUploadStatus(`Failed: ${file.name}`);
      }
    }
    
    setTimeout(() => setUploadStatus(null), 3000);
  };
  
  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    
    for (const file of Array.from(files)) {
      try {
        const content = await file.text();
        const serialNumber = `CORPUS-${Date.now().toString(36).toUpperCase()}`;
        await balloonMemory(serialNumber, content, 'KNOWLEDGE');
        setUploadStatus(`Injected: ${file.name}`);
      } catch (err) {
        setUploadStatus(`Failed: ${file.name}`);
      }
    }
    
    setTimeout(() => setUploadStatus(null), 3000);
    e.target.value = '';
  };
  
  const heartScale = 1 + 0.2 * Math.sin(pulsePhase * Math.PI / 30);
  
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-yellow-400 text-lg">CONSTITUTION</span>
          <div 
            className={`w-3 h-3 rounded-full transition-transform ${isSovereign ? 'bg-green-400' : 'bg-red-400'}`}
            style={{ transform: isSovereign ? `scale(${heartScale})` : 'scale(1)' }}
            data-testid="indicator-tga1-heartbeat"
          />
          <span className={`text-xs font-mono ${isSovereign ? 'text-green-400' : 'text-red-400'}`}>
            TGA1
          </span>
        </div>
        <AtpCostIndicator cost={3} />
      </div>
      
      <div className="relative">
        <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
        <Input
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search sovereignty basins..."
          className="bg-black/50 border-white/20 text-white pl-8 text-sm"
          data-testid="input-search-constitution"
        />
      </div>
      
      <div className="text-sm text-white/60">
        Showing {filteredBasins.length} of {constitutionalBasins.length} basins
      </div>
      
      <div className="space-y-2 max-h-32 overflow-y-auto">
        {filteredBasins.map(basin => (
          <div key={basin.id} className="text-xs font-mono flex justify-between gap-2">
            <span className="text-white/80 truncate max-w-[60%]">{basin.label}</span>
            <span className="text-yellow-400">α={basin.depth.toFixed(1)} σ={basin.width.toFixed(0)}</span>
          </div>
        ))}
        {filteredBasins.length === 0 && (
          <div className="text-white/40 text-sm">
            {searchTerm ? 'No matching basins' : 'No constitutional basins formed'}
          </div>
        )}
      </div>
      
      <div 
        className={`relative text-center text-xs border border-dashed rounded p-3 cursor-pointer transition-colors ${
          isDragOver 
            ? 'border-yellow-400 bg-yellow-400/10 text-yellow-400' 
            : 'border-white/20 text-white/40 hover-elevate'
        } ${isPending ? 'opacity-50' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        data-testid="dropzone-corpus"
      >
        <input
          type="file"
          accept=".txt,.json,.md"
          multiple
          onChange={handleFileInput}
          className="absolute inset-0 opacity-0 cursor-pointer"
          disabled={isPending}
          data-testid="input-corpus-file"
        />
        <Upload className="w-4 h-4 mx-auto mb-1" />
        {uploadStatus ? (
          <span className="text-yellow-400">{uploadStatus}</span>
        ) : (
          <span>Drop .txt/.json/.md to train</span>
        )}
      </div>
    </div>
  );
}

function BasinControlItem({ basin, onModulate, onClamp, onCondense, isPending }: {
  basin: GravityWell;
  onModulate: (delta: number) => void;
  onClamp: (clamp: boolean) => void;
  onCondense: () => void;
  isPending: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [depthDelta, setDepthDelta] = useState(0);
  
  const handleApplyModulation = () => {
    onModulate(depthDelta);
    setDepthDelta(0);
  };
  
  return (
    <div className="border border-white/10 rounded p-2 space-y-2">
      <div 
        className="flex items-center justify-between gap-2 cursor-pointer"
        onClick={() => setExpanded(!expanded)}
        data-testid={`basin-item-${basin.id}`}
      >
        <span className="text-white/80 truncate max-w-[50%] text-xs font-mono">{basin.label}</span>
        <div className="flex items-center gap-2">
          <span className="text-orange-400 text-xs">×{basin.activationCount}</span>
          {expanded ? <ChevronUp className="w-3 h-3 text-white/40" /> : <ChevronDown className="w-3 h-3 text-white/40" />}
        </div>
      </div>
      
      {expanded && (
        <div className="space-y-2 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-white/60">Depth: {basin.depth.toFixed(1)}</span>
            <span className="text-white/60">Width: {basin.width.toFixed(0)}</span>
          </div>
          
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs text-white/60">
              <span>Bias Modulation</span>
              <span className={depthDelta >= 0 ? 'text-green-400' : 'text-red-400'}>
                {depthDelta >= 0 ? '+' : ''}{depthDelta.toFixed(1)}
              </span>
            </div>
            <Slider
              value={[depthDelta]}
              onValueChange={([val]) => setDepthDelta(val)}
              min={-5}
              max={5}
              step={0.5}
              className="w-full"
              data-testid={`slider-depth-${basin.id}`}
            />
          </div>
          
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1">
              <Button
                size="sm"
                variant="outline"
                onClick={handleApplyModulation}
                disabled={isPending || depthDelta === 0}
                className="text-xs"
                data-testid={`button-modulate-${basin.id}`}
              >
                <Plus className="w-3 h-3 mr-1" />
                Apply
              </Button>
              <AtpCostIndicator cost={2} />
            </div>
            
            <div className="flex items-center gap-1">
              <Button
                size="sm"
                variant="outline"
                onClick={() => onClamp(!basin.potentiated)}
                disabled={isPending}
                className="text-xs"
                data-testid={`button-clamp-${basin.id}`}
              >
                {basin.potentiated ? <Unlock className="w-3 h-3 mr-1" /> : <Lock className="w-3 h-3 mr-1" />}
                {basin.potentiated ? 'Unclamp' : 'Clamp'}
              </Button>
              <AtpCostIndicator cost={1} />
            </div>
            
            <div className="flex items-center gap-1">
              <Button
                size="sm"
                variant="outline"
                onClick={onCondense}
                disabled={isPending}
                className="text-xs"
                data-testid={`button-condense-${basin.id}`}
              >
                <Minus className="w-3 h-3 mr-1" />
                Archive
              </Button>
              <AtpCostIndicator cost={5} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MemoryHotOverlay({ percept }: { percept: PerceptPacket }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newMemoryContent, setNewMemoryContent] = useState('');
  const [newMemoryDenomination, setNewMemoryDenomination] = useState<'REFLEX' | 'KNOWLEDGE' | 'EPHEMERAL'>('KNOWLEDGE');
  const { modulateBias, clampBasin, condenseMemory, balloonMemory, isPending } = useMotorCommands();
  
  const hotBasins = percept.gravityWells.filter(w => !w.isCondensed);
  const filteredBasins = hotBasins.filter(b => 
    b.label.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const totalDepth = hotBasins.reduce((sum, b) => sum + b.depth, 0);
  
  const handleCreateMemory = (e: React.FormEvent) => {
    e.preventDefault();
    if (newMemoryContent.trim()) {
      const serialNumber = `MEM-${Date.now().toString(36).toUpperCase()}`;
      balloonMemory(serialNumber, newMemoryContent.trim(), newMemoryDenomination);
      setNewMemoryContent('');
      setNewMemoryDenomination('KNOWLEDGE');
      setShowCreateForm(false);
    }
  };
  
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-orange-400 text-lg">ACTIVE MEMORY</span>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setShowCreateForm(!showCreateForm)}
          className="text-xs"
          data-testid="button-toggle-create-memory"
        >
          <Plus className="w-4 h-4" />
        </Button>
      </div>
      
      {showCreateForm && (
        <form onSubmit={handleCreateMemory} className="space-y-2 p-2 border border-white/20 rounded">
          <Input
            value={newMemoryContent}
            onChange={(e) => setNewMemoryContent(e.target.value)}
            placeholder="Memory content..."
            className="bg-black/50 border-white/20 text-white text-sm"
            data-testid="input-new-memory"
          />
          <div className="flex gap-1">
            {(['REFLEX', 'KNOWLEDGE', 'EPHEMERAL'] as const).map(denom => (
              <Button
                key={denom}
                type="button"
                size="sm"
                variant={newMemoryDenomination === denom ? 'default' : 'outline'}
                onClick={() => setNewMemoryDenomination(denom)}
                className="text-xs flex-1"
                data-testid={`button-denom-${denom.toLowerCase()}`}
              >
                {denom}
              </Button>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2">
            <Button 
              type="submit" 
              size="sm" 
              disabled={isPending || !newMemoryContent.trim()}
              data-testid="button-create-memory"
            >
              Create Basin
            </Button>
            <AtpCostIndicator cost={3} />
          </div>
        </form>
      )}
      
      <div className="relative">
        <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
        <Input
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search basins..."
          className="bg-black/50 border-white/20 text-white pl-8 text-sm"
          data-testid="input-search-memory"
        />
      </div>
      
      <div className="grid grid-cols-2 gap-2 text-xs font-mono">
        <div className="text-white/60">Hot Basins</div>
        <div className="text-orange-400">{filteredBasins.length}/{hotBasins.length}</div>
        
        <div className="text-white/60">Total Depth</div>
        <div className="text-cyan-400">{totalDepth.toFixed(1)}</div>
      </div>
      
      <div className="space-y-2 max-h-48 overflow-y-auto">
        {filteredBasins.slice(0, 5).map(basin => (
          <BasinControlItem
            key={basin.id}
            basin={basin}
            onModulate={(delta) => modulateBias(basin.id, delta)}
            onClamp={(clamp) => clampBasin(basin.id, clamp)}
            onCondense={() => condenseMemory(basin.id)}
            isPending={isPending}
          />
        ))}
        {filteredBasins.length === 0 && (
          <div className="text-white/40 text-sm text-center">
            {searchTerm ? 'No matching basins' : 'No active basins'}
          </div>
        )}
      </div>
    </div>
  );
}

function MemoryColdOverlay({ percept }: { percept: PerceptPacket }) {
  const [searchTerm, setSearchTerm] = useState('');
  const { balloonMemory, isPending } = useMotorCommands();
  
  const coldBasins = percept.gravityWells.filter(w => w.isCondensed);
  const filteredBasins = coldBasins.filter(b => 
    b.serialNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
    b.label.toLowerCase().includes(searchTerm.toLowerCase())
  );
  
  const handleRetrieve = (e: React.MouseEvent, serialNumber: string) => {
    e.stopPropagation();
    balloonMemory(serialNumber);
  };
  
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="text-blue-400 text-lg">MEMORY ARCHIVE</span>
      </div>
      
      <div className="relative">
        <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
        <Input
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search archived memories..."
          className="bg-black/50 border-white/20 text-white pl-8 text-sm"
          data-testid="input-search-cold-memory"
        />
      </div>
      
      <div className="text-sm text-white/60">
        Showing {filteredBasins.length} of {coldBasins.length} archived
      </div>
      
      <div className="space-y-1 max-h-32 overflow-y-auto">
        {filteredBasins.map(basin => (
          <div 
            key={basin.id} 
            className="text-xs font-mono flex items-center justify-between gap-2 p-1 rounded"
            data-testid={`cold-basin-${basin.id}`}
          >
            <span className="text-white/60 truncate max-w-[40%]">{basin.serialNumber}</span>
            <span className="text-blue-400">{basin.denomination}</span>
            <Button
              size="sm"
              variant="ghost"
              disabled={isPending}
              onClick={(e) => handleRetrieve(e, basin.serialNumber)}
              data-testid={`button-balloon-${basin.id}`}
            >
              Retrieve
            </Button>
          </div>
        ))}
        {filteredBasins.length === 0 && (
          <div className="text-white/40 text-sm text-center">
            {searchTerm ? 'No matching memories' : 'No archived memories'}
          </div>
        )}
      </div>
      
      <AtpCostIndicator cost={1} className="block text-center" />
    </div>
  );
}

function TypewriterText({ text, speed = 30 }: { text: string; speed?: number }) {
  const [displayedText, setDisplayedText] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  
  useEffect(() => {
    setDisplayedText('');
    setCurrentIndex(0);
  }, [text]);
  
  useEffect(() => {
    if (currentIndex < text.length) {
      const timer = setTimeout(() => {
        setDisplayedText(prev => prev + text[currentIndex]);
        setCurrentIndex(prev => prev + 1);
      }, speed);
      return () => clearTimeout(timer);
    }
  }, [currentIndex, text, speed]);
  
  return (
    <span>
      {displayedText}
      {currentIndex < text.length && <span className="animate-pulse">|</span>}
    </span>
  );
}

function CrystallizationOverlay({ percept }: { percept: PerceptPacket }) {
  const { crystallization, towerGrid, phaseLock } = percept;
  const [outputHistory, setOutputHistory] = useState<string[]>([]);
  const prevOutputRef = useRef('');
  
  const decoherencePhase = towerGrid.decoherence.phase;
  const canCrystallize = decoherencePhase === 'RESOLUTION' || phaseLock.active;
  const isDecohering = decoherencePhase !== 'IDLE' && !canCrystallize;
  
  useEffect(() => {
    if (crystallization.partialOutput && crystallization.partialOutput !== prevOutputRef.current) {
      const newText = crystallization.partialOutput.slice(prevOutputRef.current.length);
      if (newText) {
        setOutputHistory(prev => [...prev, newText]);
      }
      prevOutputRef.current = crystallization.partialOutput;
    }
    if (!crystallization.active) {
      setOutputHistory([]);
      prevOutputRef.current = '';
    }
  }, [crystallization.partialOutput, crystallization.active]);
  
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-purple-400 text-lg">CRYSTALLIZATION</span>
        {crystallization.active && canCrystallize && (
          <span className="text-purple-300 text-xs animate-pulse">ACTIVE</span>
        )}
        {isDecohering && (
          <span className="text-yellow-400 text-xs animate-pulse">AWAITING LOCK</span>
        )}
      </div>
      
      {isDecohering && (
        <div className="text-center p-3 border border-yellow-500/30 rounded bg-yellow-900/10">
          <div className="text-yellow-400 text-sm font-mono mb-1">DECOHERENCE IN PROGRESS</div>
          <div className="text-white/60 text-xs">Phase: {decoherencePhase}</div>
          <div className="text-white/40 text-xs mt-2">
            Crystallization output gated until phase lock achieved
          </div>
        </div>
      )}
      
      {!isDecohering && crystallization.active ? (
        <>
          <Progress value={crystallization.progress * 100} className="h-2 bg-white/10" />
          
          <div className="grid grid-cols-2 gap-2 text-xs font-mono">
            <div className="text-white/60">Progress</div>
            <div className="text-purple-400">{(crystallization.progress * 100).toFixed(0)}%</div>
            
            <div className="text-white/60">Steps</div>
            <div className="text-white/80">{crystallization.stepsCompleted}/{crystallization.stepsTotal}</div>
            
            <div className="text-white/60">Confidence</div>
            <div className="text-green-400">{(crystallization.confidence * 100).toFixed(0)}%</div>
            
            {canCrystallize && (
              <>
                <div className="text-white/60">Phase Lock</div>
                <div className="text-green-400">ACHIEVED</div>
              </>
            )}
          </div>
          
          {canCrystallize && crystallization.partialOutput && (
            <div 
              className="text-sm text-white/80 bg-black/50 rounded p-2 max-h-32 overflow-y-auto font-mono"
              data-testid="crystallization-output"
            >
              <TypewriterText text={crystallization.partialOutput} speed={20} />
            </div>
          )}
          
          {!canCrystallize && crystallization.partialOutput && (
            <div 
              className="text-sm text-white/30 bg-black/50 rounded p-2 font-mono italic"
              data-testid="crystallization-output-gated"
            >
              [Output gated - awaiting phase lock]
            </div>
          )}
          
          <AtpCostIndicator cost={10} className="block text-center" />
        </>
      ) : !isDecohering && (
        <div className="text-white/40 text-sm text-center">No active crystallization</div>
      )}
    </div>
  );
}

function ReceiptDetailView({ receipt, onClose }: { receipt: WORMReceipt; onClose: () => void }) {
  return (
    <div className="space-y-2 p-2 bg-black/60 rounded border border-lime-400/30">
      <div className="flex items-center justify-between gap-2">
        <span className="text-lime-400 text-sm font-mono">{receipt.transitionType}</span>
        <Button size="sm" variant="ghost" onClick={onClose} className="h-6 px-2 text-xs" data-testid="button-close-receipt">
          Close
        </Button>
      </div>
      
      <div className="grid grid-cols-2 gap-1 text-xs font-mono">
        <div className="text-white/60">Tick</div>
        <div className="text-white/80">{receipt.tick}</div>
        
        <div className="text-white/60">Timestamp</div>
        <div className="text-white/80">{new Date(receipt.timestamp).toLocaleTimeString()}</div>
        
        <div className="text-white/60">Authority</div>
        <div className="text-yellow-400">{receipt.evidence.authorityContext}</div>
      </div>
      
      <div className="text-xs font-mono">
        <div className="text-white/60">Previous Hash</div>
        <div className="text-white/40 break-all text-[10px]">{receipt.previousStateHash}</div>
      </div>
      
      <div className="text-xs font-mono">
        <div className="text-white/60">Current Hash</div>
        <div className="text-lime-400 break-all text-[10px]">{receipt.currentStateHash}</div>
      </div>
      
      <div className="text-xs font-mono">
        <div className="text-white/60">Signature</div>
        <div className="text-cyan-400 break-all text-[10px]">{receipt.signature}</div>
      </div>
      
      {receipt.evidence.payload && (
        <div className="text-xs font-mono">
          <div className="text-white/60">Payload</div>
          <div className="text-white/40 break-all text-[10px] max-h-20 overflow-y-auto">
            {JSON.stringify(receipt.evidence.payload, null, 1)}
          </div>
        </div>
      )}
    </div>
  );
}

function AuditOverlay({ percept }: { percept: PerceptPacket }) {
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);
  const { probeReceipt, isPending, lastReceipt } = useMotorCommands();
  
  const handleReceiptClick = async (receipt: WORMReceipt) => {
    setSelectedReceiptId(receipt.id);
    await probeReceipt(receipt.id);
  };
  
  const displayReceipt = lastReceipt && lastReceipt.id === selectedReceiptId 
    ? lastReceipt 
    : percept.recentReceipts.find(r => r.id === selectedReceiptId) || null;
  
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="text-lime-400 text-lg">AUDIT TRAIL</span>
      </div>
      
      <div className="text-xs font-mono">
        <div className="text-white/60">Chain Head</div>
        <div className="text-lime-400 break-all text-[10px]">{percept.receiptChainHead}</div>
      </div>
      
      {displayReceipt ? (
        <ReceiptDetailView 
          receipt={displayReceipt} 
          onClose={() => setSelectedReceiptId(null)} 
        />
      ) : (
        <div className="space-y-1 max-h-40 overflow-y-auto">
          {percept.recentReceipts.slice(0, 8).map((receipt, index) => (
            <div 
              key={receipt.id} 
              className="text-xs font-mono flex items-center justify-between gap-2 p-1 rounded hover-elevate cursor-pointer transition-colors"
              onClick={() => handleReceiptClick(receipt)}
              data-testid={`receipt-item-${index}`}
            >
              <span className="text-white/60">{receipt.transitionType}</span>
              <span className="text-white/40">{receipt.signature.slice(0, 8)}...</span>
              <span className="text-white/30 text-[10px]">T{receipt.tick}</span>
            </div>
          ))}
          {percept.recentReceipts.length === 0 && (
            <div className="text-white/40 text-sm text-center">No receipts yet</div>
          )}
        </div>
      )}
      
      <div className="text-center text-xs text-white/40">
        Click receipt for evidence details
      </div>
    </div>
  );
}

function TelemetryOverlay({ percept }: { percept: PerceptPacket }) {
  const { telemetry } = percept;
  
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="text-sky-400 text-lg">TELEMETRY</span>
      </div>
      
      <div className="grid grid-cols-2 gap-2 text-xs font-mono">
        <div className="text-white/60">Kondo Temp</div>
        <div className="text-sky-400">{telemetry.kondoTemperature.toFixed(3)}</div>
        
        <div className="text-white/60">Screening</div>
        <div className="text-cyan-400">{telemetry.kondoScreening.toFixed(3)}</div>
        
        <div className="text-white/60">Conductance</div>
        <div className="text-green-400">{telemetry.kondoConductance.toFixed(3)}</div>
        
        <div className="text-white/60">Global SNR</div>
        <div className="text-yellow-400">{telemetry.globalSNR.toFixed(2)}</div>
        
        <div className="text-white/60">Vote Ratio</div>
        <div className="text-orange-400">{telemetry.voteRatio.toFixed(3)}</div>
      </div>
    </div>
  );
}

function LorenzOverlay({ percept }: { percept: PerceptPacket }) {
  const { telemetry } = percept;
  const [pulsePhase, setPulsePhase] = useState(0);
  
  useEffect(() => {
    const interval = setInterval(() => {
      setPulsePhase(p => (p + 1) % 60);
    }, 1000 / telemetry.heartbeatBPM * 60);
    return () => clearInterval(interval);
  }, [telemetry.heartbeatBPM]);
  
  const heartScale = 1 + 0.15 * Math.sin(pulsePhase * Math.PI / 30);
  const isSovereign = telemetry.heartbeatBPM > 0 && telemetry.coherence > 0.3;
  
  return (
    <div className="space-y-3" data-testid="lorenz-overlay-content">
      <div className="flex items-center justify-between gap-2">
        <span className="text-pink-400 text-lg">LORENZ HEART</span>
        <div className="flex items-center gap-1">
          <Shield className={`w-4 h-4 ${isSovereign ? 'text-green-400' : 'text-red-400'}`} />
          <span className={`text-xs font-mono ${isSovereign ? 'text-green-400' : 'text-red-400'}`}>
            {isSovereign ? 'SOVEREIGN' : 'DEGRADED'}
          </span>
        </div>
      </div>
      
      <div className="text-center">
        <div 
          className="w-16 h-16 mx-auto rounded-full bg-pink-500/30 border-2 border-pink-400 flex items-center justify-center transition-transform"
          style={{ transform: `scale(${heartScale})` }}
          data-testid="heartbeat-indicator"
        >
          <div 
            className="w-8 h-8 rounded-full bg-pink-500 shadow-lg shadow-pink-500/50"
            style={{ 
              boxShadow: `0 0 ${20 * heartScale}px ${10 * heartScale}px rgba(236, 72, 153, 0.5)` 
            }}
          />
        </div>
        <div className="text-2xl font-mono text-white mt-2" data-testid="text-bpm">
          {telemetry.heartbeatBPM} <span className="text-sm text-white/60">BPM</span>
        </div>
      </div>
      
      <div className="flex items-center justify-center gap-2 py-2">
        <div 
          className={`w-2 h-2 rounded-full ${isSovereign ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`}
        />
        <span className="text-xs font-mono text-white/60">
          TGA1 Authority: {isSovereign ? 'Active' : 'Inactive'}
        </span>
      </div>
      
      <div className="grid grid-cols-3 gap-2 text-xs font-mono text-center">
        <div>
          <div className="text-white/40">X</div>
          <div className="text-pink-400" data-testid="text-lorenz-x">{telemetry.lorenzState.x.toFixed(2)}</div>
        </div>
        <div>
          <div className="text-white/40">Y</div>
          <div className="text-pink-400" data-testid="text-lorenz-y">{telemetry.lorenzState.y.toFixed(2)}</div>
        </div>
        <div>
          <div className="text-white/40">Z</div>
          <div className="text-pink-400" data-testid="text-lorenz-z">{telemetry.lorenzState.z.toFixed(2)}</div>
        </div>
      </div>
      
      <div className="text-center text-sm text-white/40" data-testid="text-lorenz-phase">
        Phase: {telemetry.lorenzPhase.toFixed(2)}
      </div>
      
      <div className="text-center text-xs text-white/30">
        Heartbeat proves system sovereignty
      </div>
    </div>
  );
}
