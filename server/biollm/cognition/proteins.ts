/**
 * LOGIC PROTEIN REGISTRY
 * 
 * A "Logic Protein" is a compressed, reusable solution pattern.
 * The system "folds" successful trajectories into proteins.
 * 
 * Like how chess grandmasters have "chunked" positions into instant recognition,
 * BioLLM compresses repeated successful patterns into O(1) reflexes.
 * 
 * FOLDING CRITERIA (all must be true):
 *   1. K_reduction > 0.2 (significant tension resolved)
 *   2. Efficiency > 0.3 (achieved cheaply)
 *   3. Repeat count ≥ 3 (pattern seen multiple times)
 *   4. CRITIC consistency > 0.8 (reliable quality)
 */

import * as fs from 'fs';
import * as path from 'path';
import { setProteinCount } from './curvature';

const DATA_DIR = path.join(process.cwd(), 'data', 'cognition');
const PROTEINS_FILE = path.join(DATA_DIR, 'proteins.json');

export interface LogicProtein {
  id: string;
  triggerSignature: string;
  
  targetAddress: string;
  targetCoords: { u: number; v: number };
  responseTemplate: string;
  
  avgCritic: number;
  avgKReduction: number;
  avgCost: number;
  
  formationDate: number;
  useCount: number;
  lastUsed: number;
  
  mutationHistory: string[];
}

export interface FoldingCriteria {
  minKReduction: number;
  minEfficiency: number;
  minRepeatCount: number;
  maxCriticVariance: number;
  minResonanceScore: number;
}

const DEFAULT_FOLDING_CRITERIA: FoldingCriteria = {
  minKReduction: 0.1,
  minEfficiency: 0.05,
  minRepeatCount: 3,
  maxCriticVariance: 0.3,
  minResonanceScore: 0.5,
};

interface PatternOccurrence {
  criticScore: number;
  kReduction: number;
  efficiency: number;
  targetAddress: string;
  targetCoords: { u: number; v: number };
  response: string;
  timestamp: number;
  resonanceScore?: number;
}

interface PatternRecord {
  signature: string;
  occurrences: PatternOccurrence[];
}

const proteinRegistry = new Map<string, LogicProtein>();
const signatureIndex = new Map<string, string>();
const patternHistory = new Map<string, PatternRecord>();

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

export function computeSignature(query: string): string {
  const normalized = query
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .sort()
    .join(' ');
  
  return hashString(normalized).toString(16);
}

export function findProtein(query: string): LogicProtein | null {
  const signature = computeSignature(query);
  const proteinId = signatureIndex.get(signature);
  
  if (proteinId) {
    const protein = proteinRegistry.get(proteinId);
    if (protein) {
      protein.useCount++;
      protein.lastUsed = Date.now();
      return protein;
    }
  }
  
  return null;
}

export function recordPattern(
  query: string,
  criticScore: number,
  kReduction: number,
  efficiency: number,
  targetAddress: string,
  targetCoords: { u: number; v: number },
  response: string,
  resonanceScore?: number
): void {
  const signature = computeSignature(query);
  
  let record = patternHistory.get(signature);
  if (!record) {
    record = { signature, occurrences: [] };
    patternHistory.set(signature, record);
  }
  
  record.occurrences.push({
    criticScore,
    kReduction,
    efficiency,
    targetAddress,
    targetCoords,
    response,
    timestamp: Date.now(),
    resonanceScore,
  });
  
  if (record.occurrences.length > 10) {
    record.occurrences = record.occurrences.slice(-10);
  }
}

