import { useParams, useLocation } from "wouter";
import { useTrainingSession, useGenerations, useStopTraining, useInference } from "@/hooks/use-training";
import { useChatInference, useReasoningInference, ReasoningTrace } from "@/hooks/use-dialogue";
import { Layout } from "@/components/layout";
import { StatusBadge } from "@/components/status-badge";
import { StatCard } from "@/components/stat-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Loader2, TrendingUp, Brain, Dna, StopCircle, ArrowLeft, Play, Activity, MessageCircle, Zap, GitBranch, ChevronRight } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";
import { cn } from "@/lib/utils";

export default function TrainingDetail() {
  const { id } = useParams();
  const sessionId = Number(id);
  const [, setLocation] = useLocation();
  
  const { data: session, isLoading: isSessionLoading } = useTrainingSession(sessionId);
  const { data: generations, isLoading: isGenerationsLoading } = useGenerations(sessionId);
  const stopMutation = useStopTraining();

  if (isSessionLoading || isGenerationsLoading) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center h-96 gap-4">
          <Loader2 className="w-12 h-12 text-primary animate-spin" />
          <p className="text-muted-foreground animate-pulse">Loading simulation data...</p>
        </div>
      </Layout>
    );
  }

  if (!session) {
    return (
      <Layout>
        <div className="text-center py-20">
          <h2 className="text-2xl font-bold">Session Not Found</h2>
          <Button variant="ghost" onClick={() => setLocation('/training')}>Back to list</Button>
        </div>
      </Layout>
    );
  }

  const latestGen = generations && generations.length > 0 ? generations[generations.length - 1] : null;
  const bestFitness = latestGen?.bestFitness ?? 0;
  const bestNeuron = latestGen?.bestNeuronData as any; // Type is jsonb in schema

  return (
    <Layout>
      {/* Header */}
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setLocation('/training')}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-3xl font-bold font-display">{session.taskName} Evolution</h1>
              <StatusBadge status={session.status} />
            </div>
            <p className="text-muted-foreground font-mono text-xs mt-1">ID: #{session.id.toString().padStart(4, '0')}</p>
          </div>
          <div className="ml-auto">
            {session.status === 'running' && (
              <Button 
                variant="destructive" 
                onClick={() => stopMutation.mutate(sessionId)}
                disabled={stopMutation.isPending}
              >
                <StopCircle className="w-4 h-4 mr-2" />
                Stop Training
              </Button>
            )}
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard 
            title="Current Generation" 
            value={generations?.length || 0} 
            icon={TrendingUp} 
            color="primary"
            isLive={session.status === 'running'}
          />
          <StatCard 
            title="Best Fitness" 
            value={bestFitness.toFixed(4)} 
            icon={Activity} 
            color="secondary"
            trend={bestFitness > 0.9 ? "Near Optimal" : "Evolving"}
            isLive={session.status === 'running'}
          />
          <StatCard 
            title="Population Size" 
            value={(session.config as any).populationSize || 50} 
            icon={Dna} 
            color="accent"
          />
          <StatCard 
            title="Chromosome Count" 
            value={bestNeuron?.chromosomes?.length || 23} 
            icon={Brain} 
            color="primary"
          />
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Chart Section */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="border-border bg-card/50 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="font-display flex items-center gap-2">
                  <Activity className="w-5 h-5 text-primary" /> Fitness History
                </CardTitle>
              </CardHeader>
              <CardContent className="h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={generations}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                    <XAxis 
                      dataKey="generationNumber" 
                      stroke="#888888" 
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis 
                      stroke="#888888" 
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                      domain={[0, 'auto']}
                    />
                    <Tooltip 
                      contentStyle={{ backgroundColor: 'rgba(17, 24, 39, 0.9)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }}
                      itemStyle={{ color: '#fff' }}
                    />
                    <Legend />
                    <Line 
                      type="monotone" 
                      dataKey="bestFitness" 
                      name="Best Fitness"
                      stroke="hsl(142, 71%, 45%)" 
                      strokeWidth={3}
                      dot={false}
                      activeDot={{ r: 6 }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="avgFitness" 
                      name="Average Fitness"
                      stroke="hsl(199, 89%, 48%)" 
                      strokeWidth={2}
                      strokeOpacity={0.5}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Neuron Inspector */}
            {bestNeuron && <NeuronInspector neuron={bestNeuron} />}
          </div>

          {/* Sidebar: Inference Playground */}
          <div className="lg:col-span-1 space-y-6">
             <InferencePlayground neuron={bestNeuron} task={session.taskName} />
          </div>
        </div>
      </div>
    </Layout>
  );
}

