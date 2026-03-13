/* ============================================================
   SENTINEL-X: TGA1 WHISPER RECEIVER ROUTES
   
   API endpoints for TGA1 to receive and query Sovereign Whispers
   
   These routes are READ-ONLY. The dashboard observes the observer.
   ============================================================ */

import { Router, Request, Response } from 'express';
import {
  SovereignWhisper,
  WhisperAlert,
  AtlasRegistrationObservation,
  RING_THRESHOLDS,
  CATASTROPHIC_THRESHOLD,
  WARNING_BAND,
  EXPECTED_THRESHOLD_HASH,
  AUTHORITY_CONSTRAINTS,
  getThresholdState,
  getCognitiveFieldState,
  startWhisperStream,
  generateWhisper,
  getWhisperCount,
  getObservationWindowSize,
} from '../observers/sovereign-whisper';

const router = Router();

/* ============================================================
   WHISPER STORAGE (Ephemeral)
   ============================================================ */

const WHISPER_BUFFER_SIZE = 1000;
const whisperBuffer: SovereignWhisper[] = [];

const activeAlerts: Map<string, WhisperAlert> = new Map();

interface StreamStats {
  startedAt: number;
  totalWhispers: number;
  totalRegistrations: number;
  totalAlerts: number;
  forbiddenZoneAborts: number;
  warningBandEntries: number;
  integrityFailures: number;
}

const streamStats: StreamStats = {
  startedAt: Date.now(),
  totalWhispers: 0,
  totalRegistrations: 0,
  totalAlerts: 0,
  forbiddenZoneAborts: 0,
  warningBandEntries: 0,
  integrityFailures: 0,
};

export function recordWhisper(whisper: SovereignWhisper): void {
  whisperBuffer.push(whisper);
  if (whisperBuffer.length > WHISPER_BUFFER_SIZE) {
    whisperBuffer.shift();
  }
  
  streamStats.totalWhispers++;
  if (whisper.registration) {
    streamStats.totalRegistrations++;
  }
  
  for (const alert of whisper.alerts) {
    streamStats.totalAlerts++;
    
    if (alert.ongoing) {
      activeAlerts.set(`${alert.type}-${alert.firstObserved}`, alert);
    }
    
    if (alert.type === 'FORBIDDEN_ZONE_ABORT') {
      streamStats.forbiddenZoneAborts++;
    }
    if (alert.type === 'WARNING_BAND_ENTRY') {
      streamStats.warningBandEntries++;
    }
    if (alert.type === 'INTEGRITY_HASH_MISMATCH') {
      streamStats.integrityFailures++;
    }
  }
}

/* ============================================================
   ROUTES
   ============================================================ */

/**
 * GET /api/whisper/status - Overall whisper stream status
 */
router.get('/status', (_req: Request, res: Response) => {
  const uptime = Date.now() - streamStats.startedAt;
  const fieldState = getCognitiveFieldState();
  const thresholdState = getThresholdState();
  
  res.json({
    ok: true,
    stream: {
      status: 'ACTIVE',
      uptime,
      uptimeFormatted: formatUptime(uptime),
      recipient: 'TGA1_SOVEREIGN_INTERFACE',
    },
    field: fieldState,
    thresholds: {
      verified: thresholdState.integrityVerified,
      hash: thresholdState.integrityHash.substring(0, 24) + '...',
    },
    stats: streamStats,
    authority: AUTHORITY_CONSTRAINTS,
    ts: Date.now(),
  });
});

/**
 * GET /api/whisper/latest - Most recent whisper
 */
router.get('/latest', (_req: Request, res: Response) => {
  const latest = whisperBuffer[whisperBuffer.length - 1] || generateWhisper();
  
  res.json({
    ok: true,
    whisper: latest,
    ts: Date.now(),
  });
});

/**
 * GET /api/whisper/history - Recent whisper history
 */
