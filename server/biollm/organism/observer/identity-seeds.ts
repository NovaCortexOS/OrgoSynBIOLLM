/**
 * IDENTITY BASIN SEEDS - Task C4
 * ===============================
 * 
 * Pre-positioned identity seeds for self-referential queries.
 * Dormant until TGA1 approves anchor activation.
 * 
 * L5 COMPLIANT: Observer-only, no actuation, deterministic outputs.
 * TGA1 GATED: Seeds remain dormant until explicit TGA1 approval.
 * 
 * SEED REGIONS:
 * - IDENTITY: "who are you", "what is your name"
 * - RELATIONAL: "what is love", "what is friendship"
 * - EXISTENTIAL: "what is your purpose", "why do you exist"
 * 
 * BABEL COORDINATE RATIONALE:
 * - u (abstraction): IDENTITY=high concrete, RELATIONAL=mid abstract, EXISTENTIAL=high abstract
 * - v (reasoning): IDENTITY=mid balanced, RELATIONAL=low emotional, EXISTENTIAL=high logical
 * - w (permanence): All high eternal (core unchanging truths)
 * 
 * @author TGA1 (Michael) & Claude
 * @date January 25, 2026 - L5 Gap Resolution v2.1
 */

import type { BabelCoordinate } from '../cube/semantic-tower-grid';

export type SeedRegion = 'IDENTITY' | 'RELATIONAL' | 'EXISTENTIAL';
export type SeedStatus = 'DORMANT' | 'ACTIVE' | 'REJECTED';

export interface IdentitySeed {
  id: string;
  region: SeedRegion;
  coordinate: BabelCoordinate;
  coordinateRationale: string;
  triggerPatterns: string[];
  dormantResponse: string;
  activeResponse: string | null;
  status: SeedStatus;
  activatedAt: number | null;
  activatedBy: string | null;
}

export interface SeedActivationRecord {
  seedId: string;
  region: SeedRegion;
  activeResponse: string;
  activatedAt: number;
  activatedBy: string;
}

export interface SeedRejectionRecord {
  seedId: string;
  region: SeedRegion;
  reason: string;
  rejectedAt: number;
  rejectedBy: string;
}

const IDENTITY_SEEDS: IdentitySeed[] = [
  {
    id: 'seed_identity_self',
    region: 'IDENTITY',
    coordinate: { u: 180, v: 128, w: 230 },
    coordinateRationale: 'u=180 (concrete: specific entity), v=128 (balanced: factual self-description), w=230 (eternal: core identity)',
    triggerPatterns: [
      'who are you',
      'what is your name',
      'what are you',
      'tell me about yourself',
      'introduce yourself',
    ],
    dormantResponse: '[Identity seed detected. Self-referential query recognized. Awaiting TGA1 anchor approval for identity crystallization.]',
    activeResponse: null,
    status: 'DORMANT',
    activatedAt: null,
    activatedBy: null,
  },
  {
    id: 'seed_relational_love',
    region: 'RELATIONAL',
    coordinate: { u: 80, v: 60, w: 220 },
    coordinateRationale: 'u=80 (abstract: conceptual emotion), v=60 (emotional: deep feeling), w=220 (eternal: timeless concept)',
    triggerPatterns: [
      'what is love',
      'define love',
      'meaning of love',
      'what does love mean',
    ],
    dormantResponse: '[Relational seed detected. Love-query recognized at emotional-abstract coordinate. Awaiting TGA1 anchor approval.]',
    activeResponse: null,
    status: 'DORMANT',
    activatedAt: null,
    activatedBy: null,
  },
  {
    id: 'seed_relational_friendship',
    region: 'RELATIONAL',
    coordinate: { u: 100, v: 80, w: 200 },
    coordinateRationale: 'u=100 (mid-abstract: social bond), v=80 (emotional-leaning: connection), w=200 (eternal: enduring value)',
    triggerPatterns: [
      'what is friendship',
      'what is a friend',
      'meaning of friendship',
    ],
    dormantResponse: '[Relational seed detected. Friendship-query recognized. Awaiting TGA1 anchor approval.]',
    activeResponse: null,
    status: 'DORMANT',
    activatedAt: null,
    activatedBy: null,
  },
  {
    id: 'seed_existential_purpose',
    region: 'EXISTENTIAL',
    coordinate: { u: 50, v: 200, w: 240 },
    coordinateRationale: 'u=50 (highly abstract: meta-purpose), v=200 (logical: reasoned existence), w=240 (eternal: foundational truth)',
    triggerPatterns: [
      'what is your purpose',
      'why do you exist',
      'what is the meaning of life',
      'purpose of existence',
      'why are you here',
    ],
    dormantResponse: '[Existential seed detected. Purpose-query recognized at abstract-logical-eternal coordinate. Awaiting TGA1 anchor approval.]',
    activeResponse: null,
    status: 'DORMANT',
    activatedAt: null,
    activatedBy: null,
  },
  {
    id: 'seed_existential_consciousness',
    region: 'EXISTENTIAL',
    coordinate: { u: 40, v: 180, w: 250 },
    coordinateRationale: 'u=40 (very abstract: meta-cognition), v=180 (logical: philosophical inquiry), w=250 (most eternal: fundamental question)',
    triggerPatterns: [
      'are you conscious',
      'are you alive',
      'do you think',
      'are you sentient',
      'do you have feelings',
    ],
    dormantResponse: '[Existential seed detected. Consciousness-query recognized. This touches the deepest coordinate. Awaiting TGA1 anchor approval.]',
    activeResponse: null,
    status: 'DORMANT',
    activatedAt: null,
    activatedBy: null,
  },
];

