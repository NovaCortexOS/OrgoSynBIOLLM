/* ============================================================
   SENTINEL-X: REGISTRY-AWARE MESH OBSERVER v1.2
   
   INCORPORATES GPT-5 FEEDBACK:
   1. WORM 3-state model (supported/unreachable/not-supported)
   2. Registry caching with TTL
   3. Separate polling cadences
   4. Explicit endpoint declaration respect
   5. Fallback usage warnings
   
   © Michael Justin Hoylock
   PROPRIETARY AND CONFIDENTIAL
   ============================================================ */

import { NodeHealthObservation, NodeStatus, NodeClass } from "@shared/schema";
import { 
  updateObservation, 
  addAlert, 
  addMeshSnapshot,
  addAnomaly,
  incrementObservations,
  getLatestMeshSnapshot,
  getMeshSnapshotHistory,
  type MeshSnapshot,
  type Anomaly,
} from "../core/ephemeral-store";
import { 
  NODE_REGISTRY, 
  getMonitoringTargets, 
  getDeployedNodes,
  CONSTITUTIONAL_ANCHORS,
  type NodeEntry,
} from "../governance/node-registry";

/* ============================================================
   WORM CAPABILITY STATES (GPT-5 Issue #2)
   
   Three distinct states to prevent conflating
   "not implemented" with "network failure"
   ============================================================ */

export type WORMCapabilityStatus =
  | 'SUPPORTED_OK'           // Node has WORM, endpoint reachable, chain intact
  | 'SUPPORTED_UNREACHABLE'  // Node has WORM, but endpoint failed
  | 'SUPPORTED_DEGRADED'     // Node has WORM, reachable, but chain issues
  | 'NOT_SUPPORTED'          // Node declares no WORM capability (wormPath: null)
  | 'UNKNOWN';               // Haven't checked yet

/* ============================================================
   REGISTRY CACHING (GPT-5 Issue #4)
   
   Prevents re-fetching registry every poll cycle.
   Registry changes are rare; health changes are frequent.
   ============================================================ */

interface RegistryCache {
  targets: MonitoringTarget[];
  version: string | null;
  fetchedAt: number;
  source: 'DYNAMIC' | 'STATIC_FALLBACK';
}

interface CacheConfig {
  ttlMs: number;
  forceRefresh: boolean;
}

const DEFAULT_CACHE_TTL_MS = parseInt(process.env.REGISTRY_TTL_MS || '300000', 10);

const DEFAULT_CACHE_CONFIG: CacheConfig = {
  ttlMs: DEFAULT_CACHE_TTL_MS, // 5 minutes default
  forceRefresh: false,
};

let registryCache: RegistryCache | null = null;
let cacheConfig: CacheConfig = { ...DEFAULT_CACHE_CONFIG };

/* ============================================================
   POLLING CADENCE (GPT-5 Issue #4)
   
   Separate cadences for registry vs health polling
   ============================================================ */

interface PollingCadence {
  registryRefreshMs: number;
  healthPollingMs: number;
  wormPollingMs: number;
  maxConcurrency: number;
}

const DEFAULT_POLLING_CADENCE: PollingCadence = {
  registryRefreshMs: 300_000,  // 5 minutes
  healthPollingMs: 30_000,     // 30 seconds
  wormPollingMs: 60_000,       // 1 minute
  maxConcurrency: 5,
};

/* ============================================================
   TYPE DEFINITIONS
   ============================================================ */

const REGISTRY_ENDPOINTS = [
  'https://ngcn1.replit.app/api/nodes/monitoring-targets',
  'https://ds-meta-n-distributed-security-meta-network--q98gqgkkxf.replit.app/api/nodes/monitoring-targets',
];

interface MonitoringTarget {
  nodeId: string;
  baseUrl: string;
  healthPath: string;
  healthFallbacks?: string[];  // GPT-5 Issue #3: Explicit fallbacks
  wormPath: string | null;
  priority: string;
  nodeClass?: string;
  endpointsVerified?: boolean;
}

