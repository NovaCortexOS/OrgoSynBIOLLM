import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  BarChart, Bar, Cell
} from "recharts";
import { 
  CheckCircle, XCircle, AlertTriangle, Activity, GitBranch, 
  Layers, TrendingUp, FlaskConical, RefreshCw, ArrowLeft
} from "lucide-react";
import { Link } from "wouter";

interface PoggioOverview {
  theoremStatus: {
    dimensionBoundMaintained: boolean;
    binaryTreeValid: boolean;
    compressionRatio: number;
    poggioTheoryConfirmed: boolean;
  };
  effectiveDimension: {
    targetDimension: number;
    statsByLevel: Array<{
      level: number;
      avgEffectiveDimension: number;
      maxEffectiveDimension: number;
      basinCount: number;
      dimensionBoundViolations: number;
    }>;
    violations: number;
    worstLevel: number;
    worstDimension: number;
  };
  complexity: {
    n: number;
    d: number;
    m: number;
    epsilon: number;
    shallowBound: number;
    deepBound: number;
    actualBasins: number;
    compressionRatio: number;
  };
  treeStructure: {
    isValid: boolean;
    totalBasins: number;
    l1Primitives: number;
    properBinaryNodes: number;
    violations: Array<{
      basinId: string;
      anchor: string;
      parentCount: number;
      issue: string;
    }>;
    levels: Array<{ level: number; count: number; avgChildren: number }>;
    maxDepth: number;
    isBalanced: boolean;
  };
}

interface ScalingCurvePoint {
  n: number;
  shallow: number;
  deep: number;
}

interface AblationComparison {
  hierarchicalResult: {
    accuracy: number;
    basinsUsed: number;
    avgRoutingTime: number;
  };
  flatResult: {
    accuracy: number;
    basinsUsed: number;
    avgRoutingTime: number;
  };
  accuracyGap: number;
  efficiencyGap: number;
  poggioTheoryConfirmed: boolean;
}

