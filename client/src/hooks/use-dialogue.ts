import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { z } from "zod";

type DialogueCorpus = z.infer<typeof api.dialogue.listCorpora.responses[200]>[number];
type DialogueTurn = z.infer<typeof api.dialogue.getTurns.responses[200]>[number];

export function useDialogueCorpora() {
  return useQuery({
    queryKey: [api.dialogue.listCorpora.path],
    queryFn: async () => {
      const res = await fetch(api.dialogue.listCorpora.path);
      if (!res.ok) throw new Error("Failed to fetch corpora");
      return api.dialogue.listCorpora.responses[200].parse(await res.json());
    },
  });
}

export function useDialogueCorpus(id: number) {
  return useQuery({
    queryKey: [api.dialogue.getCorpus.path, id],
    queryFn: async () => {
      const url = buildUrl(api.dialogue.getCorpus.path, { id });
      const res = await fetch(url);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch corpus");
      return api.dialogue.getCorpus.responses[200].parse(await res.json());
    },
    enabled: !!id,
  });
}

export function useDialogueTurns(corpusId: number | null) {
  return useQuery({
    queryKey: [api.dialogue.getTurns.path, corpusId],
    queryFn: async () => {
      if (!corpusId) return [];
      const url = buildUrl(api.dialogue.getTurns.path, { id: corpusId });
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch turns");
      return api.dialogue.getTurns.responses[200].parse(await res.json());
    },
    enabled: corpusId !== null && corpusId > 0,
  });
}

export function useCreateCorpus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: z.infer<typeof api.dialogue.createCorpus.input>) => {
      const res = await fetch(api.dialogue.createCorpus.path, {
        method: api.dialogue.createCorpus.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create corpus");
      return api.dialogue.createCorpus.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.dialogue.listCorpora.path] });
    },
  });
}

export function useAddTurn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ corpusId, ...data }: z.infer<typeof api.dialogue.addTurn.input> & { corpusId: number }) => {
      const url = buildUrl(api.dialogue.addTurn.path, { id: corpusId });
      const res = await fetch(url, {
        method: api.dialogue.addTurn.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to add turn");
      return api.dialogue.addTurn.responses[201].parse(await res.json());
    },
    onSuccess: (_, { corpusId }) => {
      queryClient.invalidateQueries({ queryKey: [api.dialogue.getTurns.path, corpusId] });
      queryClient.invalidateQueries({ queryKey: [api.dialogue.listCorpora.path] });
    },
  });
}

export function useImportTranscript() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: z.infer<typeof api.dialogue.importTranscript.input>) => {
      const res = await fetch(api.dialogue.importTranscript.path, {
        method: api.dialogue.importTranscript.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to import transcript");
      return api.dialogue.importTranscript.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.dialogue.listCorpora.path] });
    },
  });
}

export function useChatInference() {
  return useMutation({
    mutationFn: async (data: z.infer<typeof api.inference.chat.input>) => {
      const res = await fetch(api.inference.chat.path, {
        method: api.inference.chat.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Chat failed");
      return api.inference.chat.responses[200].parse(await res.json());
    },
  });
}

export type ReasoningTrace = z.infer<typeof api.inference.reasoning.responses[200]>;

export function useReasoningInference() {
  return useMutation({
    mutationFn: async (data: z.infer<typeof api.inference.reasoning.input>) => {
      const res = await fetch(api.inference.reasoning.path, {
        method: api.inference.reasoning.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Reasoning inference failed");
      return api.inference.reasoning.responses[200].parse(await res.json());
    },
  });
}

export function useDeleteCorpus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const url = buildUrl(api.dialogue.deleteCorpus.path, { id });
      const res = await fetch(url, {
        method: api.dialogue.deleteCorpus.method,
      });
      if (!res.ok) throw new Error("Failed to delete corpus");
      return api.dialogue.deleteCorpus.responses[200].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.dialogue.listCorpora.path] });
    },
  });
}
