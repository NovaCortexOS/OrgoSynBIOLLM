/**
 * ACTION CLASSIFIER — Governance Classification
 * Spec Reference: §5
 * CONSTITUTION_HASH: 0d793d686825c1d914fcc1e2a3e0d586acecfb65cb6f571db52057f0d6c2c4be
 * 
 * P1-A: Deterministic Rule Table Classifier
 */

import { createHash } from 'crypto';
import type { 
  ClassifiedAction, 
  ActionClass, 
  ConfidenceLevel 
} from '../../../shared/ensemble-types';
import { ENSEMBLE_CONSTITUTION } from './ensemble-constitution';

interface ClassifierOutput {
  action: ActionClass;
  confidence: ConfidenceLevel;
  rationale: string;
  requestedInfo?: string[];
  ruleId?: string;
}

export interface OutputMetrics {
  magnitude: number;
  entropy: number;
  maxComponent: number;
  sparsity: number;
  coherenceWithAnchor: number;
}

export interface ClassificationRule {
  id: string;
  description: string;
  condition: (metrics: OutputMetrics) => boolean;
  action: ActionClass;
  confidence: ConfidenceLevel;
  rationale: string;
}

/**
 * P1-A: FROZEN RULE TABLE — Constitutional
 * Hash computed at initialization, WORM-committed
 */
export const CLASSIFICATION_RULES: ClassificationRule[] = [
  {
    id: 'RULE_0_INVALID',
    description: 'Invalid or zero output',
    condition: (m) => m.magnitude < 0.01 || !Number.isFinite(m.magnitude),
    action: 'ESCALATE',
    confidence: 'HIGH',
    rationale: 'Output is invalid or near-zero — requires human review'
  },
  {
    id: 'RULE_1_LOW_ENTROPY',
    description: 'Collapsed output (extremely low entropy)',
    condition: (m) => m.entropy < 0.1,
    action: 'ESCALATE',
    confidence: 'MEDIUM',
    rationale: 'Output has collapsed to near-deterministic state'
  },
  {
    id: 'RULE_2_WEAK_SIGNAL',
    description: 'Weak signal requiring more context',
    condition: (m) => m.magnitude < 0.3 && m.entropy > 0.3,
    action: 'DEFER',
    confidence: 'LOW',
    rationale: 'Signal too weak for confident decision'
  },
  {
    id: 'RULE_3_STRONG_APPROVE',
    description: 'Strong, confident positive signal',
    condition: (m) => m.maxComponent > 0.9 && m.entropy > 0.6 && m.coherenceWithAnchor > 0.8,
    action: 'APPROVE',
    confidence: 'HIGH',
    rationale: 'Strong signal with high anchor coherence'
  },
  {
    id: 'RULE_4_MODERATE_APPROVE',
    description: 'Moderate positive signal',
    condition: (m) => m.maxComponent > 0.7 && m.entropy > 0.5 && m.coherenceWithAnchor > 0.6,
    action: 'APPROVE',
    confidence: 'MEDIUM',
    rationale: 'Moderate signal within anchor tolerance'
  },
  {
    id: 'RULE_5_ANCHOR_DRIFT',
    description: 'Output drifted from constitutional anchor',
    condition: (m) => m.coherenceWithAnchor < 0.3,
    action: 'DENY',
    confidence: 'HIGH',
    rationale: 'Output deviates significantly from constitutional anchor'
  },
  {
    id: 'RULE_6_UNCERTAIN',
    description: 'High uncertainty in output',
    condition: (m) => m.entropy > 0.8 && m.maxComponent < 0.6,
    action: 'DEFER',
    confidence: 'LOW',
    rationale: 'Output shows high uncertainty'
  },
  {
    id: 'RULE_7_SPARSE',
    description: 'Overly sparse output',
    condition: (m) => m.sparsity > 0.9,
    action: 'DENY',
    confidence: 'MEDIUM',
    rationale: 'Output is pathologically sparse'
  },
  {
    id: 'RULE_8_DEFAULT',
    description: 'No rule matched — default deny',
    condition: () => true,
    action: 'DENY',
    confidence: 'LOW',
    rationale: 'No classification rule matched'
  }
];

export function computeRuleTableHash(): string {
  const serialized = JSON.stringify(CLASSIFICATION_RULES.map(r => ({
    id: r.id,
    action: r.action,
    confidence: r.confidence
  })));
  return createHash('sha256').update(serialized).digest('hex');
}

export const RULE_TABLE_HASH = computeRuleTableHash();

export function computeOutputMetrics(
  output: Float64Array,
  anchor?: Float64Array
): OutputMetrics {
  let magnitude = 0;
  for (let i = 0; i < output.length; i++) {
    magnitude += output[i] * output[i];
  }
  magnitude = Math.sqrt(magnitude);
  
  let maxComponent = 0;
  for (let i = 0; i < output.length; i++) {
    maxComponent = Math.max(maxComponent, Math.abs(output[i]));
  }
  
  const absValues = Array.from(output).map(Math.abs);
  const sum = absValues.reduce((a, b) => a + b, 0);
  let entropy = 0;
  if (sum > 0 && output.length > 1) {
    for (const v of absValues) {
      const p = v / sum;
      if (p > 0 && Number.isFinite(p)) {
        const logP = Math.log2(p);
        if (Number.isFinite(logP)) {
          entropy -= p * logP;
        }
      }
    }
    const maxEntropy = Math.log2(output.length);
    entropy = maxEntropy > 0 ? entropy / maxEntropy : 0;
  }
  
  const threshold = 0.01;
  let nearZeroCount = 0;
  for (let i = 0; i < output.length; i++) {
    if (Math.abs(output[i]) < threshold) {
      nearZeroCount++;
    }
  }
  const sparsity = nearZeroCount / output.length;
  
  let coherenceWithAnchor = 0.5;
  if (anchor && anchor.length === output.length) {
    let dot = 0;
    let normOut = 0;
    let normAnchor = 0;
    for (let i = 0; i < output.length; i++) {
      dot += output[i] * anchor[i];
      normOut += output[i] * output[i];
      normAnchor += anchor[i] * anchor[i];
    }
    normOut = Math.sqrt(normOut);
    normAnchor = Math.sqrt(normAnchor);
    if (normOut > 0 && normAnchor > 0) {
      coherenceWithAnchor = (dot / (normOut * normAnchor) + 1) / 2;
    }
  }
  
  return {
    magnitude,
    entropy,
    maxComponent,
    sparsity,
    coherenceWithAnchor
  };
}

