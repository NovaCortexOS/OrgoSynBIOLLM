import { useState } from "react";
import { useLocation } from "wouter";
import { useTrainingSessions, useStartTraining } from "@/hooks/use-training";
import { Layout } from "@/components/layout";
import { StatusBadge } from "@/components/status-badge";
import { TASKS, type TaskName } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Microscope, Play, Plus, ArrowRight } from "lucide-react";

export default function TrainingList() {
  const [, setLocation] = useLocation();
  const { data: sessions, isLoading } = useTrainingSessions();
  
  if (isLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-96">
          <Microscope className="w-12 h-12 text-muted-foreground animate-pulse" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Experiments</h1>
          <p className="text-muted-foreground mt-1">Manage and monitor neural evolution tasks.</p>
        </div>
        <StartExperimentDialog />
      </div>

      <div className="grid grid-cols-1 gap-6">
        {sessions && sessions.length === 0 ? (
          <div className="text-center py-20 border border-dashed border-border rounded-2xl bg-card/20">
            <Microscope className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
            <h3 className="text-lg font-medium">No experiments found</h3>
            <p className="text-muted-foreground max-w-sm mx-auto mt-2 mb-6">
              Start your first evolution simulation to see how the population adapts to solve tasks.
            </p>
            <StartExperimentDialog />
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-card/40 backdrop-blur-sm overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-muted/50 text-muted-foreground text-xs uppercase font-mono border-b border-border">
                <tr>
                  <th className="px-6 py-4 font-medium">ID</th>
                  <th className="px-6 py-4 font-medium">Task</th>
                  <th className="px-6 py-4 font-medium">Status</th>
                  <th className="px-6 py-4 font-medium">Started At</th>
                  <th className="px-6 py-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sessions?.map((session) => (
                  <tr 
                    key={session.id} 
                    className="hover:bg-muted/30 transition-colors group cursor-pointer"
                    onClick={() => setLocation(`/training/${session.id}`)}
                  >
                    <td className="px-6 py-4 font-mono text-sm text-muted-foreground">
                      #{session.id.toString().padStart(4, '0')}
                    </td>
                    <td className="px-6 py-4">
                      <span className="font-medium text-foreground">{session.taskName}</span>
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={session.status} />
                    </td>
                    <td className="px-6 py-4 text-sm text-muted-foreground">
                      {session.createdAt ? new Date(session.createdAt).toLocaleDateString() : '-'}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Button variant="ghost" size="icon" className="opacity-0 group-hover:opacity-100 transition-opacity">
                        <ArrowRight className="w-4 h-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Layout>
  );
}

function StartExperimentDialog() {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();
  const startMutation = useStartTraining();

  // Form State
  const [taskName, setTaskName] = useState<TaskName>(TASKS[0]);
  const [populationSize, setPopulationSize] = useState(50);
  const [generations, setGenerations] = useState(100);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await startMutation.mutateAsync({
        taskName,
        populationSize,
        generations
      });
      setOpen(false);
      toast({
        title: "Experiment Started",
        description: `Evolution for ${taskName} has begun.`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to start",
        variant: "destructive",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="lg" className="shadow-lg shadow-primary/20 hover:shadow-primary/40 bg-primary hover:bg-primary/90 text-primary-foreground">
          <Plus className="w-5 h-5 mr-2" />
          New Experiment
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md border-border bg-card">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Initialize Evolution</DialogTitle>
          <DialogDescription>
            Configure the parameters for the genetic algorithm.
          </DialogDescription>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-6 mt-4">
          <div className="space-y-2">
            <Label>Target Task</Label>
            <Select value={taskName} onValueChange={(v) => setTaskName(v as TaskName)}>
              <SelectTrigger className="bg-background border-border">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TASKS.map(task => (
                  <SelectItem key={task} value={task}>{task}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {taskName === 'XOR' && "Learn standard XOR logic gate (2 inputs, 1 output)."}
              {taskName === 'CartPole' && "Balance a pole on a cart (4 inputs, 2 outputs)."}
              {taskName === 'Pattern' && "Recognize a specific binary pattern."}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Population Size</Label>
              <Input 
                type="number" 
                value={populationSize} 
                onChange={e => setPopulationSize(Number(e.target.value))}
                min={10} max={500}
                className="bg-background border-border"
              />
            </div>
            <div className="space-y-2">
              <Label>Generations</Label>
              <Input 
                type="number" 
                value={generations} 
                onChange={e => setGenerations(Number(e.target.value))}
                min={10} max={1000}
                className="bg-background border-border"
              />
            </div>
          </div>

          <div className="pt-2">
            <Button 
              type="submit" 
              className="w-full font-semibold" 
              disabled={startMutation.isPending}
            >
              {startMutation.isPending ? (
                <>Starting...</>
              ) : (
                <>
                  <Play className="w-4 h-4 mr-2" /> Start Simulation
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
