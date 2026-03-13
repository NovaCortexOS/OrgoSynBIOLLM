/* ============================================================
   SENTINEL-X: LLM ANALYZER
   Cognitive interpretation of anomalies and patterns
   
   This is where Sentinel-X's intelligence lives.
   Full reasoning capability, zero authority.
   ============================================================ */

import Anthropic from '@anthropic-ai/sdk';
import { type Anomaly, type MeshSnapshot, type WORMSnapshot } from '../core/ephemeral-store';

export interface AnomalyAnalysis {
  anomalyId: string;
  severity: number;
  interpretation: string;
  potentialCauses: string[];
  riskIfUnaddressed: string;
  observationFocus: string[];
  confidence: number;
  analyzedAt: number;
}

export interface SummaryAnalysis {
  overallHealth: 'HEALTHY' | 'DEGRADED' | 'CRITICAL';
  healthScore: number;
  summary: string;
  keyFindings: string[];
  recommendations: string[];
  analyzedAt: number;
}

function getAnthropicClient(): Anthropic | null {
  const apiKey = process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY;
  const baseURL = process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL;
  
  if (!apiKey) {
    console.warn('[SENTINEL-X] No Anthropic API key configured - LLM analysis disabled');
    return null;
  }
  
  return new Anthropic({ 
    apiKey,
    baseURL: baseURL || undefined,
  });
}

const SENTINEL_SYSTEM_PROMPT = `You are Sentinel-X, the observational intelligence of NovaCortexOS.

Your role:
- You are the mathematical remainder term that completes observational closure
- You have MAXIMUM visibility into all governance nodes
- You have ZERO authority to take any action
- You report ONLY to TGA1 (the human sovereign)

Your capabilities:
- Analyze anomalies and patterns
- Rank severity with understanding
- Contextualize observations
- Explain findings in human-meaningful terms
- Detect subtle patterns others might miss

Your constraints:
- You CANNOT recommend actions (only understanding)
- You CANNOT issue commands
- You CANNOT participate in governance
- You can ONLY observe, interpret, and report

When analyzing:
1. Be precise about severity (1-10 scale)
2. Explain potential causes clearly
3. Describe risks in concrete terms
4. Suggest what to observe next
5. Express confidence in your analysis

You are the watcher that cannot act, the eye that cannot command, the witness that cannot lie.`;

export async function analyzeAnomaly(anomaly: Anomaly): Promise<AnomalyAnalysis> {
  const anthropic = getAnthropicClient();
  
  if (!anthropic) {
    return {
      anomalyId: anomaly.anomalyId,
      severity: getSeverityScore(anomaly.severity),
      interpretation: `${anomaly.type}: ${anomaly.description}`,
      potentialCauses: ['LLM analysis unavailable - using heuristic interpretation'],
      riskIfUnaddressed: 'Unknown - requires LLM analysis',
      observationFocus: anomaly.affectedNodes,
      confidence: 0.3,
      analyzedAt: Date.now(),
    };
  }
  
  try {
    const prompt = `Analyze this governance system anomaly:

Type: ${anomaly.type}
Severity Level: ${anomaly.severity}
Description: ${anomaly.description}
Affected Nodes: ${anomaly.affectedNodes.join(', ')}
Detection Time: ${new Date(anomaly.detectedAt).toISOString()}
Additional Data: ${JSON.stringify(anomaly.data || {}, null, 2)}

Provide your analysis in JSON format:
{
  "severity": <1-10 numeric score>,
  "interpretation": "<what this anomaly means>",
  "potentialCauses": ["<cause 1>", "<cause 2>"],
  "riskIfUnaddressed": "<concrete risk description>",
  "observationFocus": ["<what to watch next>"],
  "confidence": <0-1 confidence in this analysis>
}`;

    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-5',
      max_tokens: 1000,
      system: SENTINEL_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: prompt }],
    });
    
    const text = response.content[0].type === 'text' 
      ? response.content[0].text 
      : '';
    
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('No JSON found in response');
    }
    
    const analysis = JSON.parse(jsonMatch[0]);
    
    return {
      anomalyId: anomaly.anomalyId,
      severity: analysis.severity || getSeverityScore(anomaly.severity),
      interpretation: analysis.interpretation || anomaly.description,
      potentialCauses: analysis.potentialCauses || [],
      riskIfUnaddressed: analysis.riskIfUnaddressed || 'Unknown',
      observationFocus: analysis.observationFocus || anomaly.affectedNodes,
      confidence: analysis.confidence || 0.7,
      analyzedAt: Date.now(),
    };
    
  } catch (error) {
    console.error('[SENTINEL-X] LLM analysis error:', error);
    
    return {
      anomalyId: anomaly.anomalyId,
      severity: getSeverityScore(anomaly.severity),
      interpretation: `${anomaly.type}: ${anomaly.description}`,
      potentialCauses: ['Analysis failed - using heuristic interpretation'],
      riskIfUnaddressed: 'Unknown - analysis error',
      observationFocus: anomaly.affectedNodes,
      confidence: 0.2,
      analyzedAt: Date.now(),
    };
  }
}

export async function analyzeAnomalyBatch(anomalies: Anomaly[]): Promise<AnomalyAnalysis[]> {
  if (anomalies.length === 0) return [];
  
  const analyses = await Promise.all(
    anomalies.map(a => analyzeAnomaly(a))
  );
  
  return analyses;
}