export default function PoggioPage() {
  const { data: overview, isLoading: overviewLoading } = useQuery<{ success: boolean; data: PoggioOverview }>({
    queryKey: ['/api/poggio/overview'],
    refetchInterval: 10000,
  });

  const { data: scalingData } = useQuery<{ success: boolean; data: { scalingCurve: ScalingCurvePoint[] } }>({
    queryKey: ['/api/poggio/scaling-curve'],
  });

  const ablationMutation = useMutation({
    mutationFn: async () => {
      return apiRequest('POST', '/api/poggio/ablation', { queryCount: 50 });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/poggio'] });
    },
  });

  const poggioData = overview?.data;
  const scalingCurve = scalingData?.data?.scalingCurve ?? [];

  if (overviewLoading) {
    return (
      <div className="min-h-screen bg-background p-6 flex items-center justify-center" data-testid="poggio-loading">
        <div className="text-center">
          <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-4 text-muted-foreground" />
          <p className="text-muted-foreground">Loading Poggio Theorem Metrics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background" data-testid="poggio-page">
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-14 items-center gap-4">
          <Link href="/">
            <Button variant="ghost" size="icon" data-testid="button-back">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div className="flex-1">
            <h1 className="text-lg font-semibold">Poggio Theorem Proof System</h1>
            <p className="text-xs text-muted-foreground">MIT Paper Empirical Verification</p>
          </div>
          <Badge 
            variant={poggioData?.theoremStatus.poggioTheoryConfirmed ? "default" : "destructive"}
            className="gap-1"
            data-testid="badge-theorem-status"
          >
            {poggioData?.theoremStatus.poggioTheoryConfirmed ? (
              <><CheckCircle className="h-3 w-3" /> Theory Confirmed</>
            ) : (
              <><XCircle className="h-3 w-3" /> Theory Unconfirmed</>
            )}
          </Badge>
        </div>
      </header>

      <main className="container py-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card data-testid="card-primitives">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">L1 Primitives (n)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" data-testid="text-primitives-count">
                {poggioData?.complexity.n ?? 0}
              </div>
              <p className="text-xs text-muted-foreground">Base concepts</p>
            </CardContent>
          </Card>

          <Card data-testid="card-dimension">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Effective Dimension (d)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <span className="text-2xl font-bold" data-testid="text-dimension">{poggioData?.complexity.d ?? 2}</span>
                {poggioData?.effectiveDimension.violations === 0 ? (
                  <CheckCircle className="h-5 w-5 text-green-500" />
                ) : (
                  <AlertTriangle className="h-5 w-5 text-yellow-500" />
                )}
              </div>
              <p className="text-xs text-muted-foreground">Target: d ≤ 2</p>
            </CardContent>
          </Card>

          <Card data-testid="card-compression">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Compression Ratio</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" data-testid="text-compression">
                {poggioData?.complexity.compressionRatio?.toExponential(2) ?? '—'}
              </div>
              <p className="text-xs text-muted-foreground">Shallow / Deep cost</p>
            </CardContent>
          </Card>

          <Card data-testid="card-basins">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Basins</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" data-testid="text-total-basins">
                {poggioData?.treeStructure.totalBasins ?? 0}
              </div>
              <p className="text-xs text-muted-foreground">
                {poggioData?.treeStructure.properBinaryNodes ?? 0} binary nodes
              </p>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="complexity" className="space-y-4">
          <TabsList>
            <TabsTrigger value="complexity" className="gap-1" data-testid="tab-complexity">
              <TrendingUp className="h-4 w-4" /> Complexity
            </TabsTrigger>
            <TabsTrigger value="dimension" className="gap-1" data-testid="tab-dimension">
              <Layers className="h-4 w-4" /> Dimension
            </TabsTrigger>
            <TabsTrigger value="tree" className="gap-1" data-testid="tab-tree">
              <GitBranch className="h-4 w-4" /> Binary Tree
            </TabsTrigger>
            <TabsTrigger value="ablation" className="gap-1" data-testid="tab-ablation">
              <FlaskConical className="h-4 w-4" /> Ablation
            </TabsTrigger>
          </TabsList>

          <TabsContent value="complexity" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Complexity Scaling: Deep vs Shallow</CardTitle>
                <CardDescription>
                  Poggio's Theorem 2: Deep networks achieve O(n) while shallow need O(ε^(-n/m))
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[400px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={scalingCurve.slice(0, 50)}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis 
                        dataKey="n" 
                        label={{ value: 'Number of Primitives (n)', position: 'bottom' }}
                        className="text-xs"
                      />
                      <YAxis 
                        label={{ value: 'log₁₀(Complexity)', angle: -90, position: 'insideLeft' }}
                        className="text-xs"
                      />
                      <Tooltip 
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          return (
                            <div className="bg-popover border rounded-md p-2 text-xs">
                              <p>n = {payload[0].payload.n}</p>
                              <p className="text-red-500">Shallow: 10^{payload[0].payload.shallow.toFixed(1)}</p>
                              <p className="text-green-500">Deep: 10^{payload[0].payload.deep.toFixed(1)}</p>
                            </div>
                          );
                        }}
                      />
                      <Legend />
                      <Line 
                        type="monotone" 
                        dataKey="shallow" 
                        stroke="#ef4444" 
                        name="Shallow O(ε^(-n/m))"
                        strokeWidth={2}
                        dot={false}
                      />
                      <Line 
                        type="monotone" 
                        dataKey="deep" 
                        stroke="#22c55e" 
                        name="Deep O(|V|·ε^(-d/m))"
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
                  <div className="p-3 bg-red-500/10 rounded-md">
                    <p className="font-medium text-red-500">Shallow Network</p>
                    <p className="text-muted-foreground">
                      Requires 10^{(poggioData?.complexity.n ?? 0) / 2} parameters
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">Curse of dimensionality</p>
                  </div>
                  <div className="p-3 bg-green-500/10 rounded-md">
                    <p className="font-medium text-green-500">Deep Network (BioLLM)</p>
                    <p className="text-muted-foreground">
                      Requires ~{poggioData?.complexity.actualBasins ?? 0} basins
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">Compositional structure</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="dimension" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Effective Dimension by Level</CardTitle>
                <CardDescription>
                  Poggio's key insight: locality (d=2) is the source of exponential advantage
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={poggioData?.effectiveDimension.statsByLevel ?? []}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="level" label={{ value: 'Hierarchy Level', position: 'bottom' }} />
                      <YAxis label={{ value: 'Avg Effective Dimension', angle: -90, position: 'insideLeft' }} />
                      <Tooltip />
                      <Bar dataKey="avgEffectiveDimension" name="Avg Dimension">
                        {(poggioData?.effectiveDimension.statsByLevel ?? []).map((entry, index) => (
                          <Cell 
                            key={`cell-${index}`} 
                            fill={entry.avgEffectiveDimension <= 2 ? '#22c55e' : '#ef4444'} 
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-4 space-y-2">
                  {(poggioData?.effectiveDimension.statsByLevel ?? []).map((level) => (
                    <div key={level.level} className="flex items-center gap-4 p-2 rounded-md bg-muted/50">
                      <Badge variant="outline">L{level.level}</Badge>
                      <div className="flex-1">
                        <Progress 
                          value={Math.min(100, (level.avgEffectiveDimension / 4) * 100)} 
                          className="h-2"
                        />
                      </div>
                      <span className="text-sm font-mono w-20 text-right">
                        d = {level.avgEffectiveDimension.toFixed(2)}
                      </span>
                      <span className="text-sm text-muted-foreground w-24">
                        {level.basinCount} basins
                      </span>
                      {level.dimensionBoundViolations > 0 ? (
                        <Badge variant="destructive">{level.dimensionBoundViolations} violations</Badge>
                      ) : (
                        <Badge variant="outline" className="text-green-500 border-green-500">OK</Badge>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="tree" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Binary Tree Structure</CardTitle>
                <CardDescription>
                  Poggio Figure 1(b): f(x) = h₃(h₂₁(h₁₁(x₁,x₂), h₁₂(x₃,x₄)), ...)
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div className="p-4 border rounded-md">
                    <div className="flex items-center gap-2 mb-2">
                      {poggioData?.treeStructure.isValid ? (
                        <CheckCircle className="h-5 w-5 text-green-500" />
                      ) : (
                        <XCircle className="h-5 w-5 text-red-500" />
                      )}
                      <span className="font-medium">
                        {poggioData?.treeStructure.isValid ? 'Valid Binary Tree' : 'Invalid Structure'}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {poggioData?.treeStructure.violations?.length ?? 0} violations detected
                    </p>
                  </div>
                  <div className="p-4 border rounded-md">
                    <div className="flex items-center gap-2 mb-2">
                      {poggioData?.treeStructure.isBalanced ? (
                        <CheckCircle className="h-5 w-5 text-green-500" />
                      ) : (
                        <AlertTriangle className="h-5 w-5 text-yellow-500" />
                      )}
                      <span className="font-medium">
                        {poggioData?.treeStructure.isBalanced ? 'Balanced' : 'Unbalanced'}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Max depth: {poggioData?.treeStructure.maxDepth ?? 0}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="font-medium text-sm">Level Distribution</h4>
                  {(poggioData?.treeStructure.levels ?? []).map((level) => (
                    <div key={level.level} className="flex items-center gap-4 p-2 rounded-md bg-muted/50">
                      <Badge variant="outline" className="w-12 justify-center">L{level.level}</Badge>
                      <div className="flex-1 flex items-center gap-2">
                        {Array.from({ length: Math.min(20, level.count) }).map((_, i) => (
                          <div 
                            key={i} 
                            className="w-3 h-3 rounded-full bg-primary/70"
                            title={`Basin ${i + 1}`}
                          />
                        ))}
                        {level.count > 20 && (
                          <span className="text-xs text-muted-foreground">+{level.count - 20} more</span>
                        )}
                      </div>
                      <span className="text-sm w-24 text-right">{level.count} basins</span>
                      <span className="text-sm text-muted-foreground w-32">
                        avg {level.avgChildren.toFixed(1)} children
                      </span>
                    </div>
                  ))}
                </div>

                {(poggioData?.treeStructure.violations?.length ?? 0) > 0 && (
                  <div className="mt-4">
                    <h4 className="font-medium text-sm text-red-500 mb-2">Violations</h4>
                    <div className="space-y-1 max-h-40 overflow-y-auto">
                      {poggioData?.treeStructure.violations?.map((v, i) => (
                        <div key={i} className="text-xs p-2 bg-red-500/10 rounded">
                          <span className="font-mono">{v.anchor}</span>: {v.issue}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="ablation" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Ablation Testing</CardTitle>
                <CardDescription>
                  Compare hierarchical (deep) vs flat (shallow) routing to prove the theory
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4 mb-6">
                  <Button 
                    onClick={() => ablationMutation.mutate()}
                    disabled={ablationMutation.isPending}
                    data-testid="button-run-ablation"
                  >
                    {ablationMutation.isPending ? (
                      <><RefreshCw className="h-4 w-4 mr-2 animate-spin" /> Running...</>
                    ) : (
                      <><FlaskConical className="h-4 w-4 mr-2" /> Run Ablation Test</>
                    )}
                  </Button>
                  {ablationMutation.data && (
                    <Badge 
                      variant={(ablationMutation.data as any).data?.poggioTheoryConfirmed ? "default" : "destructive"}
                    >
                      {(ablationMutation.data as any).data?.poggioTheoryConfirmed 
                        ? "Theory Confirmed!" 
                        : "Theory Not Confirmed"}
                    </Badge>
                  )}
                </div>

                {ablationMutation.data && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 border rounded-md bg-green-500/5 border-green-500/30">
                      <h4 className="font-medium text-green-500 mb-2">Hierarchical (Deep)</h4>
                      <div className="space-y-1 text-sm">
                        <p>Accuracy: {((ablationMutation.data as any).data?.comparison?.hierarchicalResult?.accuracy * 100).toFixed(1)}%</p>
                        <p>Basins Used: {(ablationMutation.data as any).data?.comparison?.hierarchicalResult?.basinsUsed}</p>
                        <p>Avg Time: {(ablationMutation.data as any).data?.comparison?.hierarchicalResult?.avgRoutingTime.toFixed(2)}ms</p>
                      </div>
                    </div>
                    <div className="p-4 border rounded-md bg-red-500/5 border-red-500/30">
                      <h4 className="font-medium text-red-500 mb-2">Flat (Shallow)</h4>
                      <div className="space-y-1 text-sm">
                        <p>Accuracy: {((ablationMutation.data as any).data?.comparison?.flatResult?.accuracy * 100).toFixed(1)}%</p>
                        <p>Basins Used: {(ablationMutation.data as any).data?.comparison?.flatResult?.basinsUsed}</p>
                        <p>Avg Time: {(ablationMutation.data as any).data?.comparison?.flatResult?.avgRoutingTime.toFixed(2)}ms</p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="mt-6 p-4 bg-muted/50 rounded-md">
                  <h4 className="font-medium mb-2">Theory Explanation</h4>
                  <p className="text-sm text-muted-foreground">
                    If hierarchical routing outperforms flat routing, it empirically confirms Poggio's theorem:
                    deep compositional networks with bounded fan-in (d=2) avoid the curse of dimensionality.
                    The flat approach represents a "shallow" network that must examine all primitives,
                    while the hierarchical approach exploits the binary tree structure.
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <Card className="bg-muted/30">
          <CardHeader>
            <CardTitle className="text-base">MIT Paper Reference</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            <p className="mb-2">
              <strong>Poggio, Mhaskar, Rosasco, Miranda, Liao (2017)</strong>
            </p>
            <p>
              "Why and When Can Deep—but Not Shallow—Networks Avoid the Curse of Dimensionality: A Review"
            </p>
            <p className="mt-2 text-xs">
              Key insight: Deep networks with hierarchical locality (d=2 fan-in) achieve O(n) complexity
              instead of O(ε^(-n/m)), an exponential improvement for compositional functions.
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