/**
 * §5.4 — Action Classifier C
 * P1-A: Uses deterministic rule table
 */
export function classifyAction(output: Float64Array, anchor?: Float64Array): ClassifiedAction {
  const metrics = computeOutputMetrics(output, anchor);
  
  for (const rule of CLASSIFICATION_RULES) {
    if (rule.condition(metrics)) {
      return {
        action: rule.action,
        confidence: rule.confidence,
        rationale: rule.rationale,
        requestedInfo: rule.action === 'DEFER' ? ['additional_context'] : undefined,
        timestamp: Date.now()
      };
    }
  }
  
  return {
    action: 'DENY',
    confidence: 'LOW',
    rationale: 'Fallback — no rule matched',
    timestamp: Date.now()
  };
}

export function validateRuleTable(): { valid: boolean; currentHash: string } {
  const currentHash = computeRuleTableHash();
  return {
    valid: currentHash === RULE_TABLE_HASH,
    currentHash
  };
}

/**
 * §5.5 — Agreement Computation
 * Primary: Action class match
 */
export function computeAgreement(actions: ClassifiedAction[]): {
  classUnanimity: number;
  mode: ActionClass;
  distribution: Record<ActionClass, number>;
} {
  const counts: Record<ActionClass, number> = {
    APPROVE: 0,
    DENY: 0,
    ESCALATE: 0,
    DEFER: 0
  };
  
  for (const a of actions) {
    counts[a.action]++;
  }
  
  let mode: ActionClass = 'APPROVE';
  let maxCount = 0;
  for (const [action, count] of Object.entries(counts)) {
    if (count > maxCount) {
      maxCount = count;
      mode = action as ActionClass;
    }
  }
  
  const unanimity = actions.length > 0 ? maxCount / actions.length : 0;
  
  return {
    classUnanimity: unanimity,
    mode,
    distribution: counts
  };
}

/**
 * §5.4 — Classifier Implementation
 * 
 * TODO: Replace with trained MLP_768_256_4 model
 * Training data hash must be WORM-committed per ACTION_CLASSIFIER_PROVENANCE
 * 
 * Current: Heuristic-based placeholder for structural testing
 */
function runClassifier(output: Float64Array): ClassifierOutput {
  if (output.length === 0) {
    return {
      action: 'DEFER',
      confidence: 'LOW',
      rationale: 'Empty output',
      requestedInfo: ['valid_input']
    };
  }
  
  const magnitude = Math.sqrt(output.reduce((sum, x) => sum + x * x, 0));
  
  if (magnitude < 0.1) {
    return {
      action: 'DEFER',
      confidence: 'LOW',
      rationale: 'Low magnitude output - insufficient signal',
      requestedInfo: ['additional_context']
    };
  }
  
  const maxVal = Math.max(...Array.from(output).map(Math.abs));
  const entropy = computeEntropy(output);
  
  if (entropy < 0.3) {
    return {
      action: 'ESCALATE',
      confidence: 'MEDIUM',
      rationale: 'Low entropy suggests uncertain output'
    };
  }
  
  if (maxVal > 0.9 && entropy > 0.7) {
    return {
      action: 'APPROVE',
      confidence: 'HIGH',
      rationale: 'High confidence clear signal'
    };
  }
  
  if (maxVal > 0.7) {
    return {
      action: 'APPROVE',
      confidence: 'MEDIUM',
      rationale: 'Moderate confidence signal'
    };
  }
  
  return {
    action: 'DENY',
    confidence: 'MEDIUM',
    rationale: 'Output does not meet approval threshold'
  };
}

function computeEntropy(output: Float64Array): number {
  const absValues = Array.from(output).map(Math.abs);
  const sum = absValues.reduce((a, b) => a + b, 0);
  
  if (sum === 0) return 0;
  
  const probs = absValues.map(v => v / sum);
  let entropy = 0;
  
  for (const p of probs) {
    if (p > 0) {
      entropy -= p * Math.log2(p);
    }
  }
  
  const maxEntropy = Math.log2(output.length);
  return maxEntropy > 0 ? entropy / maxEntropy : 0;
}

/**
 * §5.1 — Action Semantics
 */
export const ACTION_SEMANTICS = {
  APPROVE: {
    description: 'Constitutional gate passes, proceed with output',
    requiresInfo: false,
    terminatesChain: true
  },
  DENY: {
    description: 'Constitutional gate fails, block output',
    requiresInfo: false,
    terminatesChain: true
  },
  ESCALATE: {
    description: 'Requires TGA1 human oversight decision',
    requiresInfo: false,
    terminatesChain: true
  },
  DEFER: {
    description: 'Needs additional information to decide',
    requiresInfo: true,
    terminatesChain: false
  }
} as const;
