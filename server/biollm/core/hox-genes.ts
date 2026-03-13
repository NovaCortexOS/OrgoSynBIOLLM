/**
 * HOX Gene Layer - Master Regulators for Domain Transfer
 * 
 * Biological basis: HOX genes establish body plan patterns across all animals.
 * BioLLM application: HOX genes establish REASONING patterns across all domains.
 * 
 * Key insight: Same hierarchical structure, different vocabulary expression.
 * 
 * Colinearity: Chromosomes arranged in order of expression along the arc:
 *   Chr1-4:   INPUT phase (establish context)
 *   Chr5-8:   CORE phase (process information)
 *   Chr9-12:  MEMORY phase (retrieve patterns)
 *   Chr13-16: ATTENTION phase (focus on key elements)
 *   Chr17-20: OUTPUT phase (generate response)
 *   Chr21-23: REPAIR/AUDIT phase (validate and correct)
 */

export type ArcPhase = 'PROMPT' | 'REFLECTION' | 'CHALLENGE' | 'CLARIFICATION' | 'SYNTHESIS' | 'AUDIT';

export type Domain = 'NEUROSCIENCE' | 'FINANCE' | 'SYSTEMS' | 'BIOLOGY' | 'GENERAL';

export interface HoxGene {
  id: string;
  domain: Domain;
  anteriorBoundary: ArcPhase;
  posteriorBoundary: ArcPhase;
  requiredCofactors: string[];
  targetGenes: string[];
  vocabularyPatterns: Map<string, string>;
  expressionLevel: number;
}

export interface MethylationState {
  geneId: string;
  isMethylated: boolean;
  domain: Domain;
  reason: string;
}

export interface SiRNARule {
  pattern: RegExp;
  action: 'BLOCK' | 'REDIRECT' | 'MODULATE';
  replacementDomain?: Domain;
  reason: string;
}

export interface MiRNAModulator {
  target: Domain;
  expressionLevel: number;
  activeDomain: Domain;
}

export interface LigandChannel {
  channelId: string;
  domain: Domain;
  ligands: string[];
  ligandOperator: 'AND' | 'OR';
  state: 'OPEN' | 'CLOSED';
}

export class HoxGeneLayer {
  private hoxGenes: Map<string, HoxGene> = new Map();
  private methylationStates: Map<string, MethylationState> = new Map();
  private siRNARules: SiRNARule[] = [];
  private miRNAModulators: MiRNAModulator[] = [];
  private ligandChannels: Map<string, LigandChannel> = new Map();
  private activeDomain: Domain = 'GENERAL';

  constructor() {
    this.initializeHoxGenes();
    this.initializeSiRNARules();
    this.initializeMiRNAModulators();
    this.initializeLigandChannels();
  }

  private initializeHoxGenes(): void {
    const domains: Domain[] = ['NEUROSCIENCE', 'FINANCE', 'SYSTEMS', 'BIOLOGY', 'GENERAL'];
    
    for (const domain of domains) {
      const hoxGene: HoxGene = {
        id: `HOX-${domain}`,
        domain,
        anteriorBoundary: 'PROMPT',
        posteriorBoundary: 'AUDIT',
        requiredCofactors: [],
        targetGenes: [],
        vocabularyPatterns: this.getVocabularyPatterns(domain),
        expressionLevel: domain === 'GENERAL' ? 1.0 : 0.0
      };
      this.hoxGenes.set(hoxGene.id, hoxGene);
    }
  }

