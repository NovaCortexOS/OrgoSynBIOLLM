/**
 * CRITIC Feedback Loop
 * 
 * Closes the learning loop by:
 * 1. Recording (babelCoord, response, criticScore, timestamp) for each response
 * 2. Reinforcing templates with high CRITIC scores
 * 3. Weakening templates with low CRITIC scores
 * 4. Using weights to influence future template selection
 */

import * as fs from 'fs';
import * as path from 'path';

export interface CriticFeedbackEntry {
  babelCoordinate: string;
  input: string;
  response: string;
  criticScore: number;
  timestamp: number;
  templateText?: string;
  reinforced: boolean;
}

export interface TemplateWeight {
  templateText: string;
  weight: number;
  timesReinforced: number;
  timesWeakened: number;
  lastUpdated: number;
  queriesSinceSelected: number;  // Track how long since last selection
}

const DATA_DIR = path.join(process.cwd(), 'data', 'feedback');
const HISTORY_FILE = path.join(DATA_DIR, 'critic_history.json');
const WEIGHTS_FILE = path.join(DATA_DIR, 'template_weights.json');

// CALIBRATED CONSTANTS - weight is a tiebreaker, not an override
const REINFORCE_THRESHOLD = 0.7;
const WEAKEN_THRESHOLD = 0.5;    // Was 0.3 - now actually triggers
const WEIGHT_DELTA = 0.02;       // Was 0.1 - slower reinforcement (2% per step)
const MAX_WEIGHT = 1.2;          // Was 2.0 - max 20% boost, not 100%
const MIN_WEIGHT = 0.8;          // Allow slight penalty
const DECAY_RATE = 0.95;         // 5% decay toward baseline
const DECAY_INTERVAL = 10;       // Decay every 10 queries
const MAX_HISTORY = 500;

class CriticFeedbackSystem {
  private history: CriticFeedbackEntry[] = [];
  private templateWeights: Map<string, TemplateWeight> = new Map();
  private initialized: boolean = false;
  private queryCount: number = 0;  // Track total queries for decay timing

  constructor() {
    this.ensureDataDir();
    this.loadFromDisk();
  }

  private ensureDataDir(): void {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  }

  private loadFromDisk(): void {
    try {
      if (fs.existsSync(HISTORY_FILE)) {
        const data = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf-8'));
        this.history = data.history || [];
        console.log(`[CRITIC] Loaded ${this.history.length} history entries`);
      }
      
      if (fs.existsSync(WEIGHTS_FILE)) {
        const data = JSON.parse(fs.readFileSync(WEIGHTS_FILE, 'utf-8'));
        this.templateWeights = new Map(Object.entries(data.weights || {}));
        console.log(`[CRITIC] Loaded ${this.templateWeights.size} template weights`);
      }
      
      this.initialized = true;
    } catch (err) {
      console.error('[CRITIC] Error loading from disk:', err);
      this.initialized = true;
    }
  }

  private saveToDisk(): void {
    try {
      fs.writeFileSync(HISTORY_FILE, JSON.stringify({
        history: this.history.slice(-MAX_HISTORY)
      }, null, 2));
      
      const weightsObj: Record<string, TemplateWeight> = {};
      for (const [key, val] of this.templateWeights) {
        weightsObj[key] = val;
      }
      fs.writeFileSync(WEIGHTS_FILE, JSON.stringify({
        weights: weightsObj
      }, null, 2));
    } catch (err) {
      console.error('[CRITIC] Error saving to disk:', err);
    }
  }

  recordFeedback(
    babelCoordinate: string,
    input: string,
    response: string,
    criticScore: number,
    templateText?: string
  ): { reinforced: boolean; action: 'reinforce' | 'weaken' | 'neutral' } {
    this.queryCount++;
    
    // Apply decay every DECAY_INTERVAL queries
    if (this.queryCount % DECAY_INTERVAL === 0) {
      this.applyDecay();
    }
    
    const entry: CriticFeedbackEntry = {
      babelCoordinate,
      input,
      response,
      criticScore,
      timestamp: Date.now(),
      templateText,
      reinforced: false
    };

    let action: 'reinforce' | 'weaken' | 'neutral' = 'neutral';

    // Increment queriesSinceSelected for all templates
    for (const [key, w] of this.templateWeights) {
      w.queriesSinceSelected++;
    }

    if (templateText) {
      const weight = this.getTemplateWeight(templateText);
      
      // Reset queriesSinceSelected for selected template
      weight.queriesSinceSelected = 0;
      
      if (criticScore >= REINFORCE_THRESHOLD) {
        weight.weight = Math.min(MAX_WEIGHT, weight.weight + WEIGHT_DELTA);
        weight.timesReinforced++;
        entry.reinforced = true;
        action = 'reinforce';
      } else if (criticScore <= WEAKEN_THRESHOLD) {
        weight.weight = Math.max(MIN_WEIGHT, weight.weight - WEIGHT_DELTA);
        weight.timesWeakened++;
        action = 'weaken';
      }
      
      weight.lastUpdated = Date.now();
      this.templateWeights.set(templateText, weight);
    }

    this.history.push(entry);
    
    if (this.history.length > MAX_HISTORY) {
      this.history = this.history.slice(-MAX_HISTORY);
    }

    this.saveToDisk();

    return { reinforced: entry.reinforced, action };
  }
  
