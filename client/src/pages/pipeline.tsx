import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Play, Plus, Trash2, Brain, TrendingUp, Database, Zap, CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

interface TrainingExample {
  input: string;
  response: string;
  phase: string;
}

interface TrainingMetrics {
  cacheSize: number;
  reinforcementWeights: Record<string, number>;
  avgCriticScore: number;
  avgLoss: number;
  totalExamples: number;
}

const ARC_PHASES = ['PROMPT', 'CLARIFICATION', 'CHALLENGE', 'REFLECTION', 'SYNTHESIS', 'AUDIT'];

export default function PipelinePage() {
  const queryClient = useQueryClient();
  const [examples, setExamples] = useState<TrainingExample[]>([
    { input: "", response: "", phase: "PROMPT" }
  ]);
  const [epochs, setEpochs] = useState(5);
  const [trainingLog, setTrainingLog] = useState<string[]>([]);

  const { data: metrics, isLoading: metricsLoading } = useQuery<TrainingMetrics>({
    queryKey: ['/api/biollm/training/metrics'],
    refetchInterval: 5000,
  });

  const { data: status } = useQuery({
    queryKey: ['/api/biollm/status'],
    refetchInterval: 10000,
  });

  const trainMutation = useMutation({
    mutationFn: async (data: { examples: TrainingExample[]; epochs: number }) => {
      setTrainingLog(prev => [...prev, `Starting training with ${data.examples.length} examples, ${data.epochs} epochs...`]);
      
      const res = await apiRequest('POST', '/api/biollm/feedback/train', data);
      return res.json();
    },
    onSuccess: (result) => {
      setTrainingLog(prev => [
        ...prev,
        `Training complete!`,
        `  Average Loss: ${result.avgLoss?.toFixed(4) || 'N/A'}`,
        `  Average CRITIC Score: ${(result.avgCriticScore * 100).toFixed(1)}%`,
        `  Examples Trained: ${result.examplesProcessed || examples.filter(e => e.input && e.response).length}`,
      ]);
      queryClient.invalidateQueries({ queryKey: ['/api/biollm/training/metrics'] });
      queryClient.invalidateQueries({ queryKey: ['/api/biollm/decoder/cache'] });
    },
    onError: (err) => {
      setTrainingLog(prev => [...prev, `Error: ${err}`]);
    }
  });

  const testMutation = useMutation({
    mutationFn: async (input: string) => {
      const res = await apiRequest('POST', '/api/biollm/feedback/infer', { text: input, arcPhase: 'PROMPT' });
      return res.json();
    },
  });

  const addExample = () => {
    setExamples([...examples, { input: "", response: "", phase: "PROMPT" }]);
  };

  const removeExample = (index: number) => {
    setExamples(examples.filter((_, i) => i !== index));
  };

  const updateExample = (index: number, field: keyof TrainingExample, value: string) => {
    const updated = [...examples];
    updated[index] = { ...updated[index], [field]: value };
    setExamples(updated);
  };

  const startTraining = () => {
    const validExamples = examples.filter(e => e.input.trim() && e.response.trim());
    if (validExamples.length === 0) {
      setTrainingLog(prev => [...prev, "Error: No valid training examples"]);
      return;
    }
    trainMutation.mutate({ examples: validExamples, epochs });
  };

  const loadPreset = (preset: string) => {
    if (preset === 'conversational') {
      setExamples([
        { input: "hello", response: "Hello! How can I help you today?", phase: "PROMPT" },
        { input: "hi", response: "Hi there! What would you like to discuss?", phase: "PROMPT" },
        { input: "hey", response: "Hey! What can I assist you with?", phase: "PROMPT" },
        { input: "how are you", response: "I'm doing well, thanks for asking! How can I help?", phase: "PROMPT" },
        { input: "what can you do", response: "I can help you explore neural networks, discuss concepts, or answer questions.", phase: "CLARIFICATION" },
        { input: "thanks", response: "You're welcome! Let me know if you need anything else.", phase: "SYNTHESIS" },
        { input: "goodbye", response: "Goodbye! It was nice chatting with you.", phase: "AUDIT" },
      ]);
    } else if (preset === 'qa') {
      setExamples([
        { input: "what is BioLLM", response: "BioLLM is a chromosome-based neural network that uses biological encoding instead of traditional weights.", phase: "CLARIFICATION" },
        { input: "how does it work", response: "It navigates a Library of Babel using activation signatures as coordinates, finding responses through topology rather than prediction.", phase: "CLARIFICATION" },
        { input: "what are chromosomes", response: "Chromosomes are collections of genes that encode neural operations. Each neuron has 23 pairs, like human cells.", phase: "CLARIFICATION" },
      ]);
    }
  };

  const reinforcementCount = metrics?.reinforcementWeights ? Object.keys(metrics.reinforcementWeights).length : 0;

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Brain className="h-6 w-6" />
            Training Pipeline
          </h1>
          <p className="text-muted-foreground">Train BioLLM to respond intelligently</p>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Cache Size</p>
                <p className="text-2xl font-bold">{metrics?.cacheSize || 0}</p>
              </div>
              <Database className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Reinforced Coords</p>
                <p className="text-2xl font-bold">{reinforcementCount}</p>
              </div>
              <TrendingUp className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Avg CRITIC Score</p>
                <p className="text-2xl font-bold">{metrics?.avgCriticScore ? `${(metrics.avgCriticScore * 100).toFixed(0)}%` : '-'}</p>
              </div>
              <Zap className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Total Trained</p>
                <p className="text-2xl font-bold">{metrics?.totalExamples || 0}</p>
              </div>
              <CheckCircle className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="train" className="space-y-4">
        <TabsList>
          <TabsTrigger value="train" data-testid="tab-train">Train</TabsTrigger>
          <TabsTrigger value="test" data-testid="tab-test">Test</TabsTrigger>
          <TabsTrigger value="logs" data-testid="tab-logs">Logs</TabsTrigger>
        </TabsList>

        <TabsContent value="train" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Training Examples</CardTitle>
                  <CardDescription>Add input/response pairs to train the decoder</CardDescription>
                </div>
                <div className="flex gap-2">
                  <Select onValueChange={loadPreset}>
                    <SelectTrigger className="w-40" data-testid="select-preset">
                      <SelectValue placeholder="Load preset" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="conversational">Conversational</SelectItem>
                      <SelectItem value="qa">Q&A Basics</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button variant="outline" onClick={addExample} data-testid="button-add-example">
                    <Plus className="h-4 w-4 mr-1" /> Add
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {examples.map((example, index) => (
                <div key={index} className="grid grid-cols-12 gap-2 items-start" data-testid={`example-row-${index}`}>
                  <div className="col-span-4">
                    <Input
                      placeholder="User input..."
                      value={example.input}
                      onChange={(e) => updateExample(index, 'input', e.target.value)}
                      data-testid={`input-example-${index}`}
                    />
                  </div>
                  <div className="col-span-5">
                    <Textarea
                      placeholder="Expected response..."
                      value={example.response}
                      onChange={(e) => updateExample(index, 'response', e.target.value)}
                      className="min-h-[40px] resize-none"
                      data-testid={`response-example-${index}`}
                    />
                  </div>
                  <div className="col-span-2">
                    <Select value={example.phase} onValueChange={(v) => updateExample(index, 'phase', v)}>
                      <SelectTrigger data-testid={`phase-example-${index}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ARC_PHASES.map(phase => (
                          <SelectItem key={phase} value={phase}>{phase}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="col-span-1">
                    <Button variant="ghost" size="icon" onClick={() => removeExample(index)} data-testid={`remove-example-${index}`}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}

              <div className="flex items-center justify-between pt-4 border-t">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">Epochs:</span>
                    <Input
                      type="number"
                      value={epochs}
                      onChange={(e) => setEpochs(parseInt(e.target.value) || 1)}
                      className="w-20"
                      min={1}
                      max={100}
                      data-testid="input-epochs"
                    />
                  </div>
                  <Badge variant="outline">
                    {examples.filter(e => e.input && e.response).length} valid examples
                  </Badge>
                </div>
                <Button 
                  onClick={startTraining} 
                  disabled={trainMutation.isPending}
                  data-testid="button-start-training"
                >
                  {trainMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Training...
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 mr-2" />
                      Start Training
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="test" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Test Responses</CardTitle>
              <CardDescription>Try inputs to see what the trained model responds</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2">
                <Input
                  placeholder="Type a test input..."
                  className="flex-1"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && e.currentTarget.value) {
                      testMutation.mutate(e.currentTarget.value);
                    }
                  }}
                  data-testid="input-test"
                />
                <Button 
                  onClick={() => {
                    const input = document.querySelector<HTMLInputElement>('[data-testid="input-test"]');
                    if (input?.value) testMutation.mutate(input.value);
                  }}
                  disabled={testMutation.isPending}
                  data-testid="button-test"
                >
                  Test
                </Button>
              </div>
              {testMutation.data && (
                <div className="mt-4 p-4 bg-muted rounded-lg space-y-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{testMutation.data.babelCoordinate}</Badge>
                    <Badge variant={testMutation.data.criticScore?.combinedScore > 0.5 ? "default" : "secondary"}>
                      CRITIC: {((testMutation.data.criticScore?.combinedScore || 0) * 100).toFixed(0)}%
                    </Badge>
                  </div>
                  <p className="text-sm">{testMutation.data.response}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="logs" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Training Logs</CardTitle>
              <CardDescription>History of training runs</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="bg-muted rounded-lg p-4 font-mono text-sm max-h-96 overflow-auto">
                {trainingLog.length === 0 ? (
                  <p className="text-muted-foreground">No training runs yet</p>
                ) : (
                  trainingLog.map((log, i) => (
                    <div key={i} className="py-1">
                      <span className="text-muted-foreground mr-2">[{i + 1}]</span>
                      {log}
                    </div>
                  ))
                )}
              </div>
              {trainingLog.length > 0 && (
                <Button 
                  variant="ghost" 
                  className="mt-2" 
                  onClick={() => setTrainingLog([])}
                  data-testid="button-clear-logs"
                >
                  Clear Logs
                </Button>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