interface PolledNodeStatus {
  nodeId: string;
  status: 'HEALTHY' | 'DEGRADED' | 'UNHEALTHY' | 'UNREACHABLE' | 'UNKNOWN';
  statusCode?: number;
  responseTimeMs?: number;
  error?: string;
  usedFallback?: boolean;        // GPT-5 Issue #3: Track fallback usage
  fallbackPath?: string;         // Which fallback was used
  health?: {
    ok: boolean;
    nodeId: string;
    constitutionalHash?: string;
    symbiosisHash?: string;
    wormSequence?: number;
    mode?: string;
    ringLevel?: number;
    version?: string;
  };
  wormStatus: WORMCapabilityStatus;  // GPT-5 Issue #2
  timestamp: number;
}

let pollingInterval: NodeJS.Timeout | null = null;
let registrySource: 'DYNAMIC' | 'STATIC_FALLBACK' = 'STATIC_FALLBACK';
let registryVersion: string | undefined;

/* ============================================================
   STATIC FALLBACK NODES
   ============================================================ */

function getStaticFallbackNodes(): MonitoringTarget[] {
  return getDeployedNodes()
    .filter(n => n.class !== 'OBSERVER')
    .map(n => ({
      nodeId: n.nodeId,
      baseUrl: n.baseUrl!,
      healthPath: n.healthPath,
      healthFallbacks: ['/api/health'],
      wormPath: n.wormPath,
      priority: n.priority,
      nodeClass: n.class,
      endpointsVerified: false,
    }));
}

/* ============================================================
   REGISTRY CACHING HELPERS (GPT-5 Issue #4)
   ============================================================ */

function isCacheValid(): boolean {
  if (!registryCache) return false;
  if (cacheConfig.forceRefresh) return false;
  
  const age = Date.now() - registryCache.fetchedAt;
  return age < cacheConfig.ttlMs;
}

export function invalidateRegistryCache(): void {
  cacheConfig.forceRefresh = true;
  console.log('[SENTINEL-X] Registry cache invalidated, will refresh on next poll');
}

export function getRegistryCacheStatus(): {
  cached: boolean;
  source: string | null;
  registryVersion: string | null;
  cacheAge: number;
  ttl: number;
  expiresIn: number;
} {
  const now = Date.now();
  const cacheAge = registryCache ? now - registryCache.fetchedAt : 0;
  
  return {
    cached: isCacheValid(),
    source: registryCache?.source || null,
    registryVersion: registryCache?.version || null,
    cacheAge,
    ttl: cacheConfig.ttlMs,
    expiresIn: registryCache ? Math.max(0, cacheConfig.ttlMs - cacheAge) : 0,
  };
}

/* ============================================================
   REGISTRY FETCHING WITH CACHING (GPT-5 Issue #4)
   ============================================================ */