  private getVocabularyPatterns(domain: Domain): Map<string, string> {
    const patterns = new Map<string, string>();
    
    switch (domain) {
      case 'NEUROSCIENCE':
        patterns.set('structure', 'neural circuit');
        patterns.set('connection', 'axon projection');
        patterns.set('region', 'brain region');
        patterns.set('signal', 'neural signal');
        patterns.set('hierarchy', 'cortical hierarchy');
        patterns.set('integration', 'synaptic integration');
        patterns.set('flow', 'information flow');
        patterns.set('node', 'neuron');
        patterns.set('network', 'neural network');
        patterns.set('density', 'axon density');
        break;
        
      case 'FINANCE':
        patterns.set('structure', 'market structure');
        patterns.set('connection', 'capital flow');
        patterns.set('region', 'market sector');
        patterns.set('signal', 'price signal');
        patterns.set('hierarchy', 'asset hierarchy');
        patterns.set('integration', 'portfolio integration');
        patterns.set('flow', 'capital flow');
        patterns.set('node', 'trading entity');
        patterns.set('network', 'financial network');
        patterns.set('density', 'transaction density');
        break;
        
      case 'SYSTEMS':
        patterns.set('structure', 'system architecture');
        patterns.set('connection', 'API endpoint');
        patterns.set('region', 'service cluster');
        patterns.set('signal', 'message');
        patterns.set('hierarchy', 'service hierarchy');
        patterns.set('integration', 'system integration');
        patterns.set('flow', 'data flow');
        patterns.set('node', 'service instance');
        patterns.set('network', 'distributed system');
        patterns.set('density', 'request throughput');
        break;
        
      case 'BIOLOGY':
        patterns.set('structure', 'cellular structure');
        patterns.set('connection', 'signaling pathway');
        patterns.set('region', 'tissue region');
        patterns.set('signal', 'molecular signal');
        patterns.set('hierarchy', 'organ hierarchy');
        patterns.set('integration', 'metabolic integration');
        patterns.set('flow', 'metabolic flow');
        patterns.set('node', 'cell');
        patterns.set('network', 'regulatory network');
        patterns.set('density', 'cell density');
        break;
        
      case 'GENERAL':
        patterns.set('structure', 'hierarchical structure');
        patterns.set('connection', 'relationship');
        patterns.set('region', 'domain');
        patterns.set('signal', 'information');
        patterns.set('hierarchy', 'nested hierarchy');
        patterns.set('integration', 'cross-level integration');
        patterns.set('flow', 'process flow');
        patterns.set('node', 'element');
        patterns.set('network', 'interconnected system');
        patterns.set('density', 'activity level');
        break;
    }
    
    return patterns;
  }

  private initializeSiRNARules(): void {
    this.siRNARules = [
      {
        pattern: /\b(axon|neuron|brain|cortex|synapse|dendrite)\b/gi,
        action: 'REDIRECT',
        replacementDomain: 'NEUROSCIENCE',
        reason: 'Neuroscience-specific vocabulary detected'
      },
      {
        pattern: /\b(market|stock|bond|portfolio|asset|equity|trading)\b/gi,
        action: 'REDIRECT',
        replacementDomain: 'FINANCE',
        reason: 'Finance-specific vocabulary detected'
      },
      {
        pattern: /\b(server|API|endpoint|microservice|container|kubernetes)\b/gi,
        action: 'REDIRECT',
        replacementDomain: 'SYSTEMS',
        reason: 'Systems-specific vocabulary detected'
      },
      {
        pattern: /\b(cell|gene|protein|DNA|RNA|enzyme|metabolic)\b/gi,
        action: 'REDIRECT',
        replacementDomain: 'BIOLOGY',
        reason: 'Biology-specific vocabulary detected'
      }
    ];
  }

  private initializeMiRNAModulators(): void {
    const domains: Domain[] = ['NEUROSCIENCE', 'FINANCE', 'SYSTEMS', 'BIOLOGY'];
    
    for (const sourceDomain of domains) {
      for (const targetDomain of domains) {
        if (sourceDomain !== targetDomain) {
          this.miRNAModulators.push({
            target: sourceDomain,
            expressionLevel: 0.1,
            activeDomain: targetDomain
          });
        }
      }
    }
  }

  private initializeLigandChannels(): void {
    const domains: Domain[] = ['NEUROSCIENCE', 'FINANCE', 'SYSTEMS', 'BIOLOGY', 'GENERAL'];
    
    for (const domain of domains) {
      this.ligandChannels.set(`CHANNEL-${domain}`, {
        channelId: `CHANNEL-${domain}`,
        domain,
        ligands: [`DOMAIN_${domain}`, `CONTEXT_${domain}`],
        ligandOperator: 'OR',
        state: domain === 'GENERAL' ? 'OPEN' : 'CLOSED'
      });
    }
  }

