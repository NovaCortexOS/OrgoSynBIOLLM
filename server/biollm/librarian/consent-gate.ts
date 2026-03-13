/**
 * EPISTEMIC CONSENT GATE
 * 
 * Implements Constitutional I-12: The organism cannot access external knowledge
 * without acknowledgment that it doesn't know something.
 * 
 * This creates "epistemic humility" - the system says:
 *   "I don't have this in my basins. Would you like me to search externally?"
 * 
 * Modes:
 *   AUTO      - Search automatically on NO_MATCH (faster, less friction)
 *   CONSENT   - Ask user permission before searching (more transparent)
 *   DISABLED  - Never search externally (pure basin-only mode)
 */

// ============================================================================
// CONFIGURATION
// ============================================================================

export type ConsentMode = 'AUTO' | 'CONSENT' | 'DISABLED';

interface ConsentConfig {
  mode: ConsentMode;
  autoSearchThreshold: number;  // Confidence below this triggers search
  cooldownMs: number;           // Prevent spam searches
}

let config: ConsentConfig = {
  mode: 'AUTO',                 // Default: auto-search for smooth UX
  autoSearchThreshold: 0.3,     // Search when confidence < 30%
  cooldownMs: 1000,             // 1 second between searches
};

let lastSearchTime = 0;

// ============================================================================
// PUBLIC API
// ============================================================================

/**
 * Get current consent configuration
 */
export function getConsentConfig(): ConsentConfig {
  return { ...config };
}

/**
 * Set consent mode
 */
export function setConsentMode(mode: ConsentMode): void {
  config.mode = mode;
  console.log(`[ConsentGate] Mode set to: ${mode}`);
}

/**
 * Set auto-search threshold
 */
export function setAutoSearchThreshold(threshold: number): void {
  config.autoSearchThreshold = Math.max(0, Math.min(1, threshold));
  console.log(`[ConsentGate] Auto-search threshold set to: ${config.autoSearchThreshold}`);
}

/**
 * Check if external search is allowed given current state
 */
export function shouldSearchExternal(
  routingStatus: string,
  confidence: number,
  userConsented: boolean = false
): { allowed: boolean; reason: string; needsConsent: boolean } {
  
  // DISABLED mode: never search
  if (config.mode === 'DISABLED') {
    return { 
      allowed: false, 
      reason: 'External search is disabled',
      needsConsent: false,
    };
  }

  // Not a NO_MATCH: don't search
  if (routingStatus !== 'NO_MATCH') {
    return { 
      allowed: false, 
      reason: 'Internal basin found',
      needsConsent: false,
    };
  }

  // Confidence above threshold: don't search
  if (confidence >= config.autoSearchThreshold) {
    return { 
      allowed: false, 
      reason: `Confidence (${(confidence * 100).toFixed(0)}%) above threshold`,
      needsConsent: false,
    };
  }

  // Cooldown check
  const now = Date.now();
  if (now - lastSearchTime < config.cooldownMs) {
    return { 
      allowed: false, 
      reason: 'Search cooldown active',
      needsConsent: false,
    };
  }

  // CONSENT mode: require explicit consent
  if (config.mode === 'CONSENT' && !userConsented) {
    return { 
      allowed: false, 
      reason: 'Awaiting user consent for external search',
      needsConsent: true,
    };
  }

  // AUTO mode or user consented: allow search
  lastSearchTime = now;
  return { 
    allowed: true, 
    reason: 'External search permitted',
    needsConsent: false,
  };
}

/**
 * Generate the "epistemic humility" message when consent is needed
 */
export function generateConsentPrompt(query: string): string {
  return `I don't have information about "${query}" in my knowledge basins.\n\n` +
         `🔍 Would you like me to search externally?\n\n` +
         `Options:\n` +
         `• Type "search" to query the Epistemic Gateway (Wikipedia, Brave)\n` +
         `• Type "teach" if you'd like to tell me about it\n` +
         `• Ask something else and I'll check my basins again`;
}

/**
 * Check if a user response indicates consent to search
 */
export function parseConsentResponse(userMessage: string): boolean {
  const lower = userMessage.toLowerCase().trim();
  const consentPhrases = [
    'search',
    'yes',
    'please search',
    'look it up',
    'find it',
    'search for it',
    'google it',
    'search online',
    'yes search',
    'yes please',
    'go ahead',
    'look up',
  ];
  return consentPhrases.some(phrase => lower.includes(phrase));
}

// ============================================================================
// EXPORTS
// ============================================================================

export const consentGate = {
  getConfig: getConsentConfig,
  setMode: setConsentMode,
  setThreshold: setAutoSearchThreshold,
  shouldSearch: shouldSearchExternal,
  generatePrompt: generateConsentPrompt,
  parseConsent: parseConsentResponse,
};

export default consentGate;