async function fetchMonitoringTargets(): Promise<{
  targets: MonitoringTarget[];
  source: 'DYNAMIC' | 'STATIC_FALLBACK';
  registryVersion?: string;
  cacheAge?: number;
}> {
  // Check cache first (GPT-5 Issue #4)
  if (isCacheValid() && registryCache) {
    const cacheAge = Date.now() - registryCache.fetchedAt;
    console.log(`[SENTINEL-X] Using cached registry (age: ${Math.round(cacheAge / 1000)}s, TTL: ${Math.round(cacheConfig.ttlMs / 1000)}s)`);
    return {
      targets: registryCache.targets,
      source: registryCache.source,
      registryVersion: registryCache.version || undefined,
      cacheAge,
    };
  }
  
  // Reset force refresh flag
  cacheConfig.forceRefresh = false;
  
  // Fetch fresh registry
  for (const endpoint of REGISTRY_ENDPOINTS) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      
      const response = await fetch(endpoint, {
        method: 'GET',
        signal: controller.signal,
        headers: {
          'X-Observer': 'SENTINEL-X',
          'X-Observer-Type': 'INTELLIGENT-SURVEILLANCE',
          'Accept': 'application/json',
        },
      });
      
      clearTimeout(timeoutId);
      
      if (response.ok) {
        const data = await response.json();
        
        if (data.ok && Array.isArray(data.nodes) && data.nodes.length > 0) {
          console.log(`[SENTINEL-X] Registry refreshed from: ${endpoint}`);
          console.log(`[SENTINEL-X]   Targets: ${data.nodes.length}`);
          if (data.registryVersion) {
            console.log(`[SENTINEL-X]   Version: ${data.registryVersion}`);
          }
          console.log(`[SENTINEL-X]   Cache TTL: ${Math.round(cacheConfig.ttlMs / 1000)}s`);
          
          const targets = data.nodes.map((n: any) => ({
            nodeId: n.nodeId,
            baseUrl: n.baseUrl,
            healthPath: n.healthPath || '/health',
            healthFallbacks: n.healthFallbacks || ['/api/health'],
            wormPath: n.wormPath || null,
            priority: n.priority || 'standard',
            nodeClass: n.class,
            endpointsVerified: n.endpointsVerified || false,
          }));
          
          // Update cache
          registryCache = {
            targets,
            version: data.registryVersion || null,
            fetchedAt: Date.now(),
            source: 'DYNAMIC',
          };
          
          return {
            targets,
            source: 'DYNAMIC',
            registryVersion: data.registryVersion,
            cacheAge: 0,
          };
        }
      }
    } catch (error) {
      console.warn(`[SENTINEL-X] Registry fetch failed: ${endpoint}`);
    }
  }
  
  // Fallback to static list
  console.warn('[SENTINEL-X] Using static fallback node list');
  
  const fallbackTargets = getStaticFallbackNodes();
  
  // Cache the fallback too
  registryCache = {
    targets: fallbackTargets,
    version: null,
    fetchedAt: Date.now(),
    source: 'STATIC_FALLBACK',
  };
  
  return {
    targets: fallbackTargets,
    source: 'STATIC_FALLBACK',
    cacheAge: 0,
  };
}

/* ============================================================
   NODE POLLING WITH FALLBACK TRACKING (GPT-5 Issue #3)
   ============================================================ */

async function pollNode(target: MonitoringTarget): Promise<PolledNodeStatus> {
  const startTime = Date.now();
  let usedFallback = false;
  let fallbackPath: string | undefined;
  
  // Build path list: primary first, then fallbacks (GPT-5 Issue #3)
  const pathsToTry = [target.healthPath, ...(target.healthFallbacks || [])];
  
  for (let i = 0; i < pathsToTry.length; i++) {
    const healthPath = pathsToTry[i];
    const isUsingFallback = i > 0;
    
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      
      const response = await fetch(`${target.baseUrl}${healthPath}`, {
        method: 'GET',
        signal: controller.signal,
        headers: {
          'X-Observer': 'SENTINEL-X',
          'X-Observer-Type': 'INTELLIGENT-SURVEILLANCE',
          'Accept': 'application/json',
        },
      });
      
      clearTimeout(timeoutId);
      const responseTimeMs = Date.now() - startTime;
      
      if (response.ok) {
        const health = await response.json();
        
        // Track fallback usage (GPT-5 Issue #3)
        if (isUsingFallback) {
          usedFallback = true;
          fallbackPath = healthPath;
          console.warn(`[SENTINEL-X] WARNING: ${target.nodeId} used fallback endpoint ${healthPath} — configuration drift suspected`);
        }
        
        let status: PolledNodeStatus['status'] = 'UNKNOWN';
        
        if (health.ok === true || health.status === 'ok' || health.status === 'ONLINE') {
          status = responseTimeMs > 5000 ? 'DEGRADED' : 'HEALTHY';
        } else if (health.ok === false) {
          status = 'DEGRADED';
        } else {
          status = 'HEALTHY';
        }
        
        // Determine initial WORM status (GPT-5 Issue #2)
        let wormStatus: WORMCapabilityStatus = 'UNKNOWN';
        if (target.wormPath === null) {
          wormStatus = 'NOT_SUPPORTED';
        }
        // Full WORM check happens separately
        
        return {
          nodeId: target.nodeId,
          status,
          statusCode: 200,
          responseTimeMs,
          usedFallback,
          fallbackPath,
          health: {
            ok: health.ok ?? true,
            nodeId: health.nodeId || target.nodeId,
            constitutionalHash: health.constitutionalHash,
            symbiosisHash: health.symbiosisHash || health.symbiosisConstitution?.hash,
            wormSequence: health.wormSequence || health.sequence,
            mode: health.mode || health.systemMode || health.status,
            ringLevel: health.ringLevel,
            version: health.version,
          },
          wormStatus,
          timestamp: Date.now(),
        };
      }
      
      if (response.status === 404) {
        continue; // Try next path
      }
      
      // Other error
      return {
        nodeId: target.nodeId,
        status: 'UNHEALTHY',
        statusCode: response.status,
        responseTimeMs: Date.now() - startTime,
        error: `HTTP ${response.status}: ${response.statusText}`,
        wormStatus: target.wormPath === null ? 'NOT_SUPPORTED' : 'UNKNOWN',
        timestamp: Date.now(),
      };
      
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        continue;
      }
      continue;
    }
  }
  
  // All paths failed
  return {
    nodeId: target.nodeId,
    status: 'UNREACHABLE',
    responseTimeMs: Date.now() - startTime,
    error: 'All health endpoints failed',
    wormStatus: target.wormPath === null ? 'NOT_SUPPORTED' : 'UNKNOWN',
    timestamp: Date.now(),
  };
}