  private applyDecay(): void {
    // Decay all weights toward baseline (1.0)
    for (const [key, w] of this.templateWeights) {
      // weight = 1.0 + (weight - 1.0) * DECAY_RATE
      const deviation = w.weight - 1.0;
      w.weight = 1.0 + deviation * DECAY_RATE;
      
      // Accelerated decay for templates not selected in a long time
      if (w.queriesSinceSelected > 20) {
        const additionalDecay = Math.min(0.02, (w.queriesSinceSelected - 20) * 0.001);
        w.weight = Math.max(MIN_WEIGHT, w.weight - additionalDecay);
      }
    }
    console.log(`[CRITIC] Applied decay to ${this.templateWeights.size} templates`);
  }

  getTemplateWeight(templateText: string): TemplateWeight {
    if (!this.templateWeights.has(templateText)) {
      this.templateWeights.set(templateText, {
        templateText,
        weight: 1.0,
        timesReinforced: 0,
        timesWeakened: 0,
        lastUpdated: Date.now(),
        queriesSinceSelected: 0
      });
    }
    return this.templateWeights.get(templateText)!;
  }

  getWeightMultiplier(templateText: string): number {
    const weight = this.templateWeights.get(templateText);
    return weight ? weight.weight : 1.0;
  }
  
  resetAllWeights(): { count: number; previousMaxWeight: number } {
    let previousMaxWeight = 1.0;
    for (const [key, w] of this.templateWeights) {
      if (w.weight > previousMaxWeight) {
        previousMaxWeight = w.weight;
      }
      w.weight = 1.0;
      w.queriesSinceSelected = 0;
    }
    this.saveToDisk();
    console.log(`[CRITIC] Reset ${this.templateWeights.size} templates to weight 1.0 (was max ${previousMaxWeight})`);
    return { count: this.templateWeights.size, previousMaxWeight };
  }

  getHistory(limit: number = 50): CriticFeedbackEntry[] {
    return this.history.slice(-limit).reverse();
  }

  getStats(): {
    totalFeedback: number;
    avgCriticScore: number;
    reinforcedCount: number;
    weakenedCount: number;
    topTemplates: Array<{ text: string; weight: number; reinforced: number }>;
    weakTemplates: Array<{ text: string; weight: number; weakened: number }>;
  } {
    const totalFeedback = this.history.length;
    const avgCriticScore = totalFeedback > 0
      ? this.history.reduce((sum, e) => sum + e.criticScore, 0) / totalFeedback
      : 0;

    let reinforcedCount = 0;
    let weakenedCount = 0;

    const templatesArr: Array<{ text: string; weight: number; reinforced: number; weakened: number }> = [];
    
    for (const [text, w] of this.templateWeights) {
      templatesArr.push({
        text: text.slice(0, 80) + (text.length > 80 ? '...' : ''),
        weight: w.weight,
        reinforced: w.timesReinforced,
        weakened: w.timesWeakened
      });
      reinforcedCount += w.timesReinforced;
      weakenedCount += w.timesWeakened;
    }

    templatesArr.sort((a, b) => b.weight - a.weight);

    return {
      totalFeedback,
      avgCriticScore,
      reinforcedCount,
      weakenedCount,
      topTemplates: templatesArr.slice(0, 10).map(t => ({
        text: t.text,
        weight: t.weight,
        reinforced: t.reinforced
      })),
      weakTemplates: templatesArr.slice(-10).reverse().map(t => ({
        text: t.text,
        weight: t.weight,
        weakened: t.weakened
      }))
    };
  }

  getRunningAverage(windowSize: number = 20): number {
    const recent = this.history.slice(-windowSize);
    if (recent.length === 0) return 0;
    return recent.reduce((sum, e) => sum + e.criticScore, 0) / recent.length;
  }
}

export const criticFeedback = new CriticFeedbackSystem();
