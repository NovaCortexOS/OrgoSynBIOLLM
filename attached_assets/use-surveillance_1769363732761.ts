import { useQuery } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";

// Poll intervals
const FAST_POLL = 2000;
const SLOW_POLL = 10000;

export function useHealth() {
  return useQuery({
    queryKey: [api.health.get.path],
    queryFn: async () => {
      const res = await fetch(api.health.get.path);
      if (!res.ok) throw new Error("System health check failed");
      return api.health.get.responses[200].parse(await res.json());
    },
    refetchInterval: FAST_POLL,
  });
}

export function useManifest() {
  return useQuery({
    queryKey: [api.manifest.get.path],
    queryFn: async () => {
      const res = await fetch(api.manifest.get.path);
      if (!res.ok) throw new Error("Failed to fetch manifest");
      return api.manifest.get.responses[200].parse(await res.json());
    },
  });
}

export function useMeshTopology() {
  return useQuery({
    queryKey: [api.mesh.get.path],
    queryFn: async () => {
      const res = await fetch(api.mesh.get.path);
      if (!res.ok) throw new Error("Failed to fetch mesh topology");
      return api.mesh.get.responses[200].parse(await res.json());
    },
    refetchInterval: FAST_POLL,
  });
}

export function useMeshHistory(limit = 20) {
  return useQuery({
    queryKey: [api.mesh.history.path, limit],
    queryFn: async () => {
      const url = buildUrl(api.mesh.history.path) + `?limit=${limit}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch mesh history");
      return api.mesh.history.responses[200].parse(await res.json());
    },
    refetchInterval: SLOW_POLL,
  });
}

export function useNodes() {
  return useQuery({
    queryKey: [api.nodes.list.path],
    queryFn: async () => {
      const res = await fetch(api.nodes.list.path);
      if (!res.ok) throw new Error("Failed to fetch nodes");
      return api.nodes.list.responses[200].parse(await res.json());
    },
    refetchInterval: FAST_POLL,
  });
}

export function useNode(nodeId: string) {
  return useQuery({
    queryKey: [api.nodes.get.path, nodeId],
    queryFn: async () => {
      const url = buildUrl(api.nodes.get.path, { nodeId });
      const res = await fetch(url);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch node details");
      return api.nodes.get.responses[200].parse(await res.json());
    },
    enabled: !!nodeId,
    refetchInterval: FAST_POLL,
  });
}

export function useWormChains() {
  return useQuery({
    queryKey: [api.worm.list.path],
    queryFn: async () => {
      const res = await fetch(api.worm.list.path);
      if (!res.ok) throw new Error("Failed to fetch WORM chains");
      return api.worm.list.responses[200].parse(await res.json());
    },
    refetchInterval: FAST_POLL,
  });
}

export function useAlerts(limit = 50, unacknowledgedOnly = false) {
  return useQuery({
    queryKey: [api.alerts.list.path, limit, unacknowledgedOnly],
    queryFn: async () => {
      const params = new URLSearchParams({ 
        limit: String(limit),
        ...(unacknowledgedOnly ? { unacknowledged: 'true' } : {})
      });
      const res = await fetch(`${api.alerts.list.path}?${params}`);
      if (!res.ok) throw new Error("Failed to fetch alerts");
      return api.alerts.list.responses[200].parse(await res.json());
    },
    refetchInterval: FAST_POLL,
  });
}

export function useStats() {
  return useQuery({
    queryKey: [api.stats.get.path],
    queryFn: async () => {
      const res = await fetch(api.stats.get.path);
      if (!res.ok) throw new Error("Failed to fetch stats");
      return api.stats.get.responses[200].parse(await res.json());
    },
    refetchInterval: SLOW_POLL,
  });
}