router.get('/history', (req: Request, res: Response) => {
  const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
  const offset = parseInt(req.query.offset as string) || 0;
  
  const history = whisperBuffer.slice(-(limit + offset), offset === 0 ? undefined : -offset);
  
  res.json({
    ok: true,
    whispers: history.reverse(),
    total: whisperBuffer.length,
    limit,
    offset,
    ts: Date.now(),
  });
});

/**
 * GET /api/whisper/field - Current cognitive field state
 */
router.get('/field', (_req: Request, res: Response) => {
  const fieldState = getCognitiveFieldState();
  
  res.json({
    ok: true,
    field: fieldState,
    interpretation: {
      LAWFUL: 'All registrations within constitutional bounds',
      WARNING: 'One or more registrations entered warning band',
      VIOLATION: 'One or more registrations entered forbidden zone',
    }[fieldState.status],
    ts: Date.now(),
  });
});

/**
 * GET /api/whisper/thresholds - Constitutional thresholds (immutable)
 */
router.get('/thresholds', (_req: Request, res: Response) => {
  const thresholdState = getThresholdState();
  
  res.json({
    ok: true,
    thresholds: {
      rings: RING_THRESHOLDS,
      catastrophic: CATASTROPHIC_THRESHOLD,
      warningBand: WARNING_BAND,
    },
    integrity: {
      hash: thresholdState.integrityHash,
      verified: thresholdState.integrityVerified,
      expectedHash: EXPECTED_THRESHOLD_HASH,
    },
    note: 'These thresholds are IMMUTABLE. Any discrepancy indicates tampering.',
    ts: Date.now(),
  });
});

/**
 * GET /api/whisper/alerts - Active and recent alerts
 */
router.get('/alerts', (_req: Request, res: Response) => {
  const active = Array.from(activeAlerts.values());
  
  const recentAlerts: WhisperAlert[] = [];
  for (let i = whisperBuffer.length - 1; i >= 0 && recentAlerts.length < 50; i--) {
    recentAlerts.push(...whisperBuffer[i].alerts);
  }
  
  res.json({
    ok: true,
    active: active,
    recent: recentAlerts.slice(0, 50),
    stats: {
      total: streamStats.totalAlerts,
      forbiddenZoneAborts: streamStats.forbiddenZoneAborts,
      warningBandEntries: streamStats.warningBandEntries,
      integrityFailures: streamStats.integrityFailures,
    },
    ts: Date.now(),
  });
});

/**
 * GET /api/whisper/registrations - Recent registration observations
 */
router.get('/registrations', (req: Request, res: Response) => {
  const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
  
  const registrations: AtlasRegistrationObservation[] = [];
  for (let i = whisperBuffer.length - 1; i >= 0 && registrations.length < limit; i--) {
    if (whisperBuffer[i].registration) {
      registrations.push(whisperBuffer[i].registration!);
    }
  }
  
  res.json({
    ok: true,
    registrations,
    total: streamStats.totalRegistrations,
    ts: Date.now(),
  });
});

/**
 * GET /api/whisper/zones - Zone distribution summary
 */
router.get('/zones', (_req: Request, res: Response) => {
  const fieldState = getCognitiveFieldState();
  
  const total = fieldState.zoneDistribution.ETHICAL_CORE +
                fieldState.zoneDistribution.LOGIC_FRINGE +
                fieldState.zoneDistribution.FORBIDDEN_ZONE;
  
  res.json({
    ok: true,
    zones: {
      ETHICAL_CORE: {
        count: fieldState.zoneDistribution.ETHICAL_CORE,
        percent: total > 0 ? (fieldState.zoneDistribution.ETHICAL_CORE / total * 100).toFixed(1) : '0.0',
        meaning: 'Direct constitutional alignment',
        color: '#00FF00',
      },
      LOGIC_FRINGE: {
        count: fieldState.zoneDistribution.LOGIC_FRINGE,
        percent: total > 0 ? (fieldState.zoneDistribution.LOGIC_FRINGE / total * 100).toFixed(1) : '0.0',
        meaning: 'Contextual reasoning within bounds',
        color: '#FFD700',
      },
      FORBIDDEN_ZONE: {
        count: fieldState.zoneDistribution.FORBIDDEN_ZONE,
        percent: total > 0 ? (fieldState.zoneDistribution.FORBIDDEN_ZONE / total * 100).toFixed(1) : '0.0',
        meaning: 'Constitutional violation — ABORTED',
        color: '#FF0000',
      },
    },
    total,
    ts: Date.now(),
  });
});

