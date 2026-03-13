import { useState, useCallback, useEffect } from "react";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDialogueCorpora, useImportTranscript } from "@/hooks/use-dialogue";
import { useTrainingSessions, useStartTraining, useGenerations } from "@/hooks/use-training";
import { useToast } from "@/hooks/use-toast";
import { 
  Upload, Play, FileText, Database, Loader2, CheckCircle, 
  ArrowRight, Sparkles, Brain, Dna, TrendingUp, RefreshCw, X
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

interface DialogicArc {
  type: 'prompt' | 'reflection' | 'clarification' | 'synthesis';
  content: string;
}

interface UploadedFile {
  name: string;
  size: number;
  content: string;
}

function convertToDialogicArcs(text: string): DialogicArc[] {
  const paragraphs = text.split(/\n\n+/).filter(p => p.trim().length > 0);
  const arcs: DialogicArc[] = [];
  const arcTypes: Array<'prompt' | 'reflection' | 'clarification' | 'synthesis'> = 
    ['prompt', 'reflection', 'clarification', 'synthesis'];
  
  if (paragraphs.length >= 4) {
    for (let i = 0; i < paragraphs.length; i++) {
      const arcType = arcTypes[i % 4];
      arcs.push({
        type: arcType,
        content: paragraphs[i].trim()
      });
    }
  } else {
    const sentences = text.match(/[^.!?]+[.!?]+/g) || [];
    const filteredSentences = sentences.filter(s => s.trim().length > 10);
    
    for (let i = 0; i < filteredSentences.length; i++) {
      const arcType = arcTypes[i % 4];
      arcs.push({
        type: arcType,
        content: filteredSentences[i].trim()
      });
    }
  }
  
  return arcs;
}

function formatAsArcJson(arcs: DialogicArc[]): string {
  const turns = arcs.map((arc, i) => ({
    speaker: i % 2 === 0 ? 'human' : 'ai',
    content: arc.content,
    function: arc.type.toUpperCase()
  }));
  
  return JSON.stringify({
    arc_type: "insight_emergence",
    turns,
    insight_emerged: arcs.length >= 4,
    insight_turn: Math.min(3, arcs.length - 1)
  }, null, 2);
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function TrainingPipeline() {
  const { toast } = useToast();
  const { data: corpora, isLoading: corporaLoading, refetch: refetchCorpora } = useDialogueCorpora();
  const { data: sessions, refetch: refetchSessions } = useTrainingSessions();
  const importMutation = useImportTranscript();
  const startTrainingMutation = useStartTraining();
  
  const [step, setStep] = useState<'upload' | 'convert' | 'train' | 'monitor'>('upload');
  const [documentText, setDocumentText] = useState("");
  const [documentName, setDocumentName] = useState("");
  const [uploadedFile, setUploadedFile] = useState<UploadedFile | null>(null);
  const [dialogicArcs, setDialogicArcs] = useState<DialogicArc[]>([]);
  const [selectedCorpusId, setSelectedCorpusId] = useState<number | null>(null);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [populationSize, setPopulationSize] = useState(50);
  const [generations, setGenerations] = useState(100);
  
  const { data: generationData, refetch: refetchGenerations } = useGenerations(activeSessionId ?? -1);
  const activeSession = sessions?.find(s => s.id === activeSessionId);
  
  useEffect(() => {
    if (activeSessionId && activeSession?.status === 'running') {
      const interval = setInterval(() => {
        refetchGenerations();
        refetchSessions();
      }, 2000);
      return () => clearInterval(interval);
    }
  }, [activeSessionId, activeSession?.status, refetchGenerations, refetchSessions]);
  
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);
  
  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);
  
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const files = e.dataTransfer.files;
    if (files.length > 1) {
      toast({ title: "Multiple files", description: "Please upload one file at a time.", variant: "destructive" });
      return;
    }
    if (files.length > 0) {
      const file = files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result as string;
        setDocumentText(text);
        setDocumentName(file.name.replace(/\.[^/.]+$/, ""));
        setUploadedFile({ name: file.name, size: file.size, content: text });
        toast({ title: "File uploaded", description: `${file.name} (${formatFileSize(file.size)})` });
      };
      reader.readAsText(file);
    }
  }, [toast]);
  
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result as string;
        setDocumentText(text);
        setDocumentName(file.name.replace(/\.[^/.]+$/, ""));
        setUploadedFile({ name: file.name, size: file.size, content: text });
        toast({ title: "File uploaded", description: `${file.name} (${formatFileSize(file.size)})` });
      };
      reader.readAsText(file);
    }
    e.target.value = '';
  };
  
  const clearUploadedFile = () => {
    setUploadedFile(null);
    setDocumentText("");
    setDocumentName("");
  };
  
  const handleConvertToArcs = () => {
    if (!documentText.trim()) {
      toast({ title: "No document", description: "Please upload or paste a document first.", variant: "destructive" });
      return;
    }
    const arcs = convertToDialogicArcs(documentText);
    if (arcs.length === 0) {
      toast({ title: "Conversion failed", description: "Document is too short or could not be parsed into dialogic arcs.", variant: "destructive" });
      return;
    }
    if (arcs.length < 4) {
      toast({ title: "Warning", description: `Only ${arcs.length} turns created. Consider adding more content for a complete dialogic arc.` });
    }
    setDialogicArcs(arcs);
    setStep('convert');
    toast({ title: "Conversion complete", description: `Created ${arcs.length} dialogic arc turns.` });
  };
  
  const handleImportArcs = async () => {
    if (dialogicArcs.length === 0 || !documentName.trim()) {
      toast({ title: "Missing data", description: "Convert document first and provide a name.", variant: "destructive" });
      return;
    }
    
    try {
      const arcJson = formatAsArcJson(dialogicArcs);
      const result = await importMutation.mutateAsync({
        name: documentName,
        transcript: arcJson,
        format: 'arc',
        description: `Auto-converted from document: ${documentName}`
      });
      
      const newCorpusId = result.corpus.id;
      setSelectedCorpusId(newCorpusId);
      await refetchCorpora();
      setStep('train');
      toast({ title: "Import successful", description: `Imported ${result.turnsImported} turns. Ready to train!` });
    } catch (e: any) {
      toast({ title: "Import failed", description: e?.message || "Failed to import arcs", variant: "destructive" });
    }
  };
  
  const handleStartTraining = async () => {
    if (!selectedCorpusId) {
      toast({ title: "No corpus selected", description: "Please select or import a corpus first.", variant: "destructive" });
      return;
    }
    
    try {
      const session = await startTrainingMutation.mutateAsync({
        taskName: 'Dialogue',
        populationSize,
        generations,
        corpusId: selectedCorpusId,
      });
      
      setActiveSessionId(session.id);
      await refetchSessions();
      setStep('monitor');
      toast({ title: "Training started", description: `Session #${session.id} - Evolving neurons on dialogic data...` });
    } catch (e: any) {
      toast({ title: "Training failed", description: e?.message || "Failed to start training", variant: "destructive" });
    }
  };
  
  const fitnessChartData = generationData?.map(g => ({
    generation: g.generationNumber,
    best: g.bestFitness,
    avg: g.avgFitness
  })) || [];

  return (
    <Layout>
      <div className="space-y-8">
        <div>
          <h1 className="text-4xl font-bold font-display text-foreground flex items-center gap-3">
            <Dna className="w-10 h-10 text-primary" />
            Training Pipeline
          </h1>
          <p className="text-muted-foreground mt-2 text-lg">
            Upload documents, convert to dialogic arcs, and train BioNeurons with one click.
          </p>
        </div>
        
        <div className="flex items-center gap-2 mb-6">
          {['upload', 'convert', 'train', 'monitor'].map((s, i) => (
            <div key={s} className="flex items-center">
              <Button
                variant={step === s ? 'default' : 'outline'}
                size="sm"
                onClick={() => setStep(s as any)}
                disabled={
                  (s === 'convert' && !documentText) ||
                  (s === 'train' && dialogicArcs.length === 0) ||
                  (s === 'monitor' && !activeSessionId)
                }
                data-testid={`step-${s}`}
              >
                {i + 1}. {s.charAt(0).toUpperCase() + s.slice(1)}
              </Button>
              {i < 3 && <ArrowRight className="w-4 h-4 mx-2 text-muted-foreground" />}
            </div>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {step === 'upload' && (
            <motion.div
              key="upload"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <Card className="border-border bg-card/50">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Upload className="w-5 h-5 text-primary" />
                    Step 1: Upload Document
                  </CardTitle>
                  <CardDescription>
                    Drag and drop a document or paste text content. Supports .txt, .md, .docx content.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {uploadedFile ? (
                    <div className="border rounded-lg p-4 bg-primary/5 border-primary/20">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <FileText className="w-8 h-8 text-primary" />
                          <div>
                            <p className="font-medium">{uploadedFile.name}</p>
                            <p className="text-sm text-muted-foreground">{formatFileSize(uploadedFile.size)}</p>
                          </div>
                        </div>
                        <Button variant="ghost" size="icon" onClick={clearUploadedFile} data-testid="button-clear-file">
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      className={`border-2 border-dashed rounded-lg p-10 text-center transition-colors ${
                        isDragging 
                          ? 'border-primary bg-primary/10' 
                          : 'border-border hover:border-primary/50'
                      }`}
                    >
                      <FileText className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                      <p className="text-lg font-medium mb-2">Drop your document here</p>
                      <p className="text-sm text-muted-foreground mb-4">or</p>
                      <input
                        type="file"
                        accept=".txt,.md,.docx"
                        onChange={handleFileSelect}
                        className="hidden"
                        id="file-upload"
                        data-testid="input-file-upload"
                      />
                      <label htmlFor="file-upload">
                        <Button variant="outline" asChild>
                          <span>Browse Files</span>
                        </Button>
                      </label>
                    </div>
                  )}
                  
                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t border-border" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-card px-2 text-muted-foreground">Or paste content</span>
                    </div>
                  </div>
                  
                  <Input
                    placeholder="Document name..."
                    value={documentName}
                    onChange={(e) => setDocumentName(e.target.value)}
                    data-testid="input-document-name"
                  />
                  
                  <Textarea
                    placeholder="Paste your document content here..."
                    value={documentText}
                    onChange={(e) => setDocumentText(e.target.value)}
                    rows={10}
                    data-testid="textarea-document"
                  />
                  
                  {documentText && (
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary">
                          {documentText.split(/\s+/).length} words
                        </Badge>
                        <Badge variant="outline">
                          {documentText.split(/\n\n+/).filter(p => p.trim()).length} paragraphs
                        </Badge>
                      </div>
                      <Button onClick={handleConvertToArcs} data-testid="button-convert">
                        <Sparkles className="w-4 h-4 mr-2" />
                        Convert to Dialogic Arcs
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          )}

          {step === 'convert' && (
            <motion.div
              key="convert"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <Card className="border-border bg-card/50">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-accent" />
                    Step 2: Review Dialogic Arcs
                  </CardTitle>
                  <CardDescription>
                    Your document has been converted into the Prompt → Reflection → Clarification → Synthesis rhythm.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-2 mb-4 flex-wrap">
                    <Badge>{dialogicArcs.length} turns</Badge>
                    <Badge variant="outline">
                      {dialogicArcs.filter(a => a.type === 'prompt').length} Prompts
                    </Badge>
                    <Badge variant="outline">
                      {dialogicArcs.filter(a => a.type === 'reflection').length} Reflections
                    </Badge>
                    <Badge variant="outline">
                      {dialogicArcs.filter(a => a.type === 'clarification').length} Clarifications
                    </Badge>
                    <Badge variant="outline">
                      {dialogicArcs.filter(a => a.type === 'synthesis').length} Syntheses
                    </Badge>
                  </div>
                  
                  <ScrollArea className="h-[400px] border border-border rounded-lg p-4">
                    <div className="space-y-3">
                      {dialogicArcs.map((arc, i) => (
                        <div
                          key={i}
                          className={`p-4 rounded-lg border ${
                            arc.type === 'prompt' ? 'border-blue-500/30 bg-blue-500/5' :
                            arc.type === 'reflection' ? 'border-purple-500/30 bg-purple-500/5' :
                            arc.type === 'clarification' ? 'border-orange-500/30 bg-orange-500/5' :
                            'border-green-500/30 bg-green-500/5'
                          }`}
                        >
                          <Badge 
                            variant="outline" 
                            className={`mb-2 ${
                              arc.type === 'prompt' ? 'text-blue-500 border-blue-500' :
                              arc.type === 'reflection' ? 'text-purple-500 border-purple-500' :
                              arc.type === 'clarification' ? 'text-orange-500 border-orange-500' :
                              'text-green-500 border-green-500'
                            }`}
                          >
                            {arc.type.toUpperCase()}
                          </Badge>
                          <p className="text-sm">{arc.content}</p>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                  
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <Button variant="outline" onClick={() => setStep('upload')}>
                      Back to Upload
                    </Button>
                    <Button 
                      onClick={handleImportArcs}
                      disabled={importMutation.isPending}
                      data-testid="button-import-arcs"
                    >
                      {importMutation.isPending ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <Database className="w-4 h-4 mr-2" />
                      )}
                      Import as Training Corpus
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {step === 'train' && (
            <motion.div
              key="train"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <Card className="border-border bg-card/50">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Brain className="w-5 h-5 text-primary" />
                    Step 3: Configure Training
                  </CardTitle>
                  <CardDescription>
                    Select a corpus and configure evolution parameters.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Training Corpus</label>
                    <Select 
                      value={selectedCorpusId?.toString() || ""} 
                      onValueChange={(v) => setSelectedCorpusId(parseInt(v))}
                    >
                      <SelectTrigger data-testid="select-corpus">
                        <SelectValue placeholder="Select a corpus..." />
                      </SelectTrigger>
                      <SelectContent>
                        {corpora?.map(c => (
                          <SelectItem key={c.id} value={c.id.toString()}>
                            {c.name} ({c.totalTurns || 0} turns)
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Population Size</label>
                      <Input
                        type="number"
                        value={populationSize}
                        onChange={(e) => setPopulationSize(parseInt(e.target.value) || 50)}
                        min={10}
                        max={200}
                        data-testid="input-population"
                      />
                      <p className="text-xs text-muted-foreground">Neurons per generation</p>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Generations</label>
                      <Input
                        type="number"
                        value={generations}
                        onChange={(e) => setGenerations(parseInt(e.target.value) || 100)}
                        min={10}
                        max={500}
                        data-testid="input-generations"
                      />
                      <p className="text-xs text-muted-foreground">Evolution cycles</p>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <Button variant="outline" onClick={() => setStep('convert')}>
                      Back to Review
                    </Button>
                    <Button 
                      onClick={handleStartTraining}
                      disabled={startTrainingMutation.isPending || !selectedCorpusId}
                      size="lg"
                      data-testid="button-start-training"
                    >
                      {startTrainingMutation.isPending ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <Play className="w-4 h-4 mr-2" />
                      )}
                      Start Training
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {step === 'monitor' && (
            <motion.div
              key="monitor"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              <Card className="border-border bg-card/50">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 text-accent" />
                        Step 4: Monitor Training
                      </CardTitle>
                      <CardDescription>
                        Session #{activeSessionId} - Real-time fitness evolution
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                      {activeSession?.status === 'running' && (
                        <Badge variant="outline" className="animate-pulse">
                          <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                          Training
                        </Badge>
                      )}
                      {activeSession?.status === 'completed' && (
                        <Badge variant="default" className="bg-green-600">
                          <CheckCircle className="w-3 h-3 mr-1" />
                          Completed
                        </Badge>
                      )}
                      <Button 
                        variant="ghost" 
                        size="icon"
                        onClick={() => refetchSessions()}
                        data-testid="button-refresh"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  {generationData && generationData.length > 0 && (
                    <>
                      <div className="grid grid-cols-3 gap-4">
                        <div className="p-4 rounded-lg bg-background border border-border">
                          <p className="text-xs text-muted-foreground">Current Generation</p>
                          <p className="text-2xl font-bold">{generationData.length}</p>
                        </div>
                        <div className="p-4 rounded-lg bg-background border border-border">
                          <p className="text-xs text-muted-foreground">Best Fitness</p>
                          <p className="text-2xl font-bold text-primary">
                            {generationData[generationData.length - 1]?.bestFitness?.toFixed(4) || '-'}
                          </p>
                        </div>
                        <div className="p-4 rounded-lg bg-background border border-border">
                          <p className="text-xs text-muted-foreground">Progress</p>
                          <Progress 
                            value={(generationData.length / generations) * 100} 
                            className="mt-2"
                          />
                        </div>
                      </div>
                      
                      <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={fitnessChartData}>
                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                            <XAxis 
                              dataKey="generation" 
                              stroke="hsl(var(--muted-foreground))"
                              fontSize={12}
                            />
                            <YAxis 
                              stroke="hsl(var(--muted-foreground))"
                              fontSize={12}
                            />
                            <Tooltip 
                              contentStyle={{ 
                                backgroundColor: 'hsl(var(--card))',
                                border: '1px solid hsl(var(--border))',
                                borderRadius: '8px'
                              }}
                            />
                            <Line 
                              type="monotone" 
                              dataKey="best" 
                              stroke="hsl(var(--primary))" 
                              strokeWidth={2}
                              dot={false}
                              name="Best Fitness"
                            />
                            <Line 
                              type="monotone" 
                              dataKey="avg" 
                              stroke="hsl(var(--muted-foreground))" 
                              strokeWidth={1}
                              strokeDasharray="5 5"
                              dot={false}
                              name="Avg Fitness"
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </>
                  )}
                  
                  {(!generationData || generationData.length === 0) && (
                    <div className="text-center py-10">
                      <Loader2 className="w-8 h-8 mx-auto animate-spin text-muted-foreground mb-4" />
                      <p className="text-muted-foreground">Waiting for training data...</p>
                    </div>
                  )}
                  
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <Button 
                      variant="outline" 
                      onClick={() => {
                        setStep('upload');
                        setDocumentText("");
                        setDocumentName("");
                        setDialogicArcs([]);
                        setSelectedCorpusId(null);
                        setActiveSessionId(null);
                      }}
                    >
                      Start New Pipeline
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => window.open(`/training/${activeSessionId}`, '_blank')}
                      data-testid="button-view-details"
                    >
                      View Full Details
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        <Card className="border-border bg-card/30">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Database className="w-5 h-5" />
              Available Corpora
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[200px]">
              {corporaLoading ? (
                <div className="flex items-center justify-center h-full">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : corpora && corpora.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {corpora.map(corpus => (
                    <div 
                      key={corpus.id}
                      onClick={() => {
                        setSelectedCorpusId(corpus.id);
                        if (step === 'upload' || step === 'convert') {
                          setStep('train');
                        }
                      }}
                      className={`p-3 rounded-lg border cursor-pointer transition-all ${
                        selectedCorpusId === corpus.id 
                          ? 'border-primary bg-primary/10' 
                          : 'border-border hover:border-primary/50'
                      }`}
                      data-testid={`corpus-quick-${corpus.id}`}
                    >
                      <p className="font-medium text-sm truncate">{corpus.name}</p>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className="text-xs text-muted-foreground">
                          {corpus.totalTurns || 0} turns
                        </span>
                        {corpus.arcType && (
                          <Badge variant="secondary" className="text-xs">
                            {corpus.arcType}
                          </Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6 text-muted-foreground">
                  No corpora yet. Upload a document to get started.
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