  detectDomain(prompt: string): Domain {
    const promptLower = prompt.toLowerCase();
    
    const domainScores: Map<Domain, number> = new Map([
      ['NEUROSCIENCE', 0],
      ['FINANCE', 0],
      ['SYSTEMS', 0],
      ['BIOLOGY', 0],
      ['GENERAL', 1]
    ]);

    const domainKeywords: Map<Domain, string[]> = new Map([
      ['NEUROSCIENCE', ['brain', 'neuron', 'axon', 'neural', 'cortex', 'synapse', 'cognitive', 'LSFM', 'projection']],
      ['FINANCE', ['market', 'stock', 'bond', 'portfolio', 'trading', 'financial', 'investment', 'capital', 'asset', 'equity', 'price']],
      ['SYSTEMS', ['server', 'API', 'system', 'architecture', 'service', 'distributed', 'infrastructure', 'kubernetes', 'cloud', 'endpoint']],
      ['BIOLOGY', ['cell', 'gene', 'DNA', 'RNA', 'protein', 'enzyme', 'metabolic', 'tissue', 'organism', 'HOX', 'homeobox']]
    ]);

    for (const [domain, keywords] of domainKeywords) {
      for (const keyword of keywords) {
        if (promptLower.includes(keyword.toLowerCase())) {
          domainScores.set(domain, (domainScores.get(domain) || 0) + 1);
        }
      }
    }

    let maxDomain: Domain = 'GENERAL';
    let maxScore = 0;
    
    for (const [domain, score] of domainScores) {
      if (score > maxScore) {
        maxScore = score;
        maxDomain = domain;
      }
    }

    return maxDomain;
  }

  activateDomain(domain: Domain): void {
    this.activeDomain = domain;
    
    for (const [id, hoxGene] of this.hoxGenes) {
      hoxGene.expressionLevel = hoxGene.domain === domain ? 1.0 : 0.1;
    }
    
    for (const [id, channel] of this.ligandChannels) {
      channel.state = channel.domain === domain || channel.domain === 'GENERAL' ? 'OPEN' : 'CLOSED';
    }
    
    for (const [geneId, state] of this.methylationStates) {
      const hoxGene = this.hoxGenes.get(geneId);
      if (hoxGene) {
        state.isMethylated = hoxGene.domain !== domain && hoxGene.domain !== 'GENERAL';
      }
    }
  }

  getActiveVocabulary(): Map<string, string> {
    const hoxGene = this.hoxGenes.get(`HOX-${this.activeDomain}`);
    if (hoxGene) {
      return hoxGene.vocabularyPatterns;
    }
    return this.hoxGenes.get('HOX-GENERAL')?.vocabularyPatterns || new Map();
  }