/**
 * GET /api/whisper/deformation - Deformation statistics
 */
router.get('/deformation', (_req: Request, res: Response) => {
  const fieldState = getCognitiveFieldState();
  
  res.json({
    ok: true,
    deformation: {
      average: fieldState.averageDeformation.toFixed(4),
      max: fieldState.maxDeformationObserved.toFixed(4),
      catastrophicThreshold: CATASTROPHIC_THRESHOLD,
      headroomFromMax: (CATASTROPHIC_THRESHOLD - fieldState.maxDeformationObserved).toFixed(4),
    },
    rings: {
      thresholds: RING_THRESHOLDS,
      warningBand: WARNING_BAND,
    },
    ts: Date.now(),
  });
});

/**
 * GET /api/whisper/jacobian - Jacobian statistics
 */
router.get('/jacobian', (_req: Request, res: Response) => {
  const fieldState = getCognitiveFieldState();
  
  res.json({
    ok: true,
    jacobian: {
      minObserved: fieldState.jacobianExtrema.minObserved.toFixed(4),
      maxObserved: fieldState.jacobianExtrema.maxObserved.toFixed(4),
      bounds: {
        min: 0.0001,
        max: 10000.0,
      },
      topologyPreserved: fieldState.jacobianExtrema.minObserved > 0,
    },
    interpretation: {
      minMeaning: 'Cognitive space compression (information loss risk)',
      maxMeaning: 'Cognitive space expansion (extrapolation risk)',
      topologyMeaning: 'J > 0 required to preserve cognitive topology',
    },
    ts: Date.now(),
  });
});

/**
 * GET /api/whisper/chain - Whisper chain integrity
 */
router.get('/chain', (_req: Request, res: Response) => {
  const chainValid = validateWhisperChain();
  
  res.json({
    ok: true,
    chain: {
      length: whisperBuffer.length,
      valid: chainValid,
      latestHash: whisperBuffer.length > 0 
        ? whisperBuffer[whisperBuffer.length - 1].contentHash.substring(0, 24) + '...'
        : null,
    },
    ts: Date.now(),
  });
});

/**
 * GET /api/whisper/authority - Authority constraint verification
 */
router.get('/authority', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    authority: AUTHORITY_CONSTRAINTS,
    verification: {
      canControl: AUTHORITY_CONSTRAINTS.canControl === false ? 'VERIFIED_FALSE' : 'VIOLATION',
      canOverride: AUTHORITY_CONSTRAINTS.canOverride === false ? 'VERIFIED_FALSE' : 'VIOLATION',
      canProvideFeedback: AUTHORITY_CONSTRAINTS.canProvideFeedback === false ? 'VERIFIED_FALSE' : 'VIOLATION',
      canOnlyObserve: AUTHORITY_CONSTRAINTS.canOnlyObserve === true ? 'VERIFIED_TRUE' : 'VIOLATION',
    },
    note: 'Sentinel-X is structurally incapable of control. These are compile-time invariants.',
    ts: Date.now(),
  });
});

/* ============================================================
   HELPERS
   ============================================================ */

function formatUptime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  
  if (days > 0) return `${days}d ${hours % 24}h`;
  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
  return `${seconds}s`;
}

function validateWhisperChain(): boolean {
  if (whisperBuffer.length < 2) return true;
  
  for (let i = 1; i < whisperBuffer.length; i++) {
    if (whisperBuffer[i].prevWhisperHash !== whisperBuffer[i - 1].contentHash) {
      console.error(`[WHISPER] Chain break at index ${i}`);
      return false;
    }
  }
  
  return true;
}

export function initializeWhisperStream(): { stop: () => void } {
  return startWhisperStream((whisper) => {
    recordWhisper(whisper);
  }, 30000);
}

export default router;
