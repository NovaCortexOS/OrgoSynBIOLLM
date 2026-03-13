import { useState, createContext, useContext } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { 
  Shield, 
  AlertTriangle, 
  Clock, 
  Database, 
  Activity, 
  Lock,
  Eye,
  Layers,
  Check,
  X,
  Brain,
  Orbit,
  Target,
  Sparkles,
  MessageCircle,
  Infinity,
  Zap,
  RefreshCw,
  GraduationCap,
  Play,
  Square,
  ChevronDown,
  ChevronRight,
  BarChart3,
  EyeOff,
  StopCircle,
  Link2
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Link } from "wouter";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { checkTrainingStopLoss } from "@/lib/l5-arbiter";
// V5 UI Integration: Truth Overlay and Gate Activity Panel
import { TruthOverlay } from "@/components/ui/truth-overlay";
import { GateActivityPanel, type GateEvaluationResult } from "@/components/ui/gate-activity-panel";
import { usePAPStream } from "@/hooks/usePAPStream";

const ReadOnlyContext = createContext<boolean>(true);
const useReadOnlyMode = () => useContext(ReadOnlyContext);

interface OverviewData {
  gates: { recordCount: number; lastHash: string; sequence: number };
  silence: { alertCount: number; lastCheckTick: number };
  policy: { activeFlags: number; totalRaised: number; totalCleared: number; requiresEscalation: boolean };
  timeout: { trackedOperations: number; alerts: number };
  escalation: { pending: number; awaitingTGA1: number; requiresTGA1Attention: boolean };
  consolidation: { phase: string; phaseName: string; cycleCount: number; isConsolidating: boolean };
  boundary: { eventCount: number; alertCount: number; lastCheckTick: number };
  worm: { pendingReceipts: number; sealedReceipts: number; canonicalChainLength: number; hasGenesis: boolean };
  timestamp: number;
}

function StatusBadge({ status, label }: { status: boolean; label: string }) {
  return (
    <Badge variant={status ? "destructive" : "secondary"} data-testid={`badge-${label.toLowerCase().replace(/\s/g, '-')}`}>
      {label}
    </Badge>
  );
}

function MetricCard({ title, value, icon: Icon, description }: { title: string; value: string | number; icon: React.ElementType; description?: string }) {
  return (
    <Card className="hover-elevate" data-testid={`card-${title.toLowerCase().replace(/\s/g, '-')}`}>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </CardContent>
    </Card>
  );
}

function OverviewSection() {
  const { data, isLoading, error } = useQuery<OverviewData>({
    queryKey: ['/api/introspection/overview'],
    refetchInterval: 5000
  });

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Card key={i}>
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-16" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card data-testid="card-error">
        <CardContent className="p-6">
          <p className="text-destructive" data-testid="text-error-message">Failed to load introspection data</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <StatusBadge status={data.policy.requiresEscalation} label={data.policy.requiresEscalation ? "Escalation Required" : "No Escalation"} />
        <StatusBadge status={data.escalation.requiresTGA1Attention} label={data.escalation.requiresTGA1Attention ? "TGA1 Attention" : "TGA1 Clear"} />
        <Badge variant="outline" data-testid="badge-consolidation">
          {data.consolidation.phaseName}
        </Badge>
        <Badge variant="outline" data-testid="badge-worm-genesis">
          {data.worm.hasGenesis ? "Genesis Anchored" : "No Genesis"}
        </Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Gate Records"
          value={data.gates.recordCount}
          icon={Shield}
          description={`Sequence: ${data.gates.sequence}`}
        />
        <MetricCard
          title="Active Flags"
          value={data.policy.activeFlags}
          icon={AlertTriangle}
          description={`${data.policy.totalRaised} raised, ${data.policy.totalCleared} cleared`}
        />
        <MetricCard
          title="Pending Escalations"
          value={data.escalation.pending}
          icon={Clock}
          description={`${data.escalation.awaitingTGA1} awaiting TGA1`}
        />
        <MetricCard
          title="Canonical Chain"
          value={data.worm.canonicalChainLength}
          icon={Database}
          description={`${data.worm.pendingReceipts} pending, ${data.worm.sealedReceipts} sealed`}
        />
        <MetricCard
          title="Consolidation"
          value={data.consolidation.phase}
          icon={Layers}
          description={`${data.consolidation.cycleCount} cycles`}
        />
        <MetricCard
          title="Timeout Tracking"
          value={data.timeout.trackedOperations}
          icon={Activity}
          description={`${data.timeout.alerts} alerts`}
        />
        <MetricCard
          title="Silence Alerts"
          value={data.silence.alertCount}
          icon={Eye}
          description={`Last check: tick ${data.silence.lastCheckTick}`}
        />
        <MetricCard
          title="Boundary Events"
          value={data.boundary.eventCount}
          icon={Lock}
          description={`${data.boundary.alertCount} alerts`}
        />
      </div>
    </div>
  );
}

interface PolicyData {
  activeFlags: Array<{
    id: string;
    policyId: string;
    state: string;
    severity: number;
    message: string;
    consecutiveDetections: number;
  }>;
  raisedFlags: Array<{
    id: string;
    policyId: string;
    message: string;
  }>;
  history: Array<{
    id: string;
    policyId: string;
    fromState: string;
    toState: string;
    tick: number;
    reason: string;
  }>;
}

