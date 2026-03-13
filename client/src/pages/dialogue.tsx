import { useState } from "react";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDialogueCorpora, useDialogueTurns, useCreateCorpus, useImportTranscript, useChatInference } from "@/hooks/use-dialogue";
import { useStartTraining } from "@/hooks/use-training";
import { useToast } from "@/hooks/use-toast";
import { MessageCircle, Upload, Play, Send, User, Bot, Database, Plus, Loader2, Activity } from "lucide-react";
import TelemetryDashboard from "@/components/TelemetryDashboard";
import { motion, AnimatePresence } from "framer-motion";

export default function Dialogue() {
  const { toast } = useToast();
  const { data: corpora, isLoading: corporaLoading } = useDialogueCorpora();
  const [selectedCorpusId, setSelectedCorpusId] = useState<number | null>(null);
  const { data: turns } = useDialogueTurns(selectedCorpusId);
  
  const createCorpusMutation = useCreateCorpus();
  const importMutation = useImportTranscript();
  const startTrainingMutation = useStartTraining();
  const chatMutation = useChatInference();
  
  const [newCorpusName, setNewCorpusName] = useState("");
  const [importText, setImportText] = useState("");
  const [importName, setImportName] = useState("");
  const [importFormat, setImportFormat] = useState<'plain' | 'json' | 'chatgpt' | 'arc' | 'semantic'>('semantic');
  
  const [chatInput, setChatInput] = useState("");
  const [chatHistory, setChatHistory] = useState<Array<{ role: 'human' | 'ai', content: string }>>([]);
  const [trainedNeuron, setTrainedNeuron] = useState<any>(null);
  const [neuronJson, setNeuronJson] = useState("");
  
  const handleCreateCorpus = async () => {
    if (!newCorpusName.trim()) return;
    try {
      await createCorpusMutation.mutateAsync({ name: newCorpusName });
      setNewCorpusName("");
      toast({ title: "Corpus created", description: "New dialogue corpus ready for training data." });
    } catch (e) {
      toast({ title: "Error", description: "Failed to create corpus", variant: "destructive" });
    }
  };
  
  const handleImport = async () => {
    if (!importText.trim() || !importName.trim()) return;
    try {
      const result = await importMutation.mutateAsync({
        name: importName,
        transcript: importText,
        format: importFormat,
      });
      setImportText("");
      setImportName("");
      setImportFormat('semantic');
      toast({ 
        title: "Import complete", 
        description: `Imported ${result.turnsImported} dialogue turns${importFormat === 'semantic' ? ' with semantic arc analysis' : importFormat === 'arc' ? ' with arc structure' : ''}.` 
      });
    } catch (e: any) {
      toast({ 
        title: "Import failed", 
        description: e?.message || "Failed to import transcript", 
        variant: "destructive" 
      });
    }
  };
  
  const handleStartTraining = async (corpusId: number) => {
    try {
      await startTrainingMutation.mutateAsync({
        taskName: 'Dialogue',
        populationSize: 50,
        generations: 100,
        corpusId: corpusId,
      });
      toast({ title: "Training started", description: "Evolving neurons on real dialogue data..." });
    } catch (e: any) {
      toast({ 
        title: "Training failed", 
        description: e?.message || "Failed to start training", 
        variant: "destructive" 
      });
    }
  };
  
  const handleChat = async () => {
    if (!chatInput.trim() || !trainedNeuron) return;
    
    const userMessage = chatInput;
    setChatHistory(prev => [...prev, { role: 'human', content: userMessage }]);
    setChatInput("");
    
    try {
      const result = await chatMutation.mutateAsync({
        neuronData: trainedNeuron,
        prompt: userMessage,
        maxLength: 128,
      });
      setChatHistory(prev => [...prev, { role: 'ai', content: result.response || '...' }]);
    } catch (e) {
      setChatHistory(prev => [...prev, { role: 'ai', content: '[Generation failed]' }]);
    }
  };
  
  return (
    <Layout>
      <div className="space-y-8">
        <div>
          <h1 className="text-4xl font-bold font-display text-foreground">Dialogic Training</h1>
          <p className="text-muted-foreground mt-2 text-lg">
            Train BioNeurons on recursive dialogue loops. Import transcripts, evolve architectures.
          </p>
        </div>
        
        <Tabs defaultValue="corpus" className="space-y-6">
          <TabsList className="grid w-full max-w-lg grid-cols-4">
            <TabsTrigger value="corpus" data-testid="tab-corpus">
              <Database className="w-4 h-4 mr-2" /> Corpus
            </TabsTrigger>
            <TabsTrigger value="import" data-testid="tab-import">
              <Upload className="w-4 h-4 mr-2" /> Import
            </TabsTrigger>
            <TabsTrigger value="chat" data-testid="tab-chat">
              <MessageCircle className="w-4 h-4 mr-2" /> Chat
            </TabsTrigger>
            <TabsTrigger value="telemetry" data-testid="tab-telemetry">
              <Activity className="w-4 h-4 mr-2" /> Telemetry
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="corpus" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="border-border bg-card/50">
                <CardHeader>
                  <CardTitle className="font-display flex items-center gap-2">
                    <Database className="w-5 h-5 text-primary" /> Dialogue Corpora
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex gap-2">
                    <Input
                      placeholder="New corpus name..."
                      value={newCorpusName}
                      onChange={(e) => setNewCorpusName(e.target.value)}
                      data-testid="input-corpus-name"
                    />
                    <Button 
                      onClick={handleCreateCorpus} 
                      disabled={createCorpusMutation.isPending}
                      data-testid="button-create-corpus"
                    >
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>
                  
                  <ScrollArea className="h-[300px]">
                    {corporaLoading ? (
                      <div className="flex items-center justify-center h-full">
                        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                      </div>
                    ) : corpora && corpora.length > 0 ? (
                      <div className="space-y-2">
                        {corpora.map(corpus => (
                          <div 
                            key={corpus.id}
                            onClick={() => setSelectedCorpusId(corpus.id)}
                            className={`p-4 rounded-lg border cursor-pointer transition-all ${
                              selectedCorpusId === corpus.id 
                                ? 'border-primary bg-primary/10' 
                                : 'border-border hover:border-primary/50'
                            }`}
                            data-testid={`corpus-item-${corpus.id}`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <p className="font-medium truncate">{corpus.name}</p>
                                <div className="flex items-center gap-2 mt-1 flex-wrap">
                                  <span className="text-xs text-muted-foreground">
                                    {corpus.totalTurns || 0} turns
                                  </span>
                                  {corpus.arcType && (
                                    <Badge variant="secondary" className="text-xs">
                                      {corpus.arcType}
                                    </Badge>
                                  )}
                                  {corpus.insightEmerged && (
                                    <Badge variant="outline" className="text-xs text-accent border-accent">
                                      Insight T{corpus.insightTurn}
                                    </Badge>
                                  )}
                                </div>
                              </div>
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleStartTraining(corpus.id);
                                }}
                                disabled={startTrainingMutation.isPending}
                                data-testid={`button-train-${corpus.id}`}
                              >
                                <Play className="w-3 h-3 mr-1" /> Train
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-10 text-muted-foreground">
                        No corpora yet. Create one or import a transcript.
                      </div>
                    )}
                  </ScrollArea>
                </CardContent>
              </Card>
              
              <Card className="border-border bg-card/50">
                <CardHeader>
                  <CardTitle className="font-display flex items-center gap-2">
                    <MessageCircle className="w-5 h-5 text-accent" /> Dialogue Preview
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[350px]">
                    {turns && turns.length > 0 ? (
                      <div className="space-y-3">
                        <AnimatePresence>
                          {turns.map((turn, i) => (
                            <motion.div
                              key={turn.id}
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: i * 0.05 }}
                              className={`flex gap-3 ${turn.role === 'ai' ? 'flex-row-reverse' : ''}`}
                            >
                              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                                turn.role === 'human' ? 'bg-primary/20' : 'bg-accent/20'
                              }`}>
                                {turn.role === 'human' ? (
                                  <User className="w-4 h-4 text-primary" />
                                ) : (
                                  <Bot className="w-4 h-4 text-accent" />
                                )}
                              </div>
                              <div className={`flex-1 p-3 rounded-lg ${
                                turn.role === 'human' 
                                  ? 'bg-background border border-border' 
                                  : 'bg-accent/10 border border-accent/20'
                              }`}>
                                {turn.turnFunction && (
                                  <Badge variant="outline" className="text-xs mb-1">
                                    {turn.turnFunction}
                                  </Badge>
                                )}
                                <p className="text-sm">{turn.content}</p>
                              </div>
                            </motion.div>
                          ))}
                        </AnimatePresence>
                      </div>
                    ) : (
                      <div className="text-center py-10 text-muted-foreground">
                        {selectedCorpusId ? 'No turns in this corpus yet.' : 'Select a corpus to view dialogue.'}
                      </div>
                    )}
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
          
          <TabsContent value="import" className="space-y-6">
            <Card className="border-border bg-card/50">
              <CardHeader>
                <CardTitle className="font-display flex items-center gap-2">
                  <Upload className="w-5 h-5 text-primary" /> Import Dialogue Transcript
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  placeholder="Corpus name..."
                  value={importName}
                  onChange={(e) => setImportName(e.target.value)}
                  data-testid="input-import-name"
                />
                <Textarea
                  placeholder={`Paste your dialogue transcript here...

Plain format:
Human: What is dialogic intelligence?
AI: Dialogic intelligence is the capacity to think through genuine dialogue...

Arc JSON format (for advanced training):
{
  "arc_type": "insight_emergence",
  "turns": [
    {"speaker": "human", "content": "...", "function": "PROMPT"},
    {"speaker": "ai", "content": "...", "function": "REFLECTION"},
    {"speaker": "human", "content": "...", "function": "CHALLENGE"},
    {"speaker": "ai", "content": "...", "function": "SYNTHESIS"}
  ],
  "insight_emerged": true,
  "insight_turn": 3
}`}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  rows={12}
                  data-testid="textarea-import"
                />
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <Select value={importFormat} onValueChange={(v: any) => setImportFormat(v)}>
                    <SelectTrigger className="w-[180px]" data-testid="select-format">
                      <SelectValue placeholder="Format" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="semantic">Semantic (Recommended)</SelectItem>
                      <SelectItem value="plain">Plain Text</SelectItem>
                      <SelectItem value="json">JSON</SelectItem>
                      <SelectItem value="chatgpt">ChatGPT Export</SelectItem>
                      <SelectItem value="arc">Arc (Bakhtin)</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button 
                    onClick={handleImport}
                    disabled={importMutation.isPending || !importText.trim() || !importName.trim()}
                    data-testid="button-import"
                  >
                    {importMutation.isPending ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4 mr-2" />
                    )}
                    Import Transcript
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
          
          <TabsContent value="chat" className="space-y-6">
            <Card className="border-border bg-card/50">
              <CardHeader>
                <CardTitle className="font-display flex items-center gap-2">
                  <MessageCircle className="w-5 h-5 text-accent" /> Chat with Evolved Neuron
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {!trainedNeuron ? (
                  <div className="space-y-4">
                    <p className="text-muted-foreground text-sm">
                      Load a trained neuron to test dialogic responses. Paste the bestNeuronData JSON from a completed training session.
                    </p>
                    <Textarea
                      placeholder='Paste neuron JSON here (from training detail page "Best Genome Structure")...'
                      value={neuronJson}
                      onChange={(e) => setNeuronJson(e.target.value)}
                      rows={8}
                      className="font-mono text-xs"
                      data-testid="textarea-neuron-json"
                    />
                    <Button
                      onClick={() => {
                        try {
                          const parsed = JSON.parse(neuronJson);
                          setTrainedNeuron(parsed);
                          setChatHistory([]);
                          toast({ title: "Neuron loaded", description: "Ready to chat with evolved architecture." });
                        } catch (e) {
                          toast({ title: "Invalid JSON", description: "Could not parse neuron data.", variant: "destructive" });
                        }
                      }}
                      disabled={!neuronJson.trim()}
                      data-testid="button-load-neuron"
                    >
                      <Bot className="w-4 h-4 mr-2" /> Load Neuron
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between mb-2">
                      <Badge variant="outline" className="text-accent">
                        <Bot className="w-3 h-3 mr-1" /> Neuron Active
                      </Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setTrainedNeuron(null);
                          setChatHistory([]);
                          setNeuronJson("");
                        }}
                        data-testid="button-unload-neuron"
                      >
                        Unload
                      </Button>
                    </div>
                    <ScrollArea className="h-[300px] border border-border rounded-lg p-4">
                      <div className="space-y-3">
                        {chatHistory.map((msg, i) => (
                          <div 
                            key={i}
                            className={`flex gap-3 ${msg.role === 'ai' ? 'flex-row-reverse' : ''}`}
                          >
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                              msg.role === 'human' ? 'bg-primary/20' : 'bg-accent/20'
                            }`}>
                              {msg.role === 'human' ? (
                                <User className="w-4 h-4 text-primary" />
                              ) : (
                                <Bot className="w-4 h-4 text-accent" />
                              )}
                            </div>
                            <div className={`flex-1 p-3 rounded-lg ${
                              msg.role === 'human' 
                                ? 'bg-background border border-border' 
                                : 'bg-accent/10 border border-accent/20'
                            }`}>
                              <p className="text-sm">{msg.content}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Type a message..."
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleChat()}
                        data-testid="input-chat"
                      />
                      <Button 
                        onClick={handleChat}
                        disabled={chatMutation.isPending}
                        data-testid="button-send"
                      >
                        <Send className="w-4 h-4" />
                      </Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>
          
          <TabsContent value="telemetry" className="space-y-6">
            <TelemetryDashboard />
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}
