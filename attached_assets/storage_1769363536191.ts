import { SentinelAlert, NodeHealthObservation, WormChainObservation, MeshTopologyObservation, StoreStats } from "@shared/schema";
import * as ephemeral from "./core/ephemeral-store";

// IStorage interface as required by the template, but backed by ephemeral store
export interface IStorage {
  // Stats
  getStats(): Promise<StoreStats>;
  
  // Observations
  getLatestObservations(): Promise<NodeHealthObservation[]>;
  getObservation(nodeId: string): Promise<NodeHealthObservation | undefined>;
  
  // WORM
  getWormChains(): Promise<WormChainObservation[]>;
  getWormChain(nodeId: string): Promise<WormChainObservation | undefined>;
  
  // Alerts
  getAlerts(limit?: number, unacknowledged?: boolean): Promise<SentinelAlert[]>;
  getAlert(alertId: string): Promise<SentinelAlert | undefined>;
  
  // Mesh
  getMeshSnapshot(): Promise<MeshTopologyObservation | null>;
  getMeshHistory(limit?: number): Promise<MeshTopologyObservation[]>;
}

export class EphemeralStorage implements IStorage {
  async getStats(): Promise<StoreStats> {
    return ephemeral.getStoreStats();
  }

  async getLatestObservations(): Promise<NodeHealthObservation[]> {
    return Array.from(ephemeral.getAllLatestObservations().values());
  }

  async getObservation(nodeId: string): Promise<NodeHealthObservation | undefined> {
    return ephemeral.getAllLatestObservations().get(nodeId);
  }

  async getWormChains(): Promise<WormChainObservation[]> {
    return Array.from(ephemeral.getAllWormChains().values());
  }

  async getWormChain(nodeId: string): Promise<WormChainObservation | undefined> {
    return ephemeral.getAllWormChains().get(nodeId);
  }

  async getAlerts(limit = 50, unacknowledged = false): Promise<SentinelAlert[]> {
    if (unacknowledged) {
      return ephemeral.getUnacknowledgedAlerts().slice(0, limit);
    }
    return ephemeral.getRecentAlerts(limit);
  }

  async getAlert(alertId: string): Promise<SentinelAlert | undefined> {
    return ephemeral.getRecentAlerts(1000).find(a => a.alertId === alertId);
  }

  async getMeshSnapshot(): Promise<MeshTopologyObservation | null> {
    return ephemeral.getLatestMeshSnapshot();
  }

  async getMeshHistory(limit = 10): Promise<MeshTopologyObservation[]> {
    return ephemeral.getMeshHistory(limit);
  }
}

export const storage = new EphemeralStorage();