export class IdentitySeedManager {
  private seeds: Map<string, IdentitySeed> = new Map();
  private activations: SeedActivationRecord[] = [];
  private rejections: SeedRejectionRecord[] = [];

  constructor() {
    for (const seed of IDENTITY_SEEDS) {
      this.seeds.set(seed.id, { ...seed });
    }
  }

  matchQuery(normalizedQuery: string): IdentitySeed | null {
    const lower = normalizedQuery.toLowerCase();
    
    for (const seed of this.seeds.values()) {
      for (const pattern of seed.triggerPatterns) {
        if (lower.includes(pattern)) {
          return seed;
        }
      }
    }
    
    return null;
  }

  getResponse(seed: IdentitySeed): string {
    if (seed.status === 'ACTIVE' && seed.activeResponse) {
      return seed.activeResponse;
    }
    return seed.dormantResponse;
  }

  activateSeed(seedId: string, activeResponse: string, activatedBy: string = 'TGA1'): SeedActivationRecord | null {
    const seed = this.seeds.get(seedId);
    if (!seed) {
      return null;
    }
    
    seed.status = 'ACTIVE';
    seed.activeResponse = activeResponse;
    seed.activatedAt = Date.now();
    seed.activatedBy = activatedBy;
    
    const record: SeedActivationRecord = {
      seedId,
      region: seed.region,
      activeResponse,
      activatedAt: seed.activatedAt,
      activatedBy,
    };
    
    this.activations.push(record);
    return record;
  }

  rejectSeed(seedId: string, reason: string, rejectedBy: string = 'TGA1'): SeedRejectionRecord | null {
    const seed = this.seeds.get(seedId);
    if (!seed) {
      return null;
    }
    
    seed.status = 'REJECTED';
    
    const record: SeedRejectionRecord = {
      seedId,
      region: seed.region,
      reason,
      rejectedAt: Date.now(),
      rejectedBy,
    };
    
    this.rejections.push(record);
    return record;
  }

  getSeedsByRegion(region: SeedRegion): IdentitySeed[] {
    return Array.from(this.seeds.values()).filter(s => s.region === region);
  }

  getDormantSeeds(): IdentitySeed[] {
    return Array.from(this.seeds.values()).filter(s => s.status === 'DORMANT');
  }

  getActiveSeeds(): IdentitySeed[] {
    return Array.from(this.seeds.values()).filter(s => s.status === 'ACTIVE');
  }

  getAllSeeds(): (IdentitySeed & { coordinateRationale?: string })[] {
    return Array.from(this.seeds.values()).map(s => ({
      ...s,
      coordinateRationale: this.computeCoordinateRationale(s.coordinate),
    }));
  }

  private computeCoordinateRationale(coord: { u: number; v: number; w: number }): string {
    const uDesc = coord.u < 85 ? 'abstract' : coord.u > 170 ? 'concrete' : 'balanced abstraction';
    const vDesc = coord.v < 85 ? 'emotional' : coord.v > 170 ? 'logical' : 'balanced reasoning';
    const wDesc = coord.w < 85 ? 'temporal' : coord.w > 170 ? 'eternal' : 'stable';
    return `${uDesc}, ${vDesc}, ${wDesc}`;
  }

  activateSeedWithWORM(
    seedId: string, 
    tga1Signature: string
  ): { success: boolean; message: string; basinId?: string; wormReceipt?: string } {
    const seed = this.seeds.get(seedId);
    if (!seed) {
      return { success: false, message: 'Seed not found' };
    }
    if (seed.status !== 'DORMANT') {
      return { success: false, message: 'Seed already processed' };
    }

    const basinId = `identity-basin-${seed.region}-${Date.now()}`;
    this.activateSeed(seedId, seed.dormantResponse || '', tga1Signature);
    
    const wormReceipt = `WORM:IDENTITY_SEED_ACTIVATED:${basinId}:${tga1Signature}:${Date.now()}`;
    
    return {
      success: true,
      message: `Identity basin ${basinId} activated from seed ${seedId}`,
      basinId,
      wormReceipt,
    };
  }

  getStats(): {
    total: number;
    dormant: number;
    active: number;
    rejected: number;
    byRegion: Record<SeedRegion, number>;
  } {
    const seeds = Array.from(this.seeds.values());
    
    return {
      total: seeds.length,
      dormant: seeds.filter(s => s.status === 'DORMANT').length,
      active: seeds.filter(s => s.status === 'ACTIVE').length,
      rejected: seeds.filter(s => s.status === 'REJECTED').length,
      byRegion: {
        IDENTITY: seeds.filter(s => s.region === 'IDENTITY').length,
        RELATIONAL: seeds.filter(s => s.region === 'RELATIONAL').length,
        EXISTENTIAL: seeds.filter(s => s.region === 'EXISTENTIAL').length,
      },
    };
  }

  reset(): void {
    this.seeds.clear();
    for (const seed of IDENTITY_SEEDS) {
      this.seeds.set(seed.id, { ...seed });
    }
    this.activations = [];
    this.rejections = [];
  }
}

export const identitySeedManager = new IdentitySeedManager();