// --- Sub-components ---

function NeuronInspector({ neuron }: { neuron: any }) {
  // Mock visualization of chromosomes
  const chromosomes = neuron.chromosomes || [];

  return (
    <Card className="border-border bg-card/50">
      <CardHeader>
        <CardTitle className="font-display flex items-center gap-2">
          <Dna className="w-5 h-5 text-accent" /> Best Genome Structure
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-6 md:grid-cols-12 gap-2">
          {chromosomes.map((chrom: any, i: number) => (
            <TooltipWrapper key={i} content={`Chromosome ${i}: ${chrom.genes.length} Genes`}>
              <motion.div 
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.02 }}
                className={cn(
                  "h-12 rounded-md border flex items-center justify-center text-xs font-mono cursor-help transition-colors",
                  chrom.genes.length > 0 
                    ? "bg-accent/20 border-accent/40 text-accent hover:bg-accent/30" 
                    : "bg-muted/20 border-border text-muted-foreground"
                )}
              >
                {chrom.genes.length}
              </motion.div>
            </TooltipWrapper>
          ))}
        </div>
        <div className="mt-6 p-4 rounded-xl bg-black/20 font-mono text-xs text-muted-foreground overflow-x-auto">
          <p className="mb-2 text-foreground font-semibold">Active Genes Sample:</p>
          <pre>{JSON.stringify(chromosomes.slice(0, 3).map((c: any) => c.genes), null, 2)}</pre>
          <p className="mt-2 text-xs italic opacity-50">...showing first 3 chromosomes</p>
        </div>
      </CardContent>
    </Card>
  );
}