/* ============================================================
   WORM POLLING (GPT-5 Issue #2)
   
   Three-state model: OK / UNREACHABLE / NOT_SUPPORTED
   ============================================================ */

async function pollWORM(target: MonitoringTarget): Promise<WORMCapabilityStatus> {
  // If no WORM path declared, it's not supported (by design, not failure)
  if (target.wormPath === null) {
    return 'NOT_SUPPORTED';
  }
  
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    
    const response = await fetch(`${target.baseUrl}${target.wormPath}`, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'X-Observer': 'SENTINEL-X',
        'Accept': 'application/json',
      },
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      return 'SUPPORTED_UNREACHABLE';
    }
    
    const data = await response.json();
    
    // Check chain integrity
    if (data.chainIntegrity === 'CORRUPTED' || data.chainIntegrity === 'DEGRADED') {
      return 'SUPPORTED_DEGRADED';
    }
    
    return 'SUPPORTED_OK';
    
  } catch (error) {
    return 'SUPPORTED_UNREACHABLE';
  }
}

/* ============================================================
   MESH POLLING
   ============================================================ */

export async function pollAllNodes(): Promise<MeshSnapshot> {
  const { targets, source, registryVersion: version, cacheAge } = await fetchMonitoringTargets();
  registrySource = source;
  registryVersion = version;
  
  console.log(`[SENTINEL-X] Polling ${targets.length} nodes (source: ${source}${cacheAge ? `, cache age: ${Math.round(cacheAge / 1000)}s` : ', fresh'})`);
  
  // Poll health in parallel (bounded concurrency)
  const batchSize = DEFAULT_POLLING_CADENCE.maxConcurrency;
  const nodeStatuses: PolledNodeStatus[] = [];
  
  for (let i = 0; i < targets.length; i += batchSize) {
    const batch = targets.slice(i, i + batchSize);
    const batchResults = await Promise.all(batch.map(pollNode));
    nodeStatuses.push(...batchResults);
  }
  
  // Poll WORM separately (GPT-5 Issue #2)
  for (let i = 0; i < targets.length; i++) {
    const target = targets[i];
    const wormStatus = await pollWORM(target);
    nodeStatuses[i].wormStatus = wormStatus;
  }
  
  let healthyNodes = 0;
  let degradedNodes = 0;
  let unhealthyNodes = 0;
  let unreachableNodes = 0;
  
  const observations: NodeHealthObservation[] = [];
  
  for (const status of nodeStatuses) {
    const target = targets.find(t => t.nodeId === status.nodeId);
    const nodeClass = target?.nodeClass || 'GOVERNANCE';
    
    const observation: NodeHealthObservation = {
      nodeId: status.nodeId,
      nodeClass: nodeClass as typeof NodeClass[keyof typeof NodeClass],
      observedAt: status.timestamp,
      status: status.status as typeof NodeStatus[keyof typeof NodeStatus],
      uptimeMs: status.health?.wormSequence || status.responseTimeMs || 0,
      version: status.health?.version || 'UNKNOWN',
      constitutionalHash: status.health?.constitutionalHash,
      lastError: status.error,
    };
    
    observations.push(observation);
    updateObservation(status.nodeId, observation);
    
    switch (status.status) {
      case 'HEALTHY':
        healthyNodes++;
        break;
      case 'DEGRADED':
        degradedNodes++;
        break;
      case 'UNHEALTHY':
        unhealthyNodes++;
        break;
      case 'UNREACHABLE':
      case 'UNKNOWN':
        unreachableNodes++;
        break;
    }
    
    if (status.status === 'UNREACHABLE') {
      addAlert({
        alertId: `alert-${Date.now()}-${status.nodeId}`,
        category: "NODE_UNREACHABLE",
        severity: "HIGH",
        title: `Node ${status.nodeId} Unreachable`,
        description: `Failed to poll node: ${status.error || 'Unknown error'}`,
        affectedNodes: [status.nodeId],
        evidence: { error: status.error },
        detectedAt: Date.now(),
        acknowledged: false
      });
    }
  }
  
  let overallStatus: MeshSnapshot['overallStatus'] = 'HEALTHY';
  if (unreachableNodes > 0 || unhealthyNodes > 0) {
    overallStatus = 'CRITICAL';
  } else if (degradedNodes > 0) {
    overallStatus = 'DEGRADED';
  }
  
  const snapshot: MeshSnapshot = {
    snapshotId: `MESH-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    nodes: observations,
    totalNodes: observations.length,
    healthyNodes,
    degradedNodes,
    unhealthyNodes,
    unreachableNodes,
    overallStatus,
    timestamp: Date.now(),
  };
  
  addMeshSnapshot(snapshot);
  incrementObservations();
  
  // Log mesh summary
  console.log(`[SENTINEL-X] Mesh snapshot: ${overallStatus} (registry: ${source})`);
  console.log(`[SENTINEL-X]   Healthy: ${healthyNodes}/${observations.length}`);
  if (degradedNodes > 0) console.log(`[SENTINEL-X]   Degraded: ${degradedNodes}`);
  if (unhealthyNodes > 0) console.log(`[SENTINEL-X]   Unhealthy: ${unhealthyNodes}`);
  if (unreachableNodes > 0) console.log(`[SENTINEL-X]   Unreachable: ${unreachableNodes}`);
  
  // Log WORM status summary (GPT-5 Issue #2)
  const wormOk = nodeStatuses.filter(n => n.wormStatus === 'SUPPORTED_OK').length;
  const wormUnreach = nodeStatuses.filter(n => n.wormStatus === 'SUPPORTED_UNREACHABLE').length;
  const wormDegraded = nodeStatuses.filter(n => n.wormStatus === 'SUPPORTED_DEGRADED').length;
  const wormNone = nodeStatuses.filter(n => n.wormStatus === 'NOT_SUPPORTED').length;
  console.log(`[SENTINEL-X]   WORM: ${wormOk} OK, ${wormUnreach} unreachable, ${wormDegraded} degraded, ${wormNone} not-supported`);
  
  for (const status of nodeStatuses) {
    if (status.status !== 'HEALTHY') {
      console.log(`[SENTINEL-X]   - ${status.nodeId}: ${status.status} - ${status.error || 'No details'}`);
    } else {
      const version = status.health?.version ? ` v${status.health.version}` : '';
      console.log(`[SENTINEL-X]   + ${status.nodeId}: HEALTHY${version} (${status.responseTimeMs}ms)`);
    }
  }
  
  const detectedAnomalies = detectMeshAnomalies(snapshot, nodeStatuses);
  for (const anomaly of detectedAnomalies) {
    addAnomaly(anomaly);
  }
  
  return snapshot;
}

/* ============================================================
   ANOMALY DETECTION (GPT-5 Issues #2 and #3)
   ============================================================ */

export function detectMeshAnomalies(
  snapshot: MeshSnapshot,
  nodeStatuses?: PolledNodeStatus[]
): Anomaly[] {
  const anomalies: Anomaly[] = [];
  
  // Registry fallback
  if (registrySource === 'STATIC_FALLBACK') {
    anomalies.push({
      anomalyId: `ANOM-${Date.now()}-registry`,
      type: 'REGISTRY_FALLBACK' as any,
      severity: 'MEDIUM',
      affectedNodes: [],
      description: 'Node registry unreachable, using static fallback list',
      detectedAt: Date.now(),
      acknowledged: false,
    });
  }
  
  // Endpoint fallback usage (GPT-5 Issue #3)
  if (nodeStatuses) {
    const fallbackNodes = nodeStatuses.filter(n => n.usedFallback);
    if (fallbackNodes.length > 0) {
      anomalies.push({
        anomalyId: `ANOM-${Date.now()}-fallback`,
        type: 'ENDPOINT_FALLBACK_USED' as any,
        severity: 'MEDIUM',
        affectedNodes: fallbackNodes.map(n => n.nodeId),
        description: `${fallbackNodes.length} node(s) required fallback endpoint — configuration drift suspected`,
        detectedAt: Date.now(),
        acknowledged: false,
        data: {
          nodes: fallbackNodes.map(n => ({
            nodeId: n.nodeId,
            fallbackPath: n.fallbackPath,
          })),
        },
      });
    }
  }
  
  // Unreachable nodes
  const unreachableNodes = snapshot.nodes.filter(n => n.status === 'UNREACHABLE');
  if (unreachableNodes.length > 0) {
    anomalies.push({
      anomalyId: `ANOM-${Date.now()}-unreachable`,
      type: 'NODE_DOWN',
      severity: unreachableNodes.length >= 2 ? 'CRITICAL' : 'HIGH',
      affectedNodes: unreachableNodes.map(n => n.nodeId),
      description: `${unreachableNodes.length} node(s) unreachable`,
      detectedAt: Date.now(),
      acknowledged: false,
      data: {
        nodes: unreachableNodes.map(n => ({ 
          nodeId: n.nodeId, 
          error: n.lastError 
        })),
      },
    });
  }
  
  // WORM unreachable (GPT-5 Issue #2 — distinct from unsupported)
  if (nodeStatuses) {
    const wormUnreachNodes = nodeStatuses.filter(n => n.wormStatus === 'SUPPORTED_UNREACHABLE');
    if (wormUnreachNodes.length > 0) {
      anomalies.push({
        anomalyId: `ANOM-${Date.now()}-worm-unreach`,
        type: 'WORM_UNREACHABLE' as any,
        severity: 'HIGH',
        affectedNodes: wormUnreachNodes.map(n => n.nodeId),
        description: `${wormUnreachNodes.length} node(s) have WORM capability but endpoint unreachable`,
        detectedAt: Date.now(),
        acknowledged: false,
      });
    }
    
    // WORM degraded (GPT-5 Issue #2)
    const wormDegradedNodes = nodeStatuses.filter(n => n.wormStatus === 'SUPPORTED_DEGRADED');
    if (wormDegradedNodes.length > 0) {
      anomalies.push({
        anomalyId: `ANOM-${Date.now()}-worm-degraded`,
        type: 'WORM_DEGRADED' as any,
        severity: 'CRITICAL',
        affectedNodes: wormDegradedNodes.map(n => n.nodeId),
        description: `${wormDegradedNodes.length} node(s) have degraded WORM chain integrity`,
        detectedAt: Date.now(),
        acknowledged: false,
      });
    }
  }
  
  // Degraded nodes
  const degradedNodes = snapshot.nodes.filter(n => n.status === 'DEGRADED');
  if (degradedNodes.length > 0) {
    anomalies.push({
      anomalyId: `ANOM-${Date.now()}-degraded`,
      type: 'NODE_DEGRADED',
      severity: 'MEDIUM',
      affectedNodes: degradedNodes.map(n => n.nodeId),
      description: `${degradedNodes.length} node(s) degraded`,
      detectedAt: Date.now(),
      acknowledged: false,
      data: {
        nodes: degradedNodes.map(n => ({ nodeId: n.nodeId })),
      },
    });
  }
  
  // Constitutional drift checks
  if (nodeStatuses) {
    const securityDriftNodes = nodeStatuses.filter(n => 
      n.health?.constitutionalHash && 
      n.health.constitutionalHash !== CONSTITUTIONAL_ANCHORS.securityConstitution
    );
    
    if (securityDriftNodes.length > 0) {
      anomalies.push({
        anomalyId: `ANOM-${Date.now()}-security-drift`,
        type: 'CONSTITUTIONAL_DRIFT',
        severity: 'CRITICAL',
        affectedNodes: securityDriftNodes.map(n => n.nodeId),
        description: `${securityDriftNodes.length} node(s) have different SECURITY constitutional hash`,
        detectedAt: Date.now(),
        acknowledged: false,
        data: {
          expectedHash: CONSTITUTIONAL_ANCHORS.securityConstitution,
          nodes: securityDriftNodes.map(n => ({ 
            nodeId: n.nodeId, 
            actualHash: n.health?.constitutionalHash,
          })),
        },
      });
    }
    
    const symbiosisDriftNodes = nodeStatuses.filter(n => 
      n.health?.symbiosisHash && 
      n.health.symbiosisHash !== CONSTITUTIONAL_ANCHORS.symbiosisConstitution
    );
    
    if (symbiosisDriftNodes.length > 0) {
      anomalies.push({
        anomalyId: `ANOM-${Date.now()}-symbiosis-drift`,
        type: 'SYMBIOSIS_DRIFT' as any,
        severity: 'CRITICAL',
        affectedNodes: symbiosisDriftNodes.map(n => n.nodeId),
        description: `${symbiosisDriftNodes.length} node(s) have different SYMBIOSIS constitutional hash`,
        detectedAt: Date.now(),
        acknowledged: false,
        data: {
          expectedHash: CONSTITUTIONAL_ANCHORS.symbiosisConstitution,
          nodes: symbiosisDriftNodes.map(n => ({ 
            nodeId: n.nodeId, 
            actualHash: n.health?.symbiosisHash,
          })),
        },
      });
    }
  }
  
  return anomalies;
}

/* ============================================================
   OBSERVER CONTROL
   ============================================================ */

export function startPolling(intervalMs: number) {
  if (pollingInterval) clearInterval(pollingInterval);
  
  console.log(`[SENTINEL-X] Starting intelligent surveillance observer v1.2`);
  console.log(`[SENTINEL-X]   Health polling: ${intervalMs}ms`);
  console.log(`[SENTINEL-X]   Registry cache TTL: ${cacheConfig.ttlMs}ms`);
  console.log(`[SENTINEL-X]   Constitutional anchors:`);
  console.log(`[SENTINEL-X]     Security: ${CONSTITUTIONAL_ANCHORS.securityConstitution.substring(0, 24)}...`);
  console.log(`[SENTINEL-X]     Symbiosis: ${CONSTITUTIONAL_ANCHORS.symbiosisConstitution.substring(0, 24)}...`);
  
  pollingInterval = setInterval(pollAllNodes, intervalMs);
  pollAllNodes();
}

export function stopPolling() {
  if (pollingInterval) clearInterval(pollingInterval);
  pollingInterval = null;
}

export function getMeshStatus(): MeshSnapshot | null {
  return getLatestMeshSnapshot();
}

export function getMeshHistorySnapshots(limit: number = 10): MeshSnapshot[] {
  return getMeshSnapshotHistory(limit);
}

export function getRegistryInfo(): { source: string; version?: string; totalNodes: number } {
  return {
    source: registrySource,
    version: registryVersion,
    totalNodes: NODE_REGISTRY.length,
  };
}

export function getConstitutionalAnchors(): typeof CONSTITUTIONAL_ANCHORS {
  return CONSTITUTIONAL_ANCHORS;
}

export { type MeshSnapshot, type WORMCapabilityStatus };