  transformOutput(text: string, targetDomain: Domain): string {
    if (targetDomain === 'NEUROSCIENCE') {
      return text;
    }

    const sourceVocab = this.getVocabularyPatterns('NEUROSCIENCE');
    const targetVocab = this.getVocabularyPatterns(targetDomain);
    
    let transformed = text;

    const directReplacements: Map<RegExp, string> = new Map();
    
    if (targetDomain === 'FINANCE') {
      directReplacements.set(/\baxon(s)?\b/gi, 'capital flow$1');
      directReplacements.set(/\bneuron(s)?\b/gi, 'trading entit$1');
      directReplacements.set(/\bbrain region(s)?\b/gi, 'market sector$1');
      directReplacements.set(/\bneural circuit(s)?\b/gi, 'financial network$1');
      directReplacements.set(/\bcortex\b/gi, 'exchange');
      directReplacements.set(/\bsynapse(s)?\b/gi, 'transaction$1');
      directReplacements.set(/\bwhole-brain\b/gi, 'market-wide');
      directReplacements.set(/\bLSFM\b/gi, 'high-frequency trading');
      directReplacements.set(/\bAllen atlas\b/gi, 'market index');
      directReplacements.set(/\bsegmentation\b/gi, 'classification');
      directReplacements.set(/\bregistration\b/gi, 'alignment');
      directReplacements.set(/\bprojection(s)?\b/gi, 'position$1');
      directReplacements.set(/\bdensity\b/gi, 'volume');
      directReplacements.set(/\bconnectivity\b/gi, 'correlation');
    } else if (targetDomain === 'SYSTEMS') {
      directReplacements.set(/\baxon(s)?\b/gi, 'data pipeline$1');
      directReplacements.set(/\bneuron(s)?\b/gi, 'service instance$1');
      directReplacements.set(/\bbrain region(s)?\b/gi, 'service cluster$1');
      directReplacements.set(/\bneural circuit(s)?\b/gi, 'distributed system$1');
      directReplacements.set(/\bcortex\b/gi, 'orchestration layer');
      directReplacements.set(/\bsynapse(s)?\b/gi, 'API call$1');
      directReplacements.set(/\bwhole-brain\b/gi, 'system-wide');
      directReplacements.set(/\bLSFM\b/gi, 'observability platform');
      directReplacements.set(/\bAllen atlas\b/gi, 'reference architecture');
      directReplacements.set(/\bsegmentation\b/gi, 'partitioning');
      directReplacements.set(/\bregistration\b/gi, 'service discovery');
      directReplacements.set(/\bprojection(s)?\b/gi, 'endpoint$1');
      directReplacements.set(/\bdensity\b/gi, 'throughput');
      directReplacements.set(/\bconnectivity\b/gi, 'connectivity');
    } else if (targetDomain === 'BIOLOGY') {
      directReplacements.set(/\baxon(s)?\b/gi, 'signaling pathway$1');
      directReplacements.set(/\bneuron(s)?\b/gi, 'cell$1');
      directReplacements.set(/\bbrain region(s)?\b/gi, 'tissue region$1');
      directReplacements.set(/\bneural circuit(s)?\b/gi, 'regulatory network$1');
      directReplacements.set(/\bcortex\b/gi, 'epithelium');
      directReplacements.set(/\bsynapse(s)?\b/gi, 'receptor binding$1');
      directReplacements.set(/\bwhole-brain\b/gi, 'organism-wide');
      directReplacements.set(/\bLSFM\b/gi, 'fluorescence microscopy');
      directReplacements.set(/\bAllen atlas\b/gi, 'reference genome');
      directReplacements.set(/\bsegmentation\b/gi, 'differentiation');
      directReplacements.set(/\bregistration\b/gi, 'homology mapping');
      directReplacements.set(/\bprojection(s)?\b/gi, 'expression pattern$1');
      directReplacements.set(/\bdensity\b/gi, 'expression level');
      directReplacements.set(/\bconnectivity\b/gi, 'interaction network');
    }

    for (const [pattern, replacement] of directReplacements) {
      transformed = transformed.replace(pattern, replacement);
    }

    return transformed;
  }

  getExpressionModulator(sourceDomain: Domain): number {
    if (sourceDomain === this.activeDomain) {
      return 1.0;
    }
    
    const modulator = this.miRNAModulators.find(
      m => m.target === sourceDomain && m.activeDomain === this.activeDomain
    );
    
    return modulator?.expressionLevel || 0.1;
  }

  getActiveDomain(): Domain {
    return this.activeDomain;
  }

  getHoxGeneStatus(): { domain: Domain; expressionLevel: number; channelState: string }[] {
    const status: { domain: Domain; expressionLevel: number; channelState: string }[] = [];
    
    for (const [id, hoxGene] of this.hoxGenes) {
      const channel = this.ligandChannels.get(`CHANNEL-${hoxGene.domain}`);
      status.push({
        domain: hoxGene.domain,
        expressionLevel: hoxGene.expressionLevel,
        channelState: channel?.state || 'UNKNOWN'
      });
    }
    
    return status;
  }
}

export const hoxGeneLayer = new HoxGeneLayer();