function InferencePlayground({ neuron, task }: { neuron: any, task: string }) {
  const inferenceMutation = useInference();
  const reasoningMutation = useReasoningInference();
  const [inputs, setInputs] = useState<string>("");
  const [textPrompt, setTextPrompt] = useState<string>("");
  const [result, setResult] = useState<number[] | null>(null);
  const [reasoningTrace, setReasoningTrace] = useState<ReasoningTrace | null>(null);
  const [expandedPhase, setExpandedPhase] = useState<string | null>(null);

  const isDialogue = task === 'Dialogue';
  const inputCount = task === 'XOR' ? 2 : task === 'CartPole' ? 4 : 5;
  const placeholder = task === 'XOR' ? "0, 1" : task === 'CartPole' ? "0.1, 0.01, -0.1, 0" : "1, 0, 1...";

  const handleRun = async () => {
    if (!neuron) return;
    
    const inputData = inputs.split(',').map(s => parseFloat(s.trim())).filter(n => !isNaN(n));
    
    if (inputData.length !== inputCount) {
      alert(`Expected ${inputCount} inputs for ${task}, got ${inputData.length}`);
      return;
    }

    try {
      const res = await inferenceMutation.mutateAsync({
        neuronData: neuron,
        input: inputData
      });
      setResult(res.output);
    } catch (e) {
      console.error(e);
    }
  };

  const handleReasoningTest = async () => {
    if (!neuron || !textPrompt.trim()) return;
    
    try {
      const trace = await reasoningMutation.mutateAsync({
        neuronData: neuron,
        prompt: textPrompt,
        maxLength: 200,
      });
      setReasoningTrace(trace);
    } catch (e: any) {
      console.error(e);
    }
  };

  const arcStageColors: Record<string, string> = {
    'PROMPT': 'bg-blue-500/20 border-blue-500/40 text-blue-400',
    'REFLECTION': 'bg-purple-500/20 border-purple-500/40 text-purple-400',
    'CHALLENGE': 'bg-orange-500/20 border-orange-500/40 text-orange-400',
    'CLARIFICATION': 'bg-cyan-500/20 border-cyan-500/40 text-cyan-400',
    'SYNTHESIS': 'bg-green-500/20 border-green-500/40 text-green-400',
    'AUDIT': 'bg-gray-500/20 border-gray-500/40 text-gray-400',
  };

  if (isDialogue) {
    return (
      <Card className="border-border bg-card/50 h-full overflow-auto">
        <CardHeader className="pb-3">
          <CardTitle className="font-display flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-secondary" /> Reasoning Topology
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium mb-1.5 block">
              Enter a prompt to trace reasoning
            </label>
            <Textarea 
              value={textPrompt} 
              onChange={e => setTextPrompt(e.target.value)}
              placeholder="What drives inflation in emerging markets?"
              className="bg-background/50 min-h-[60px]"
              data-testid="textarea-reasoning-prompt"
            />
          </div>

          <Button 
            className="w-full bg-secondary text-secondary-foreground hover:bg-secondary/90"
            onClick={handleReasoningTest}
            disabled={!neuron || reasoningMutation.isPending || !textPrompt.trim()}
            data-testid="button-reasoning-test"
          >
            {reasoningMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Zap className="w-4 h-4 mr-2" />}
            Trace Reasoning
          </Button>

          <AnimatePresence>
            {reasoningTrace && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="space-y-4"
              >
                <div className="flex items-center gap-1 flex-wrap">
                  <span className="text-xs text-muted-foreground mr-2">Arc:</span>
                  {reasoningTrace.arcProgression.map((stage, i) => (
                    <span key={i} className="flex items-center">
                      <span className={cn("px-2 py-0.5 rounded text-xs font-medium border", arcStageColors[stage])}>
                        {stage}
                      </span>
                      {i < reasoningTrace.arcProgression.length - 1 && (
                        <ChevronRight className="w-3 h-3 text-muted-foreground mx-0.5" />
                      )}
                    </span>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded bg-muted/30">
                    <p className="text-lg font-bold text-primary">{reasoningTrace.totalActiveGenes}</p>
                    <p className="text-xs text-muted-foreground">Genes Active</p>
                  </div>
                  <div className="p-2 rounded bg-muted/30">
                    <p className="text-lg font-bold text-accent">{reasoningTrace.totalChromosomesUsed}</p>
                    <p className="text-xs text-muted-foreground">Chromosomes</p>
                  </div>
                  <div className="p-2 rounded bg-muted/30">
                    <p className={cn("text-lg font-bold", reasoningTrace.firingThresholdReached ? "text-green-400" : "text-yellow-400")}>
                      {(reasoningTrace.membranePotential * 100).toFixed(0)}%
                    </p>
                    <p className="text-xs text-muted-foreground">Potential</p>
                  </div>
                </div>

                <div className="text-xs text-muted-foreground bg-muted/20 p-2 rounded">
                  Dominant: <span className="text-foreground font-medium">{reasoningTrace.dominantHomolog}</span> lineage
                  {reasoningTrace.firingThresholdReached && <span className="ml-2 text-green-400">FIRED</span>}
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Phase Trace</p>
                  {reasoningTrace.phases.map((phase, i) => (
                    <motion.div 
                      key={i}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="border border-border rounded-lg overflow-hidden"
                    >
                      <button
                        className="w-full p-2 flex items-center justify-between hover-elevate text-left"
                        onClick={() => setExpandedPhase(expandedPhase === phase.phaseName ? null : phase.phaseName)}
                        data-testid={`button-phase-${phase.phaseName.toLowerCase()}`}
                      >
                        <div className="flex items-center gap-2">
                          <span className={cn("px-1.5 py-0.5 rounded text-xs border", arcStageColors[phase.arcStage])}>
                            {phase.arcStage}
                          </span>
                          <span className="text-sm font-medium">{phase.phaseName}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={cn(
                            "text-xs font-mono",
                            phase.signalDelta > 0 ? "text-green-400" : phase.signalDelta < 0 ? "text-red-400" : "text-muted-foreground"
                          )}>
                            {phase.signalDelta > 0 ? '+' : ''}{(phase.signalDelta * 100).toFixed(1)}%
                          </span>
                          <ChevronRight className={cn(
                            "w-4 h-4 transition-transform",
                            expandedPhase === phase.phaseName && "rotate-90"
                          )} />
                        </div>
                      </button>
                      
                      <AnimatePresence>
                        {expandedPhase === phase.phaseName && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="border-t border-border"
                          >
                            <div className="p-2 text-xs space-y-2 bg-muted/10">
                              <p className="text-muted-foreground">{phase.processingNarrative}</p>
                              <div className="grid grid-cols-2 gap-1">
                                {phase.activations.slice(0, 4).map((act: any, j: number) => (
                                  <div key={j} className="p-1.5 rounded bg-background/50 border border-border">
                                    <p className="font-medium text-foreground truncate">{act.chromosomeName}</p>
                                    <p className="text-muted-foreground">
                                      {act.homolog} · {act.activeGenes}/{act.geneCount} genes
                                    </p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  ))}
                </div>

                <div className="p-3 rounded-xl bg-accent/10 border border-accent/20">
                  <p className="text-xs text-accent font-bold uppercase tracking-wider mb-1">Synthesis</p>
                  <p className="text-xs text-muted-foreground mb-2">{reasoningTrace.synthesisNarrative}</p>
                  <div className="mt-2 pt-2 border-t border-accent/20">
                    <p className="text-xs font-medium text-foreground">Generated Response:</p>
                    <p className="text-sm text-foreground/90 mt-1">{reasoningTrace.generatedResponse}</p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="pt-4 border-t border-border">
            <h4 className="text-xs font-medium mb-2 text-muted-foreground">Quick Prompts</h4>
            <div className="space-y-1">
              <Button variant="outline" size="sm" className="w-full justify-start text-xs h-auto py-1.5" onClick={() => setTextPrompt("What is the relationship between monetary policy and economic growth?")}>
                Monetary policy & growth
              </Button>
              <Button variant="outline" size="sm" className="w-full justify-start text-xs h-auto py-1.5" onClick={() => setTextPrompt("How do neural networks learn representations?")}>
                Neural network learning
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Non-dialogue tasks - show numeric vector interface
  return (
    <Card className="border-border bg-card/50 h-full">
      <CardHeader>
        <CardTitle className="font-display flex items-center gap-2">
          <Brain className="w-5 h-5 text-secondary" /> Test Model
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <label className="text-sm font-medium mb-1.5 block">
            Input Vector ({inputCount} values)
          </label>
          <Input 
            value={inputs} 
            onChange={e => setInputs(e.target.value)}
            placeholder={placeholder}
            className="font-mono bg-background/50"
          />
          <p className="text-xs text-muted-foreground mt-1.5">
            Comma separated numbers
          </p>
        </div>

        <Button 
          className="w-full bg-secondary text-secondary-foreground hover:bg-secondary/90"
          onClick={handleRun}
          disabled={!neuron || inferenceMutation.isPending}
        >
          {inferenceMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Play className="w-4 h-4 mr-2" />}
          Run Inference
        </Button>

        {result && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-6 p-4 rounded-xl bg-primary/10 border border-primary/20"
          >
            <p className="text-xs text-primary font-bold uppercase tracking-wider mb-2">Network Output</p>
            <div className="font-mono text-xl text-primary-foreground font-bold">
              [{result.map(n => n.toFixed(4)).join(', ')}]
            </div>
          </motion.div>
        )}

        <div className="mt-8 pt-8 border-t border-border">
          <h4 className="text-sm font-medium mb-2">Example Cases</h4>
          <div className="space-y-2">
             {task === 'XOR' && (
               <>
                 <Button variant="outline" size="sm" className="w-full justify-between font-mono text-xs" onClick={() => setInputs("0, 0")}>
                   <span>Input: 0, 0</span> <span className="text-muted-foreground">Exp: 0</span>
                 </Button>
                 <Button variant="outline" size="sm" className="w-full justify-between font-mono text-xs" onClick={() => setInputs("0, 1")}>
                   <span>Input: 0, 1</span> <span className="text-muted-foreground">Exp: 1</span>
                 </Button>
                 <Button variant="outline" size="sm" className="w-full justify-between font-mono text-xs" onClick={() => setInputs("1, 0")}>
                   <span>Input: 1, 0</span> <span className="text-muted-foreground">Exp: 1</span>
                 </Button>
                 <Button variant="outline" size="sm" className="w-full justify-between font-mono text-xs" onClick={() => setInputs("1, 1")}>
                   <span>Input: 1, 1</span> <span className="text-muted-foreground">Exp: 0</span>
                 </Button>
               </>
             )}
             {task !== 'XOR' && (
                <p className="text-xs text-muted-foreground italic">No presets for this task.</p>
             )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

import { TooltipProvider, Tooltip as UITooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";

function TooltipWrapper({ children, content }: { children: React.ReactNode, content: string }) {
  return (
    <TooltipProvider>
      <UITooltip>
        <TooltipTrigger asChild>
          {children}
        </TooltipTrigger>
        <TooltipContent>
          <p>{content}</p>
        </TooltipContent>
      </UITooltip>
    </TooltipProvider>
  );
}
