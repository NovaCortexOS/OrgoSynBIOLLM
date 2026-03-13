import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { z } from "zod";

// Types derived from schema
type StartTrainingInput = z.infer<typeof api.training.start.input>;
type TrainingSession = z.infer<typeof api.training.get.responses[200]>;
type Generation = z.infer<typeof api.training.generations.responses[200]>[number];

// --- Queries ---

export function useTrainingSessions() {
  return useQuery({
    queryKey: [api.training.list.path],
    queryFn: async () => {
      const res = await fetch(api.training.list.path);
      if (!res.ok) throw new Error("Failed to fetch sessions");
      return api.training.list.responses[200].parse(await res.json());
    },
    refetchInterval: 5000, // Poll for status updates
  });
}

export function useTrainingSession(id: number) {
  return useQuery({
    queryKey: [api.training.get.path, id],
    queryFn: async () => {
      const url = buildUrl(api.training.get.path, { id });
      const res = await fetch(url);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch session");
      return api.training.get.responses[200].parse(await res.json());
    },
    refetchInterval: (query) => {
      // Poll faster if running
      return query.state.data?.status === 'running' ? 1000 : false;
    }
  });
}

export function useGenerations(sessionId: number) {
  return useQuery({
    queryKey: [api.training.generations.path, sessionId],
    queryFn: async () => {
      const url = buildUrl(api.training.generations.path, { id: sessionId });
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch generations");
      return api.training.generations.responses[200].parse(await res.json());
    },
    enabled: sessionId > 0,
    refetchInterval: 2000,
  });
}

// --- Mutations ---

export function useStartTraining() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: StartTrainingInput) => {
      const res = await fetch(api.training.start.path, {
        method: api.training.start.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        if (res.status === 400) {
          const err = api.training.start.responses[400].parse(await res.json());
          throw new Error(err.message);
        }
        throw new Error("Failed to start training");
      }
      return api.training.start.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.training.list.path] });
    },
  });
}

export function useStopTraining() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const url = buildUrl(api.training.stop.path, { id });
      const res = await fetch(url, {
        method: api.training.stop.method,
      });
      if (!res.ok) throw new Error("Failed to stop training");
      return api.training.stop.responses[200].parse(await res.json());
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: [api.training.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.training.get.path, id] });
    },
  });
}

// --- Inference Hook ---

export function useInference() {
  return useMutation({
    mutationFn: async (data: z.infer<typeof api.inference.run.input>) => {
      const res = await fetch(api.inference.run.path, {
        method: api.inference.run.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Inference failed");
      return api.inference.run.responses[200].parse(await res.json());
    },
  });
}