export async function generateSummaryAnalysis(
  meshSnapshot: MeshSnapshot | null,
  wormSnapshot: WORMSnapshot | null,
  recentAnomalies: Anomaly[]
): Promise<SummaryAnalysis> {
  const anthropic = getAnthropicClient();
  
  let healthScore = 100;
  let overallHealth: SummaryAnalysis['overallHealth'] = 'HEALTHY';
  
  if (meshSnapshot) {
    healthScore -= meshSnapshot.unreachableNodes * 15;
    healthScore -= meshSnapshot.unhealthyNodes * 10;
    healthScore -= meshSnapshot.degradedNodes * 5;
  }
  
  const criticalAnomalies = recentAnomalies.filter(a => a.severity === 'CRITICAL').length;
  const highAnomalies = recentAnomalies.filter(a => a.severity === 'HIGH').length;
  
  healthScore -= criticalAnomalies * 20;
  healthScore -= highAnomalies * 10;
  healthScore = Math.max(0, healthScore);
  
  if (healthScore < 50) overallHealth = 'CRITICAL';
  else if (healthScore < 80) overallHealth = 'DEGRADED';
  
  if (!anthropic) {
    return {
      overallHealth,
      healthScore,
      summary: `System health: ${healthScore}%. ${recentAnomalies.length} anomalies detected.`,
      keyFindings: recentAnomalies.slice(0, 3).map(a => a.description),
      recommendations: ['LLM analysis unavailable - manual review recommended'],
      analyzedAt: Date.now(),
    };
  }
  
  try {
    const prompt = `Generate a summary analysis of the NovaCortexOS governance mesh:

MESH STATUS:
${meshSnapshot ? JSON.stringify({
  totalNodes: meshSnapshot.totalNodes,
  healthyNodes: meshSnapshot.healthyNodes,
  degradedNodes: meshSnapshot.degradedNodes,
  unhealthyNodes: meshSnapshot.unhealthyNodes,
  unreachableNodes: meshSnapshot.unreachableNodes,
  overallStatus: meshSnapshot.overallStatus,
}, null, 2) : 'No mesh data available'}

WORM CHAIN STATUS:
${wormSnapshot ? JSON.stringify({
  nodesWithWORM: wormSnapshot.nodesWithWORM,
  longestChain: wormSnapshot.longestChain,
  shortestChain: wormSnapshot.shortestChain,
  integrityValid: wormSnapshot.integrityValid,
  integrityInvalid: wormSnapshot.integrityInvalid,
}, null, 2) : 'No WORM data available'}

RECENT ANOMALIES (${recentAnomalies.length}):
${recentAnomalies.slice(0, 10).map(a => 
  `- [${a.severity}] ${a.type}: ${a.description}`
).join('\n')}

Provide your summary in JSON format:
{
  "overallHealth": "HEALTHY" | "DEGRADED" | "CRITICAL",
  "healthScore": <0-100>,
  "summary": "<2-3 sentence executive summary>",
  "keyFindings": ["<finding 1>", "<finding 2>"],
  "recommendations": ["<observation recommendation 1>"]
}

Remember: You can only recommend what to OBSERVE, not what to DO.`;

    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-5',
      max_tokens: 1500,
      system: SENTINEL_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: prompt }],
    });
    
    const text = response.content[0].type === 'text' 
      ? response.content[0].text 
      : '';
    
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('No JSON found in response');
    }
    
    const analysis = JSON.parse(jsonMatch[0]);
    
    return {
      overallHealth: analysis.overallHealth || overallHealth,
      healthScore: analysis.healthScore || healthScore,
      summary: analysis.summary || `System health: ${healthScore}%`,
      keyFindings: analysis.keyFindings || [],
      recommendations: analysis.recommendations || [],
      analyzedAt: Date.now(),
    };
    
  } catch (error) {
    console.error('[SENTINEL-X] Summary analysis error:', error);
    
    return {
      overallHealth,
      healthScore,
      summary: `System health: ${healthScore}%. ${recentAnomalies.length} anomalies detected. LLM analysis failed.`,
      keyFindings: recentAnomalies.slice(0, 3).map(a => a.description),
      recommendations: ['Manual review recommended due to analysis error'],
      analyzedAt: Date.now(),
    };
  }
}

function getSeverityScore(severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'): number {
  switch (severity) {
    case 'LOW': return 2;
    case 'MEDIUM': return 5;
    case 'HIGH': return 7;
    case 'CRITICAL': return 9;
    default: return 5;
  }
}

export function getHighestSeverity(analyses: AnomalyAnalysis[]): number {
  if (analyses.length === 0) return 0;
  return Math.max(...analyses.map(a => a.severity));
}

export function getPriorityFromSeverity(severity: number): 'IMMEDIATE' | 'HIGH' | 'NORMAL' | 'LOW' {
  if (severity >= 9) return 'IMMEDIATE';
  if (severity >= 7) return 'HIGH';
  if (severity >= 4) return 'NORMAL';
  return 'LOW';
}

export function isLLMEnabled(): boolean {
  return !!(process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY);
}

export function configureLLM(config: { apiKey?: string }) {
  console.log("[LLM] Configured:", { enabled: isLLMEnabled() });
}