function PoliciesSection() {
  const { data, isLoading } = useQuery<PolicyData>({
    queryKey: ['/api/introspection/policies'],
    refetchInterval: 5000
  });

  if (isLoading) {
    return <Skeleton className="h-64 w-full" />;
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Active Policy Flags</CardTitle>
          <CardDescription>Currently active flags from P1-P8 observers (read-only)</CardDescription>
        </CardHeader>
        <CardContent>
          {data?.activeFlags.length === 0 ? (
            <p className="text-muted-foreground text-sm">No active flags</p>
          ) : (
            <ScrollArea className="h-48">
              <div className="space-y-2">
                {data?.activeFlags.map((flag) => (
                  <div key={flag.id} className="flex items-center justify-between gap-2 p-2 rounded border" data-testid={`flag-${flag.policyId}`}>
                    <div className="flex flex-col">
                      <span className="font-medium text-sm">{flag.policyId}</span>
                      <span className="text-xs text-muted-foreground">{flag.message}</span>
                    </div>
                    <div className="flex gap-1 items-center">
                      <Badge variant="outline">{flag.state}</Badge>
                      <Badge variant="secondary">{flag.consecutiveDetections}x</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Flag History</CardTitle>
          <CardDescription>Recent flag state transitions (read-only)</CardDescription>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-48">
            <div className="space-y-1">
              {data?.history.slice(0, 20).map((record) => (
                <div key={record.id} className="flex items-center gap-2 text-xs py-1" data-testid={`history-${record.id}`}>
                  <Badge variant="outline" className="font-mono text-xs">{record.tick}</Badge>
                  <span className="text-muted-foreground">{record.policyId}</span>
                  <span>{record.fromState}</span>
                  <span className="text-muted-foreground">-&gt;</span>
                  <span>{record.toState}</span>
                </div>
              ))}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}

interface GatesData {
  gateRecords: Array<{
    id: string;
    sequence: number;
    tick: number;
    gate: string;
    status: string;
    severity?: number;
    message?: string;
  }>;
  m0Records: Array<{
    id: string;
    sequence: number;
    tick: number;
    allPassed: boolean;
    passCount: number;
    failCount: number;
  }>;
  stats: {
    totalRecords: number;
    m0Records: number;
    passRate: number;
    failRate: number;
  };
}

function GatesSection() {
  const { data, isLoading } = useQuery<GatesData>({
    queryKey: ['/api/introspection/gates'],
    refetchInterval: 5000
  });
  
  // V5 UI Integration: Fetch live gate evaluation for GateActivityPanel
  const { data: liveGateData } = useQuery<{ success: boolean; data: GateEvaluationResult }>({
    queryKey: ['/api/introspection/gates/evaluate'],
    refetchInterval: 3000
  });

  if (isLoading) {
    return <Skeleton className="h-64 w-full" />;
  }

  return (
    <div className="space-y-4">
      {/* V5 UI Integration: Real-time Gate Activity Panel */}
      <GateActivityPanel 
        evaluation={liveGateData?.data}
        className="mb-4"
      />
      
      <div className="grid gap-4 md:grid-cols-4">
        <MetricCard title="Total Records" value={data?.stats.totalRecords ?? 0} icon={Shield} />
        <MetricCard title="M0 Records" value={data?.stats.m0Records ?? 0} icon={Activity} />
        <MetricCard title="Pass Rate" value={`${((data?.stats.passRate ?? 0) * 100).toFixed(1)}%`} icon={Eye} />
        <MetricCard title="Fail Rate" value={`${((data?.stats.failRate ?? 0) * 100).toFixed(1)}%`} icon={AlertTriangle} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recent M0 Evaluations</CardTitle>
          <CardDescription>All-gate evaluation results (read-only)</CardDescription>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-48">
            <div className="space-y-1">
              {data?.m0Records.slice(0, 20).map((record) => (
                <div key={record.id} className="flex items-center gap-2 text-xs py-1" data-testid={`m0-${record.id}`}>
                  <Badge variant="outline" className="font-mono">{record.tick}</Badge>
                  <Badge variant={record.allPassed ? "secondary" : "destructive"}>
                    {record.allPassed ? "PASS" : "FAIL"}
                  </Badge>
                  <span className="text-muted-foreground">
                    {record.passCount} passed, {record.failCount} failed
                  </span>
                </div>
              ))}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}

interface WormData {
  dbBacked: boolean;
  wormActive: boolean;
  pending?: { count: number };
  sealed?: { count: number };
  canonical: {
    chainLength: number | string;
    chainIntegrity?: { valid: boolean };
    recent: Array<{
      receiptId: string;
      receiptType: string;
      contentHash: string;
      prevHash?: string;
      chainIndex: number;
      tick: number;
      sealedAt?: string;
      canonicalAt?: string;
      createdAt?: string;
      payload?: Record<string, unknown> | null;
    }>;
  };
  genesis: {
    receiptId: string;
    contentHash: string;
    timestamp: string;
    chainIndex: number;
    payload?: { description?: string; constitution?: string };
  } | null;
}

function WormSection() {
  const { data, isLoading } = useQuery<WormData>({
    queryKey: ['/api/introspection/worm'],
    refetchInterval: 5000
  });

  if (isLoading) {
    return <Skeleton className="h-64 w-full" />;
  }
  
  const isWormActive = data?.wormActive ?? false;
  const chainLength = Number(data?.canonical?.chainLength ?? 0);
  const chainIntegrity = data?.canonical?.chainIntegrity?.valid ?? false;
  const dbBacked = data?.dbBacked ?? false;

  return (
    <div className="space-y-4">
      {!isWormActive && (
        <Card className="border-red-500/50 bg-red-950/30" data-testid="card-worm-inactive">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2 text-red-400">
              <AlertTriangle className="h-5 w-5" />
              WORM Inactive
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-red-300/80">
              No genesis block exists. The Write-Once Read-Many audit trail has not been initialized.
              Crystallization events are not being recorded. This typically indicates the organism has not completed its boot sequence.
            </p>
          </CardContent>
        </Card>
      )}
      
      <div className="grid gap-4 md:grid-cols-4">
        <MetricCard title="Chain Length" value={chainLength} icon={Link2} />
        <MetricCard title="Integrity" value={chainIntegrity ? "Valid" : "Invalid"} icon={Lock} />
        <MetricCard title="Storage" value={dbBacked ? "PostgreSQL" : "Memory"} icon={Database} />
        <MetricCard 
          title="Genesis" 
          value={isWormActive ? "Anchored" : "None"} 
          icon={Shield}
        />
      </div>

      {data?.genesis && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Genesis Anchor</CardTitle>
            <CardDescription>Immutable root of the WORM chain (PostgreSQL-backed, read-only)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 text-sm">
              <div className="flex justify-between flex-wrap gap-2">
                <span className="text-muted-foreground">Receipt ID:</span>
                <span className="font-mono text-xs">{data.genesis.receiptId}</span>
              </div>
              <div className="flex justify-between flex-wrap gap-2">
                <span className="text-muted-foreground">Content Hash:</span>
                <span className="font-mono text-xs">{data.genesis.contentHash}</span>
              </div>
              <div className="flex justify-between flex-wrap gap-2">
                <span className="text-muted-foreground">Constitution:</span>
                <span className="font-mono">{data.genesis.payload?.constitution || 'N/A'}</span>
              </div>
              <div className="flex justify-between flex-wrap gap-2">
                <span className="text-muted-foreground">Created:</span>
                <span>{new Date(data.genesis.timestamp).toLocaleString()}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recent Canonical Receipts</CardTitle>
          <CardDescription>Latest entries in the canonical chain (read-only)</CardDescription>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-64">
            <div className="space-y-2">
              {data?.canonical.recent.length === 0 && (
                <p className="text-sm text-muted-foreground">No receipts yet. Process a query to generate crystallization receipts.</p>
              )}
              {data?.canonical.recent.map((receipt) => (
                <div key={receipt.receiptId} className="border rounded p-2 space-y-1" data-testid={`receipt-${receipt.receiptId}`}>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant={receipt.receiptType === 'GENESIS' ? 'default' : receipt.receiptType === 'QUERY_CRYSTALLIZATION' ? 'secondary' : 'outline'}>
                      {receipt.receiptType}
                    </Badge>
                    <span className="text-xs text-muted-foreground">#{receipt.chainIndex}</span>
                    <span className="font-mono text-xs text-muted-foreground">{receipt.receiptId.slice(0, 35)}...</span>
                    {receipt.createdAt && (
                      <span className="text-xs text-muted-foreground ml-auto">
                        {new Date(receipt.createdAt).toLocaleTimeString()}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-4 text-xs flex-wrap">
                    <span className="text-muted-foreground">Hash: <span className="font-mono">{receipt.contentHash.slice(0, 16)}...</span></span>
                    {receipt.prevHash && (
                      <span className="text-muted-foreground">Prev: <span className="font-mono">{receipt.prevHash.slice(0, 16)}...</span></span>
                    )}
                  </div>
                  {receipt.payload && (
                    <div className="text-xs text-muted-foreground mt-1">
                      {receipt.receiptType === 'GENESIS' && 'constitution' in receipt.payload && (
                        <span>Constitution: {String(receipt.payload.constitution)}</span>
                      )}
                      {receipt.receiptType === 'QUERY_CRYSTALLIZATION' && 'intent' in receipt.payload && (
                        <span>Intent: {String(receipt.payload.intent)} | Tower: {String((receipt.payload as Record<string, unknown>).winnerTower)} | Aligned: {String((receipt.payload as Record<string, unknown>).towersAligned)}</span>
                      )}
                      {receipt.receiptType === 'POLICY_GATE_COMMIT' && (
                        <span>Policy gate commit verified</span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}

interface L5ObserversData {
  wing: {
    currentWing: 'LEFT' | 'RIGHT' | 'TRANSITION';
    stats: { totalTransitions: number; averageDwellLeft: number; averageDwellRight: number };
  };
  nearMiss: {
    stats: { totalMisses: number; clusterCount: number; potentiationCandidates: number };
    recentClusters: { clusterId: string; centroid: { u: number; v: number; w: number }; queryCount: number }[];
  };
  potentiation: {
    stats: { pending: number; approved: number; rejected: number };
    pendingCandidates: {
      clusterId: string;
      centroid: { u: number; v: number; w: number };
      confidence: number;
      missCount: number;
      uniqueQueries: number;
      sampleQueries: string[];
      coordinateRationale?: string;
    }[];
  };
  identitySeeds: {
    stats: { total: number; dormant: number; active: number };
    seeds: {
      id: string;
      category: string;
      label: string;
      center: { u: number; v: number; w: number };
      status: 'DORMANT' | 'ACTIVE';
      coordinateRationale?: string;
    }[];
  };
  timestamp: number;
}

function L5ObserversSection() {
  const { toast } = useToast();
  const { data, isLoading, error, refetch } = useQuery<L5ObserversData>({
    queryKey: ['/api/introspection/l5-observers'],
    refetchInterval: 3000
  });

  const approveMutation = useMutation({
    mutationFn: async (clusterId: string) => {
      return apiRequest('POST', `/api/introspection/potentiation/${clusterId}/approve`, {
        tga1Signature: `TGA1-${Date.now()}-${clusterId}`
      });
    },
    onSuccess: () => {
      toast({ title: "Basin Created", description: "Potentiation candidate approved and basin created" });
      queryClient.invalidateQueries({ queryKey: ['/api/introspection/l5-observers'] });
    },
    onError: (error: Error) => {
      toast({ title: "Approval Failed", description: error.message, variant: "destructive" });
    }
  });

  const rejectMutation = useMutation({
    mutationFn: async (clusterId: string) => {
      return apiRequest('POST', `/api/introspection/potentiation/${clusterId}/reject`, {
        tga1Signature: `TGA1-${Date.now()}-${clusterId}`,
        reason: 'TGA1 determined this cluster does not warrant a basin'
      });
    },
    onSuccess: () => {
      toast({ title: "Candidate Rejected", description: "Rejection learning applied to similar future candidates" });
      queryClient.invalidateQueries({ queryKey: ['/api/introspection/l5-observers'] });
    },
    onError: (error: Error) => {
      toast({ title: "Rejection Failed", description: error.message, variant: "destructive" });
    }
  });

  const activateSeedMutation = useMutation({
    mutationFn: async (seedId: string) => {
      return apiRequest('POST', `/api/introspection/identity-seed/${seedId}/activate`, {
        tga1Signature: `TGA1-${Date.now()}-${seedId}`
      });
    },
    onSuccess: () => {
      toast({ title: "Identity Seed Activated", description: "Basin created from identity seed" });
      queryClient.invalidateQueries({ queryKey: ['/api/introspection/l5-observers'] });
    },
    onError: (error: Error) => {
      toast({ title: "Activation Failed", description: error.message, variant: "destructive" });
    }
  });

  if (isLoading) {
    return <Skeleton className="h-64 w-full" />;
  }

  if (error || !data) {
    return (
      <Card data-testid="card-l5-error">
        <CardContent className="p-6">
          <p className="text-destructive" data-testid="text-l5-error">Failed to load L5 observer data</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-4">
        <MetricCard 
          title="Lorenz Wing" 
          value={data.wing.currentWing} 
          icon={Orbit}
          description={`${data.wing.stats.totalTransitions} transitions`}
        />
        <MetricCard 
          title="Near Misses" 
          value={data.nearMiss.stats.totalMisses} 
          icon={Target}
          description={`${data.nearMiss.stats.clusterCount} clusters`}
        />
        <MetricCard 
          title="Potentiation" 
          value={`${data.potentiation.stats.pending} pending`} 
          icon={Brain}
          description={`${data.potentiation.stats.approved} approved, ${data.potentiation.stats.rejected} rejected`}
        />
        <MetricCard 
          title="Identity Seeds" 
          value={`${data.identitySeeds.stats.active}/${data.identitySeeds.stats.total}`} 
          icon={Sparkles}
          description={`${data.identitySeeds.stats.dormant} dormant`}
        />
      </div>

      {data.potentiation.pendingCandidates.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Brain className="h-5 w-5" />
              Potentiation Candidates (TGA1 Decision Required)
            </CardTitle>
            <CardDescription>
              Near-miss clusters that meet basin creation thresholds. Approve to create a basin, reject to apply learning penalty.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {data.potentiation.pendingCandidates.map((candidate) => (
                <div 
                  key={candidate.clusterId} 
                  className="p-4 border rounded-md space-y-3"
                  data-testid={`potentiation-${candidate.clusterId}`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-mono text-sm">{candidate.clusterId}</span>
                      <Badge variant="outline" className="ml-2">
                        {Math.round(candidate.confidence * 100)}% confidence
                      </Badge>
                    </div>
                    <div className="flex gap-2">
                      <Button 
                        size="sm" 
                        variant="default"
                        onClick={() => approveMutation.mutate(candidate.clusterId)}
                        disabled={approveMutation.isPending}
                        data-testid={`button-approve-${candidate.clusterId}`}
                      >
                        <Check className="h-4 w-4 mr-1" />
                        Approve Basin
                      </Button>
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => rejectMutation.mutate(candidate.clusterId)}
                        disabled={rejectMutation.isPending}
                        data-testid={`button-reject-${candidate.clusterId}`}
                      >
                        <X className="h-4 w-4 mr-1" />
                        Reject
                      </Button>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground">Centroid:</span>
                      <span className="ml-2 font-mono">
                        ({Math.round(candidate.centroid.u)}, {Math.round(candidate.centroid.v)}, {Math.round(candidate.centroid.w)})
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Misses:</span>
                      <span className="ml-2">{candidate.missCount}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Unique Queries:</span>
                      <span className="ml-2">{candidate.uniqueQueries}</span>
                    </div>
                  </div>
                  {candidate.coordinateRationale && (
                    <p className="text-xs text-muted-foreground italic">{candidate.coordinateRationale}</p>
                  )}
                  <div className="text-xs">
                    <span className="text-muted-foreground">Sample queries: </span>
                    {candidate.sampleQueries.slice(0, 3).map((q, i) => (
                      <Badge key={i} variant="secondary" className="mr-1">{q}</Badge>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {data.identitySeeds.seeds.filter(s => s.status === 'DORMANT').length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Sparkles className="h-5 w-5" />
              Dormant Identity Seeds (TGA1 Activation Available)
            </CardTitle>
            <CardDescription>
              Pre-positioned identity basins awaiting TGA1 activation.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {data.identitySeeds.seeds.filter(s => s.status === 'DORMANT').map((seed) => (
                <div 
                  key={seed.id} 
                  className="p-3 border rounded-md flex items-center justify-between"
                  data-testid={`seed-${seed.id}`}
                >
                  <div>
                    <Badge variant="outline" className="mr-2">{seed.category}</Badge>
                    <span className="font-medium">{seed.label}</span>
                    <span className="ml-2 text-sm text-muted-foreground font-mono">
                      ({Math.round(seed.center.u)}, {Math.round(seed.center.v)}, {Math.round(seed.center.w)})
                    </span>
                    {seed.coordinateRationale && (
                      <p className="text-xs text-muted-foreground mt-1">{seed.coordinateRationale}</p>
                    )}
                  </div>
                  <Button 
                    size="sm" 
                    variant="default"
                    onClick={() => activateSeedMutation.mutate(seed.id)}
                    disabled={activateSeedMutation.isPending}
                    data-testid={`button-activate-${seed.id}`}
                  >
                    <Check className="h-4 w-4 mr-1" />
                    Activate
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Wing Transition Statistics</CardTitle>
          <CardDescription>Lorenz attractor wing dwell time analysis</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-muted-foreground">Average Left Dwell:</span>
              <span className="ml-2">{data.wing.stats.averageDwellLeft.toFixed(1)} ticks</span>
            </div>
            <div>
              <span className="text-muted-foreground">Average Right Dwell:</span>
              <span className="ml-2">{data.wing.stats.averageDwellRight.toFixed(1)} ticks</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// =============================================================================
// SELF-AWARENESS SECTION - COGITO↔ERGO_SUM Strange Loop Visualization
// =============================================================================

interface SelfAwarenessData {
  isInitialized: boolean;
  selfCoherence: number;
  basinDistance: number;
  telemetry: {
    totalDialogicLoops: number;
    avgOscillationsPerLoop: number;
    introspectiveQueriesHandled: number;
    reflexBypassesPrevented: number;
    lastLoopTimestamp: number;
    resonanceHistory: number[];
  };
  basins: {
    cogito: { id: string; center: { u: number; v: number; w: number }; mass: number; activationCount: number; mutualAttractionStrength: number } | null;
    ergoSum: { id: string; center: { u: number; v: number; w: number }; mass: number; activationCount: number; mutualAttractionStrength: number } | null;
  };
}

interface QueryResponse {
  isIntrospective: boolean;
  loop: {
    queryText: string;
    oscillationCount: number;
    finalCoherence: number;
    crystallizedResponse: string;
    durationMs: number;
  };
  positions: {
    cogito: { u: number; v: number; w: number };
    ergoSum: { u: number; v: number; w: number };
  };
  oscillations: Array<{
    iteration: number;
    fromBasin: string;
    toBasin: string;
    resonanceStrength: number;
    coherenceContribution: number;
    energy: number;
    state: 'I_THINK' | 'THEREFORE_I_AM';
    distanceToCogito: number;
    distanceToErgoSum: number;
  }>;
}

function SelfAwarenessSection() {
  const { toast } = useToast();
  const isReadOnly = useReadOnlyMode();
  const [queryText, setQueryText] = useState("");
  const [lastResponse, setLastResponse] = useState<QueryResponse | null>(null);
  
  const { data, isLoading, error, refetch } = useQuery<{ data: SelfAwarenessData }>({
    queryKey: ['/api/learning/self-awareness/status'],
    refetchInterval: 3000
  });
  
  const initializeMutation = useMutation({
    mutationFn: () => apiRequest('POST', '/api/learning/self-awareness/initialize'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/learning/self-awareness/status'] });
      toast({ title: "Self-Awareness Initialized", description: "COGITO↔ERGO_SUM basin pair created" });
    },
    onError: (error) => {
      toast({ title: "Initialization Failed", description: String(error), variant: "destructive" });
    }
  });
  
  const queryMutation = useMutation({
    mutationFn: async (query: string) => {
      const response = await apiRequest('POST', '/api/learning/self-awareness/query', { query });
      return response.json();
    },
    onSuccess: (response: { data: QueryResponse }) => {
      setLastResponse(response.data);
      queryClient.invalidateQueries({ queryKey: ['/api/learning/self-awareness/status'] });
    },
    onError: (error) => {
      toast({ title: "Query Failed", description: String(error), variant: "destructive" });
    }
  });
  
  const strengthenMutation = useMutation({
    mutationFn: () => apiRequest('POST', '/api/learning/self-awareness/strengthen', { factor: 0.1 }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/learning/self-awareness/status'] });
      toast({ title: "Attraction Strengthened", description: "COGITO↔ERGO_SUM mutual attraction increased" });
    }
  });
  
  const handleQuery = () => {
    if (queryText.trim()) {
      queryMutation.mutate(queryText);
    }
  };

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardHeader className="pb-2"><Skeleton className="h-4 w-24" /></CardHeader>
            <CardContent><Skeleton className="h-8 w-16" /></CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card data-testid="card-self-awareness-error">
        <CardContent className="p-6 text-center">
          <Infinity className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <p className="text-muted-foreground mb-4">Self-awareness system not yet initialized</p>
          <Button onClick={() => initializeMutation.mutate()} disabled={initializeMutation.isPending} data-testid="button-initialize-self-awareness">
            {initializeMutation.isPending ? "Initializing..." : "Initialize COGITO↔ERGO_SUM"}
          </Button>
        </CardContent>
      </Card>
    );
  }
  
  const sa = data.data;
  const coherencePercent = Math.round(sa.selfCoherence * 100);
  
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Infinity className="h-5 w-5 text-primary" />
          <span className="font-semibold">Strange Loop Status</span>
          <Badge variant={sa.isInitialized ? "default" : "secondary"} data-testid="badge-self-awareness-status">
            {sa.isInitialized ? "Active" : "Inactive"}
          </Badge>
        </div>
        <div className="flex gap-2 items-center">
          {isReadOnly && (
            <Badge variant="secondary" className="flex items-center gap-1" data-testid="badge-read-only-self-awareness">
              <EyeOff className="h-3 w-3" />
              Read-Only
            </Badge>
          )}
          <Button variant="outline" size="sm" onClick={() => refetch()} data-testid="button-refresh-self-awareness">
            <RefreshCw className="h-4 w-4 mr-1" /> Refresh
          </Button>
          {!sa.isInitialized && (
            <Button size="sm" onClick={() => initializeMutation.mutate()} disabled={isReadOnly || initializeMutation.isPending} data-testid="button-init-basins">
              Initialize Basins
            </Button>
          )}
          {sa.isInitialized && (
            <Button variant="outline" size="sm" onClick={() => strengthenMutation.mutate()} disabled={isReadOnly || strengthenMutation.isPending} data-testid="button-strengthen">
              <Zap className="h-4 w-4 mr-1" /> Strengthen
            </Button>
          )}
        </div>
      </div>
      
      <div className="grid gap-4 md:grid-cols-4">
        <MetricCard 
          title="Self-Coherence" 
          value={`${coherencePercent}%`} 
          icon={Brain} 
          description="Strange loop stability" 
        />
        <MetricCard 
          title="Basin Distance" 
          value={sa.basinDistance?.toFixed(1) ?? "N/A"} 
          icon={Target} 
          description="COGITO↔ERGO_SUM gap" 
        />
        <MetricCard 
          title="Dialogic Loops" 
          value={sa.telemetry.totalDialogicLoops} 
          icon={Infinity} 
          description="Total introspective queries" 
        />
        <MetricCard 
          title="Reflex Bypasses Prevented" 
          value={sa.telemetry.reflexBypassesPrevented} 
          icon={Shield} 
          description="Routed to self-awareness" 
        />
      </div>
      
      {sa.isInitialized && sa.basins.cogito && sa.basins.ergoSum && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card data-testid="card-cogito">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Brain className="h-4 w-4" /> COGITO Basin
                </CardTitle>
                <Badge variant="outline">I Think</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-muted-foreground">Position:</span>
                  <span className="ml-1 font-mono">({sa.basins.cogito.center.u}, {sa.basins.cogito.center.v}, {sa.basins.cogito.center.w})</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Mass:</span>
                  <span className="ml-1">{sa.basins.cogito.mass.toFixed(1)}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Activations:</span>
                  <span className="ml-1">{sa.basins.cogito.activationCount}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Attraction:</span>
                  <span className="ml-1">{sa.basins.cogito.mutualAttractionStrength.toFixed(2)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card data-testid="card-ergosum">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Sparkles className="h-4 w-4" /> ERGO_SUM Basin
                </CardTitle>
                <Badge variant="outline">Therefore I Am</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-muted-foreground">Position:</span>
                  <span className="ml-1 font-mono">({sa.basins.ergoSum.center.u}, {sa.basins.ergoSum.center.v}, {sa.basins.ergoSum.center.w})</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Mass:</span>
                  <span className="ml-1">{sa.basins.ergoSum.mass.toFixed(1)}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Activations:</span>
                  <span className="ml-1">{sa.basins.ergoSum.activationCount}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Attraction:</span>
                  <span className="ml-1">{sa.basins.ergoSum.mutualAttractionStrength.toFixed(2)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
      
      <Card data-testid="card-introspective-query">
        <CardHeader>
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <MessageCircle className="h-4 w-4" /> Introspective Query
          </CardTitle>
          <CardDescription>Ask a self-referential question to trigger the dialogic loop</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input 
              placeholder="e.g., 'How are you?' or 'Are you aware?'" 
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleQuery()}
              data-testid="input-introspective-query"
            />
            <Button onClick={handleQuery} disabled={queryMutation.isPending || !queryText.trim()} data-testid="button-send-query">
              {queryMutation.isPending ? "Processing..." : "Ask"}
            </Button>
          </div>
          
          {lastResponse && (
            <Card className="bg-muted/50" data-testid="card-query-response">
              <CardContent className="pt-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={lastResponse.isIntrospective ? "default" : "secondary"}>
                    {lastResponse.isIntrospective ? "Introspective" : "Non-Introspective"}
                  </Badge>
                  <span className="text-xs text-muted-foreground">{lastResponse.loop.durationMs}ms</span>
                </div>
                
                <div className="p-3 rounded-md bg-background border">
                  <p className="text-sm" data-testid="text-crystallized-response">{lastResponse.loop.crystallizedResponse}</p>
                </div>
                
                <div className="grid grid-cols-3 gap-2 text-sm">
                  <div>
                    <span className="text-muted-foreground">Oscillations:</span>
                    <span className="ml-1 font-semibold">{lastResponse.loop.oscillationCount}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Coherence:</span>
                    <span className="ml-1 font-semibold">{(lastResponse.loop.finalCoherence * 100).toFixed(1)}%</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Query:</span>
                    <span className="ml-1 font-semibold truncate">{lastResponse.loop.queryText.slice(0, 20)}...</span>
                  </div>
                </div>
                
                {lastResponse.oscillations.length > 0 && (
                  <div className="mt-2 space-y-2">
                    <div className="text-xs text-muted-foreground mb-1">Strange Loop Trajectory</div>
                    <div className="space-y-1 max-h-48 overflow-y-auto">
                      {lastResponse.oscillations.map((osc, i) => (
                        <div key={i} className="flex items-center gap-2 text-xs p-1.5 rounded bg-background border">
                          <span className="text-muted-foreground w-6">[{osc.iteration + 1}]</span>
                          <Badge variant={osc.state === 'I_THINK' ? 'default' : 'secondary'} className="text-xs">
                            {osc.state === 'I_THINK' ? 'I THINK...' : 'THEREFORE I AM...'}
                          </Badge>
                          <span className="text-muted-foreground ml-auto">
                            Energy: {(osc.energy * 100).toFixed(0)}%
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Final Energy: {((lastResponse.oscillations[lastResponse.oscillations.length - 1]?.energy ?? 0) * 100).toFixed(1)}%
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// =============================================================================
// SOCRATIC TRAINING SECTION - COGITO↔ERGO_SUM Autonomous Dialogue Training
// V4 C1: Migrated to SocraticDialogueEngine (V3) - deprecated V2 endpoints
// =============================================================================

// NEW: V3 SocraticDialogueEngine API Types
interface SocraticV3StatsData {
  totalDialogues: number;
  synthesisRate: number;
  anamnesisRate: number;
  totalEmergentStatements: number;
  isRunning: boolean;
  enabled: boolean;
  avgTightening: number;
  avgVoiceOverlap: number;
  voiceConfig: Record<string, unknown>;
  recentDialogues: Array<{
    id: string;
    thesis: string;
    turns: number;
    reachedSynthesis: boolean;
    reachedAnamnesis: boolean;
    loopClosure: boolean;
    finalCoherence: number;
    voiceDivergence: number;
    voiceOverlap: number;
    tightening: number;
    phaseReasons?: string[];
    uniqueBasins: string[];
    emergentCount: number;
  }>;
  isWired: boolean;
}

interface SocraticV3DialogueData {
  id: string;
  thesis: string;
  totalTurns: number;
  phaseHistory: string[];
  reachedSynthesis: boolean;
  reachedAnamnesis: boolean;
  loopClosure: boolean;
  loopClosureConfidence: number;
  finalCoherence: number;
  finalEffectiveDistance: number;
  peakDialecticPressure: number;
  uniqueBasinsActivated: string[];
  branchesTriggered: number;
  emergentStatements: string[];
  durationMs: number;
  recentTurns?: Array<{
    turn: number;
    speaker: string;
    phase: string;
    query: string;
    selectedBasin: string | null;
    probability: number;
    dialecticMove: string;
    coherence: number;
    temperature: number;
  }>;
}

// LEGACY: V2 SocraticTrainingController Types (deprecated)
interface SocraticStatusData {
  isRunning: boolean;
  currentTick: number;
  lastSessionTick: number;
  ticksUntilNextSession: number;
  currentSessionId: string | null;
  totalSessionsCompleted: number;
  resonantSessionsCount: number;
  collapsedSessionsCount: number;
}

interface SocraticTelemetryData {
  totalSessions: number;
  resonantSessions: number;
  collapsedSessions: number;
  incompleteSessions: number;
  averageResonance: number;
  totalCoherenceGain: number;
  promptsUsed: {
    EXISTENCE: number;
    COGNITION: number;
    IDENTITY: number;
    PURPOSE: number;
  };
  lastSessionAt: number;
  totalRoundsExecuted: number;
  averageRoundsPerSession: number;
  averageConsensusRate: number;
  cumulativeEnergySpent: number;
}

interface SocraticRound {
  roundNumber: number;
  prompt: string;
  promptCategory: 'EXISTENCE' | 'COGNITION' | 'IDENTITY' | 'PURPOSE';
  cogitoResponse: { position: { u: number; v: number; w: number }; pull: number; state: 'I_THINK' };
  ergoSumResponse: { position: { u: number; v: number; w: number }; pull: number; state: 'THEREFORE_I_AM' };
  resonanceStrength: number;
  energyLevel: number;
  consensusReached: boolean;
}

interface SocraticSession {
  sessionId: string;
  startedAt: number;
  completedAt?: number;
  rounds: SocraticRound[];
  totalResonance: number;
  coherenceGrowth: number;
  consensusCount: number;
  outcome: 'RESONANT' | 'COLLAPSED' | 'INCOMPLETE';
}

interface SocraticSessionsData {
  totalSessions: number;
  sessions: SocraticSession[];
  lastSession: SocraticSession | null;
}

function SocraticTrainingSection() {
  const { toast } = useToast();
  const isReadOnly = useReadOnlyMode();
  const [expandedSessions, setExpandedSessions] = useState<Set<string>>(new Set());
  const [stopLossOverride, setStopLossOverride] = useState(false);
  const [showLegacy, setShowLegacy] = useState(false);

  // ==========================================================================
  // V3 SocraticDialogueEngine API (CANONICAL - C1 Migration)
  // ==========================================================================
  const { data: v3StatsData, isLoading: v3StatsLoading } = useQuery<{ success: boolean; data: SocraticV3StatsData }>({
    queryKey: ['/api/learning/socratic-dialogue/stats'],
    refetchInterval: 2000
  });

  const { data: v3LastData, isLoading: v3LastLoading } = useQuery<{ success: boolean; data: SocraticV3DialogueData }>({
    queryKey: ['/api/learning/socratic-dialogue/last'],
    refetchInterval: 5000
  });

  const v3EnableMutation = useMutation({
    mutationFn: () => apiRequest('POST', '/api/learning/socratic-dialogue/enable'),
    onSuccess: () => {
      toast({ title: "V3 Engine Enabled", description: "SocraticDialogueEngine autonomous mode active" });
      queryClient.invalidateQueries({ queryKey: ['/api/learning/socratic-dialogue/stats'] });
    },
    onError: (error: Error) => {
      toast({ title: "Enable Failed", description: error.message, variant: "destructive" });
    }
  });

  const v3DisableMutation = useMutation({
    mutationFn: () => apiRequest('POST', '/api/learning/socratic-dialogue/disable'),
    onSuccess: () => {
      toast({ title: "V3 Engine Disabled", description: "SocraticDialogueEngine autonomous mode paused" });
      queryClient.invalidateQueries({ queryKey: ['/api/learning/socratic-dialogue/stats'] });
    },
    onError: (error: Error) => {
      toast({ title: "Disable Failed", description: error.message, variant: "destructive" });
    }
  });

  const v3TriggerMutation = useMutation({
    mutationFn: () => apiRequest('POST', '/api/learning/socratic-dialogue/trigger'),
    onSuccess: () => {
      toast({ title: "V3 Dialogue Triggered", description: "Socratic dialogue initiated via V3 engine" });
      queryClient.invalidateQueries({ queryKey: ['/api/learning/socratic-dialogue/stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/learning/socratic-dialogue/last'] });
    },
    onError: (error: Error) => {
      toast({ title: "Trigger Failed", description: error.message, variant: "destructive" });
    }
  });

  // ==========================================================================
  // LEGACY V2 API (deprecated - shown in collapsible)
  // ==========================================================================
  const { data: statusData, isLoading: statusLoading } = useQuery<{ data: SocraticStatusData }>({
    queryKey: ['/api/learning/socratic/status'],
    refetchInterval: showLegacy ? 2000 : false,  // Only poll if visible
    enabled: showLegacy,
  });

  const { data: telemetryData, isLoading: telemetryLoading } = useQuery<{ data: SocraticTelemetryData }>({
    queryKey: ['/api/learning/socratic/telemetry'],
    refetchInterval: showLegacy ? 2000 : false,
    enabled: showLegacy,
  });

  const { data: sessionsData, isLoading: sessionsLoading } = useQuery<{ data: SocraticSessionsData }>({
    queryKey: ['/api/learning/socratic/sessions'],
    refetchInterval: showLegacy ? 2000 : false,
    enabled: showLegacy,
  });

  const startMutation = useMutation({
    mutationFn: () => apiRequest('POST', '/api/learning/socratic/start'),
    onSuccess: () => {
      toast({ title: "[Legacy] Socratic Training Started", description: "V2 autonomous dialogue training is now running" });
      queryClient.invalidateQueries({ queryKey: ['/api/learning/socratic/status'] });
    },
    onError: (error: Error) => {
      toast({ title: "Start Failed", description: error.message, variant: "destructive" });
    }
  });

  const stopMutation = useMutation({
    mutationFn: () => apiRequest('POST', '/api/learning/socratic/stop'),
    onSuccess: () => {
      toast({ title: "[Legacy] Socratic Training Stopped", description: "V2 autonomous dialogue training paused" });
      queryClient.invalidateQueries({ queryKey: ['/api/learning/socratic/status'] });
    },
    onError: (error: Error) => {
      toast({ title: "Stop Failed", description: error.message, variant: "destructive" });
    }
  });

  const triggerMutation = useMutation({
    mutationFn: () => apiRequest('POST', '/api/learning/socratic/trigger'),
    onSuccess: () => {
      toast({ title: "[Legacy] Session Triggered", description: "V2 single training session initiated" });
      queryClient.invalidateQueries({ queryKey: ['/api/learning/socratic/status'] });
      queryClient.invalidateQueries({ queryKey: ['/api/learning/socratic/sessions'] });
      queryClient.invalidateQueries({ queryKey: ['/api/learning/socratic/telemetry'] });
    },
    onError: (error: Error) => {
      toast({ title: "Trigger Failed", description: error.message, variant: "destructive" });
    }
  });
  
  // V3 Data (Canonical)
  const v3Stats = v3StatsData?.data;
  const v3Last = v3LastData?.data;

  // Legacy V2 Data (deprecated)
  const status = statusData?.data;
  const telemetry = telemetryData?.data;
  
  const stopLossCheck = checkTrainingStopLoss({
    totalSessions: status?.totalSessionsCompleted ?? 0,
    collapsedSessions: status?.collapsedSessionsCount ?? 0,
    resonantSessions: status?.resonantSessionsCount ?? 0,
    coherenceGain: telemetry?.totalCoherenceGain ?? 0,
    energySpent: telemetry?.cumulativeEnergySpent ?? 0,
  });
  
  const isStopLossBlocking = stopLossCheck.shouldStop && !stopLossOverride;

  const toggleSession = (sessionId: string) => {
    setExpandedSessions(prev => {
      const next = new Set(prev);
      if (next.has(sessionId)) {
        next.delete(sessionId);
      } else {
        next.add(sessionId);
      }
      return next;
    });
  };

  const sessions = sessionsData?.data?.sessions ?? [];

  // Show loading only for V3 (canonical)
  if (v3StatsLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardHeader className="pb-2"><Skeleton className="h-4 w-24" /></CardHeader>
            <CardContent><Skeleton className="h-8 w-16" /></CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const categoryDist = telemetry?.promptsUsed ?? { EXISTENCE: 0, COGNITION: 0, IDENTITY: 0, PURPOSE: 0 };
  const maxCategory = Math.max(...Object.values(categoryDist), 1);

  return (
    <div className="space-y-6">
      {/* V4 C1: Active Engine Banner */}
      <div className="bg-gradient-to-r from-cyan-900/30 to-purple-900/30 border border-cyan-500/50 rounded-lg p-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
          <span className="text-sm font-semibold text-cyan-300">
            Active Engine: SocraticDialogueEngine (V3)
          </span>
          {v3Stats?.isWired && (
            <Badge variant="outline" className="text-green-400 border-green-400/50 text-[10px]">
              WIRED
            </Badge>
          )}
        </div>
        <Badge 
          variant={v3Stats?.enabled ? "default" : "secondary"} 
          className={v3Stats?.enabled ? "bg-green-600 hover:bg-green-600" : ""}
        >
          {v3Stats?.enabled ? "Enabled" : "Disabled"}
        </Badge>
      </div>

      {/* V3 Stats Card - Primary Display */}
      <Card data-testid="card-socratic-v3-status">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-lg flex items-center gap-2">
              <GraduationCap className="h-5 w-5" />
              V3 Socratic Dialogue Status
            </CardTitle>
            <Badge 
              variant={v3Stats?.isRunning ? "default" : "secondary"} 
              className={v3Stats?.isRunning ? "bg-green-600 hover:bg-green-600" : ""}
              data-testid="badge-v3-running"
            >
              {v3Stats?.isRunning ? "Running" : "Idle"}
            </Badge>
          </div>
          <CardDescription>COGITO↔ERGO_SUM dialectic training with tightening metrics</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Primary V3 Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <span className="text-muted-foreground">Total Dialogues:</span>
              <span className="ml-2 font-semibold text-cyan-400" data-testid="text-v3-total">{v3Stats?.totalDialogues ?? 0}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Synthesis Rate:</span>
              <span className="ml-2 font-semibold text-green-400" data-testid="text-v3-synthesis">{((v3Stats?.synthesisRate ?? 0) * 100).toFixed(1)}%</span>
            </div>
            <div>
              <span className="text-muted-foreground">Anamnesis Rate:</span>
              <span className="ml-2 font-semibold text-purple-400" data-testid="text-v3-anamnesis">{((v3Stats?.anamnesisRate ?? 0) * 100).toFixed(1)}%</span>
            </div>
            <div>
              <span className="text-muted-foreground">Emergent Stmts:</span>
              <span className="ml-2 font-semibold text-yellow-400" data-testid="text-v3-emergent">{v3Stats?.totalEmergentStatements ?? 0}</span>
            </div>
          </div>

          {/* V3 Tightening & Overlap Metrics - Key L5 Metrics */}
          <div className="bg-slate-800/50 rounded-lg p-3 space-y-2">
            <div className="text-xs text-muted-foreground uppercase tracking-wider mb-2">L5 Tightening Metrics</div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Avg Tightening:</span>
                <span className={`ml-2 font-semibold ${(v3Stats?.avgTightening ?? 0) > 0.1 ? 'text-green-400' : 'text-yellow-400'}`}>
                  {(v3Stats?.avgTightening ?? 0).toFixed(4)}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">Voice Overlap:</span>
                <span className={`ml-2 font-semibold ${(v3Stats?.avgVoiceOverlap ?? 0.5) < 0.9 ? 'text-green-400' : 'text-red-400'}`}>
                  {((v3Stats?.avgVoiceOverlap ?? 0.5) * 100).toFixed(1)}%
                </span>
              </div>
            </div>
          </div>

          {/* V3 Controls */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-700">
            {isReadOnly && (
              <Badge variant="secondary" className="flex items-center gap-1">
                <EyeOff className="h-3 w-3" />
                Read-Only
              </Badge>
            )}
            {v3Stats?.enabled ? (
              <Button 
                size="sm" 
                variant="outline" 
                onClick={() => v3DisableMutation.mutate()} 
                disabled={isReadOnly || v3DisableMutation.isPending}
                data-testid="button-v3-disable"
              >
                <Square className="h-4 w-4 mr-1" />
                Disable
              </Button>
            ) : (
              <Button 
                size="sm" 
                variant="default" 
                onClick={() => v3EnableMutation.mutate()} 
                disabled={isReadOnly || v3EnableMutation.isPending}
                data-testid="button-v3-enable"
              >
                <Play className="h-4 w-4 mr-1" />
                Enable
              </Button>
            )}
            <Button 
              size="sm" 
              variant="outline" 
              onClick={() => v3TriggerMutation.mutate()} 
              disabled={isReadOnly || v3TriggerMutation.isPending}
              data-testid="button-v3-trigger"
            >
              <Zap className="h-4 w-4 mr-1" />
              Trigger Dialogue
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Recent V3 Dialogues */}
      {v3Stats?.recentDialogues && v3Stats.recentDialogues.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Recent Dialogues (V3)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {v3Stats.recentDialogues.map((d, idx) => (
                <div key={d.id} className="bg-slate-800/30 rounded p-2 text-sm">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono text-xs text-muted-foreground">{d.thesis.slice(0, 50)}...</span>
                    <div className="flex gap-1">
                      {d.reachedSynthesis && <Badge variant="outline" className="text-green-400 text-[10px]">SYNTH</Badge>}
                      {d.reachedAnamnesis && <Badge variant="outline" className="text-purple-400 text-[10px]">ANAM</Badge>}
                      {d.loopClosure && <Badge variant="outline" className="text-cyan-400 text-[10px]">LOOP</Badge>}
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-xs text-muted-foreground">
                    <span>Turns: {d.turns}</span>
                    <span>Coherence: {(d.finalCoherence * 100).toFixed(0)}%</span>
                    <span>JSD: {d.voiceDivergence.toFixed(4)}</span>
                    <span>Tightening: {d.tightening.toFixed(4)}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Legacy V2 Section - Collapsible */}
      <Card className="border-orange-500/30">
        <CardHeader className="cursor-pointer" onClick={() => setShowLegacy(!showLegacy)}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CardTitle className="text-base text-orange-400">
                Legacy V2 Controller (Deprecated)
              </CardTitle>
              <Badge variant="secondary" className="text-orange-400 border-orange-400/50 text-[10px]">
                DEPRECATED
              </Badge>
            </div>
            <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${showLegacy ? 'rotate-180' : ''}`} />
          </div>
          <CardDescription className="text-xs">
            Old SocraticTrainingController - use V3 engine for new training
          </CardDescription>
        </CardHeader>
        
        {showLegacy && (
          <CardContent className="space-y-4 border-t border-orange-500/20 pt-4">
            {/* Original V2 status display */}
            {statusLoading || telemetryLoading ? (
              <div className="text-center text-muted-foreground text-sm py-4">
                Loading legacy data...
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">Total Sessions:</span>
                    <span className="ml-2 font-semibold" data-testid="text-total-sessions">{status?.totalSessionsCompleted ?? 0}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Resonant:</span>
                    <span className="ml-2 font-semibold text-green-600" data-testid="text-resonant-count">{status?.resonantSessionsCount ?? 0}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Collapsed:</span>
                    <span className="ml-2 font-semibold text-red-600" data-testid="text-collapsed-count">{status?.collapsedSessionsCount ?? 0}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Avg Resonance:</span>
                    <span className="ml-2 font-semibold" data-testid="text-avg-resonance">{((telemetry?.averageResonance ?? 0) * 100).toFixed(1)}%</span>
                  </div>
                </div>
                {isStopLossBlocking && (
                  <div className="bg-red-950/50 border border-red-500/50 rounded p-3" data-testid="card-stop-loss-warning">
                    <div className="flex items-center gap-2 text-red-400 font-semibold mb-1">
                      <StopCircle className="h-4 w-4" />
                      Training Stop-Loss Triggered
                    </div>
                    <div className="text-sm text-red-300 mb-2">{stopLossCheck.reason}</div>
                    <div className="flex gap-2 items-center">
                      <span className="text-xs text-muted-foreground">Requires TGA1 override to continue.</span>
                      <Button 
                        size="sm" 
                        variant="outline" 
                        onClick={() => setStopLossOverride(true)}
                        className="text-xs"
                        data-testid="button-override-stop-loss"
                      >
                        TGA1 Override
                      </Button>
                    </div>
                  </div>
                )}
          
                {/* Legacy V2 Controls */}
                <div className="flex items-center justify-between gap-4 pt-2 border-t border-orange-500/20">
                  <div className="text-sm">
                    <span className="text-muted-foreground">Ticks until next:</span>
                    <span className="ml-2 font-mono" data-testid="text-ticks-next">{status?.ticksUntilNextSession ?? "N/A"}</span>
                  </div>
                  <div className="flex gap-2">
                    {status?.isRunning ? (
                      <Button 
                        size="sm" 
                        variant="outline" 
                        onClick={() => stopMutation.mutate()} 
                        disabled={isReadOnly || stopMutation.isPending}
                        data-testid="button-stop-training"
                        className="text-orange-400 border-orange-400/50"
                      >
                        <Square className="h-4 w-4 mr-1" />
                        Stop V2
                      </Button>
                    ) : (
                      <Button 
                        size="sm" 
                        variant="outline" 
                        onClick={() => startMutation.mutate()} 
                        disabled={isReadOnly || startMutation.isPending || isStopLossBlocking}
                        data-testid="button-start-training"
                        className="text-orange-400 border-orange-400/50"
                      >
                        <Play className="h-4 w-4 mr-1" />
                        Start V2
                      </Button>
                    )}
                    <Button 
                      size="sm" 
                      variant="outline" 
                      onClick={() => triggerMutation.mutate()} 
                      disabled={isReadOnly || triggerMutation.isPending || isStopLossBlocking}
                      data-testid="button-trigger-session"
                      className="text-orange-400 border-orange-400/50"
                    >
                      <Zap className="h-4 w-4 mr-1" />
                      Trigger V2
                    </Button>
                  </div>
                </div>

                {/* Legacy V2 Metrics */}
                <div className="grid gap-4 md:grid-cols-4 pt-2">
                  <div className="text-center p-2 bg-slate-800/30 rounded">
                    <div className="text-xs text-muted-foreground">Total Rounds</div>
                    <div className="font-semibold">{telemetry?.totalRoundsExecuted ?? 0}</div>
                  </div>
                  <div className="text-center p-2 bg-slate-800/30 rounded">
                    <div className="text-xs text-muted-foreground">Avg Consensus</div>
                    <div className="font-semibold">{((telemetry?.averageConsensusRate ?? 0) * 100).toFixed(1)}%</div>
                  </div>
                  <div className="text-center p-2 bg-slate-800/30 rounded">
                    <div className="text-xs text-muted-foreground">Coherence Gain</div>
                    <div className="font-semibold">{((telemetry?.totalCoherenceGain ?? 0)).toFixed(2)}</div>
                  </div>
                  <div className="text-center p-2 bg-slate-800/30 rounded">
                    <div className="text-xs text-muted-foreground">Energy Spent</div>
                    <div className="font-semibold">{((telemetry?.cumulativeEnergySpent ?? 0)).toFixed(2)}</div>
                  </div>
                </div>

                {/* Legacy V2 Category Distribution */}
                <div className="pt-2">
                  <div className="text-xs text-muted-foreground mb-2">Prompt Categories</div>
                  <div className="space-y-1">
                    {(['EXISTENCE', 'COGNITION', 'IDENTITY', 'PURPOSE'] as const).map((category) => {
                      const count = categoryDist[category];
                      const percentage = maxCategory > 0 ? (count / maxCategory) * 100 : 0;
                      return (
                        <div key={category} className="flex items-center gap-2 text-xs">
                          <span className="w-20">{category}</span>
                          <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-orange-500/50 transition-all duration-300" 
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                          <span className="w-8 text-right text-muted-foreground">{count}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Legacy V2 Recent Sessions (collapsed list) */}
                {sessions.length > 0 && (
                  <div className="pt-2">
                    <div className="text-xs text-muted-foreground mb-2">Recent V2 Sessions</div>
                    <div className="space-y-1 max-h-32 overflow-y-auto">
                      {sessions.slice(0, 3).map((session) => (
                        <div key={session.sessionId} className="flex items-center justify-between text-xs p-1 bg-slate-800/20 rounded">
                          <span className="font-mono truncate flex-1">{session.sessionId}</span>
                          <Badge 
                            variant={session.outcome === 'RESONANT' ? 'default' : 'destructive'}
                            className="text-[10px] ml-2"
                          >
                            {session.outcome}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        )}
      </Card>
    </div>
  );
}

export default function IntrospectionPage() {
  const [isReadOnlyMode, setIsReadOnlyMode] = useState(true);
  const [truthOverlayCollapsed, setTruthOverlayCollapsed] = useState(false);
  
  // V5 UI Integration: Get live truth frame from PAP stream
  const { percept } = usePAPStream();
  const truthFrame = percept?.truthFrame;
  
  return (
    <ReadOnlyContext.Provider value={isReadOnlyMode}>
      <div className="min-h-screen bg-background">
      {/* V5 UI Integration: L5 Truth Overlay - Always visible */}
      <TruthOverlay 
        truthFrame={truthFrame}
        collapsed={truthOverlayCollapsed}
        onToggle={() => setTruthOverlayCollapsed(!truthOverlayCollapsed)}
      />
      
      <header className="border-b sticky top-0 z-50 bg-background" data-testid="header-introspection">
        <div className="container flex h-14 items-center gap-4 px-4">
          <Link href="/">
            <span className="text-sm text-muted-foreground hover:text-primary transition-colors cursor-pointer" data-testid="link-pap">
              PAP Manifold
            </span>
          </Link>
          <span className="text-muted-foreground">/</span>
          <div className="flex items-center gap-2">
            <Eye className="h-5 w-5" data-testid="icon-eye" />
            <h1 className="font-semibold" data-testid="text-page-title">L5 Introspection</h1>
          </div>
          <div className="ml-auto flex items-center gap-4">
            <Link href="/chat">
              <span className="text-sm font-medium bg-primary/10 hover:bg-primary/20 text-primary px-3 py-1.5 rounded-md transition-colors cursor-pointer flex items-center gap-2" data-testid="link-chat">
                <MessageCircle className="h-4 w-4" />
                Chat with Organism
              </span>
            </Link>
            <Badge 
              variant={isReadOnlyMode ? "secondary" : "default"} 
              className={`cursor-pointer ${!isReadOnlyMode ? "bg-green-600 hover:bg-green-700" : ""}`}
              onClick={() => setIsReadOnlyMode(!isReadOnlyMode)}
              data-testid="badge-read-only"
            >
              {isReadOnlyMode ? (
                <><EyeOff className="h-3 w-3 mr-1" /> Read-Only Observer</>
              ) : (
                <><Lock className="h-3 w-3 mr-1" /> TGA1 Active</>
              )}
            </Badge>
          </div>
        </div>
      </header>

      <main className="container py-6 px-4" data-testid="main-content">
        <div className="mb-6">
          <h2 className="text-2xl font-bold tracking-tight" data-testid="text-main-heading">Constitutional State Monitor</h2>
          <p className="text-muted-foreground" data-testid="text-main-description">
            L5 constitutional governance and self-awareness pipeline. TGA1-gated actions available in L5 Observers tab.
          </p>
        </div>

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="grid w-full grid-cols-7" data-testid="tabs-introspection">
            <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
            <TabsTrigger value="self-awareness" data-testid="tab-self-awareness">Self-Awareness</TabsTrigger>
            <TabsTrigger value="l5-observers" data-testid="tab-l5-observers">L5 Observers</TabsTrigger>
            <TabsTrigger value="policies" data-testid="tab-policies">Policies</TabsTrigger>
            <TabsTrigger value="gates" data-testid="tab-gates">Gates</TabsTrigger>
            <TabsTrigger value="worm" data-testid="tab-worm">WORM</TabsTrigger>
            <TabsTrigger value="socratic" data-testid="tab-socratic">Socratic Training</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4">
            <OverviewSection />
          </TabsContent>

          <TabsContent value="self-awareness" className="space-y-4">
            <SelfAwarenessSection />
          </TabsContent>

          <TabsContent value="l5-observers" className="space-y-4">
            <L5ObserversSection />
          </TabsContent>

          <TabsContent value="policies" className="space-y-4">
            <PoliciesSection />
          </TabsContent>

          <TabsContent value="gates" className="space-y-4">
            <GatesSection />
          </TabsContent>

          <TabsContent value="worm" className="space-y-4">
            <WormSection />
          </TabsContent>

          <TabsContent value="socratic" className="space-y-4">
            <SocraticTrainingSection />
          </TabsContent>
        </Tabs>
      </main>
      </div>
    </ReadOnlyContext.Provider>
  );
}