export function shouldFoldProtein(
  query: string,
  criteria: FoldingCriteria = DEFAULT_FOLDING_CRITERIA
): boolean {
  const signature = computeSignature(query);
  
  if (signatureIndex.has(signature)) {
    return false;
  }
  
  const record = patternHistory.get(signature);
  if (!record) return false;
  
  if (record.occurrences.length < criteria.minRepeatCount) {
    return false;
  }
  
  const avgKReduction = record.occurrences.reduce(
    (sum, o) => sum + o.kReduction, 0
  ) / record.occurrences.length;
  if (avgKReduction < criteria.minKReduction) {
    return false;
  }
  
  const avgEfficiency = record.occurrences.reduce(
    (sum, o) => sum + o.efficiency, 0
  ) / record.occurrences.length;
  if (avgEfficiency < criteria.minEfficiency) {
    return false;
  }
  
  const critics = record.occurrences.map(o => o.criticScore);
  const meanCritic = critics.reduce((a, b) => a + b, 0) / critics.length;
  const variance = critics.reduce(
    (sum, c) => sum + (c - meanCritic) ** 2, 0
  ) / critics.length;
  if (variance > criteria.maxCriticVariance) {
    return false;
  }
  
  const resonances = record.occurrences
    .filter(o => o.resonanceScore !== undefined)
    .map(o => o.resonanceScore!);
  if (resonances.length > 0) {
    const avgResonance = resonances.reduce((a, b) => a + b, 0) / resonances.length;
    if (avgResonance < criteria.minResonanceScore) {
      return false;
    }
  }
  
  return true;
}

export function foldProtein(query: string): LogicProtein | null {
  const signature = computeSignature(query);
  const record = patternHistory.get(signature);
  
  if (!record || record.occurrences.length === 0) {
    return null;
  }
  
  const latest = record.occurrences[record.occurrences.length - 1];
  
  const avgCritic = record.occurrences.reduce(
    (sum, o) => sum + o.criticScore, 0
  ) / record.occurrences.length;
  
  const avgKReduction = record.occurrences.reduce(
    (sum, o) => sum + o.kReduction, 0
  ) / record.occurrences.length;
  
  const avgCost = record.occurrences.reduce(
    (sum, o) => sum + (1 / Math.max(o.efficiency, 0.01)), 0
  ) / record.occurrences.length;
  
  const proteinId = `LP_${signature.slice(0, 8)}_${Date.now().toString(36)}`;
  
  const protein: LogicProtein = {
    id: proteinId,
    triggerSignature: signature,
    targetAddress: latest.targetAddress,
    targetCoords: latest.targetCoords,
    responseTemplate: latest.response,
    avgCritic,
    avgKReduction,
    avgCost,
    formationDate: Date.now(),
    useCount: 0,
    lastUsed: Date.now(),
    mutationHistory: []
  };
  
  proteinRegistry.set(proteinId, protein);
  signatureIndex.set(signature, proteinId);
  
  setProteinCount(proteinRegistry.size);
  
  saveProteins();
  
  return protein;
}

export function getProteinCount(): number {
  return proteinRegistry.size;
}

export function getAllProteins(): LogicProtein[] {
  return Array.from(proteinRegistry.values());
}

export function getPatternHistory(query: string): PatternRecord | null {
  const signature = computeSignature(query);
  return patternHistory.get(signature) || null;
}

export function getPatternFrequency(query: string): number {
  const signature = computeSignature(query);
  const record = patternHistory.get(signature);
  return record ? record.occurrences.length / 10 : 0;
}

export function resetProteins(): void {
  proteinRegistry.clear();
  signatureIndex.clear();
  patternHistory.clear();
  setProteinCount(0);
}

function saveProteins(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    
    const data = {
      proteins: Array.from(proteinRegistry.entries()),
      signatureIndex: Array.from(signatureIndex.entries()),
      savedAt: Date.now()
    };
    
    fs.writeFileSync(PROTEINS_FILE, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error('[Proteins] Failed to save:', err);
  }
}

function loadProteins(): void {
  try {
    if (fs.existsSync(PROTEINS_FILE)) {
      const raw = fs.readFileSync(PROTEINS_FILE, 'utf-8');
      const data = JSON.parse(raw);
      
      proteinRegistry.clear();
      signatureIndex.clear();
      
      for (const [id, protein] of data.proteins) {
        proteinRegistry.set(id, protein);
      }
      
      for (const [sig, id] of data.signatureIndex) {
        signatureIndex.set(sig, id);
      }
      
      setProteinCount(proteinRegistry.size);
      
      console.log(`[Proteins] Loaded ${proteinRegistry.size} proteins`);
    }
  } catch (err) {
    console.error('[Proteins] Failed to load:', err);
  }
}

loadProteins();
