/**
 * Development Event Probe
 * =======================
 * 
 * A simple subscriber that logs EPISTEMIC and MOTOR events to the console.
 * This lets you watch the organism "breathe" through its nervous system.
 * 
 * TEMPORARY FILE - For development/debugging only.
 * Remove or disable in production.
 * 
 * Usage:
 *   import { startDevProbe, stopDevProbe } from './eventbus/DevProbe';
 *   startDevProbe(); // Enable logging
 *   stopDevProbe();  // Disable logging
 * 
 * @module server/eventbus/DevProbe
 */

import { getEventBus, Subscription, OracleEvent, EventCategory } from './index';

// =============================================================================
// CONFIGURATION
// =============================================================================

interface DevProbeConfig {
  /** Log epistemic events */
  logEpistemic: boolean;
  
  /** Log motor events */
  logMotor: boolean;
  
  /** Log constitutional events */
  logConstitutional: boolean;
  
  /** Log governance events */
  logGovernance: boolean;
  
  /** Log oracle events */
  logOracle: boolean;
  
  /** Log system events */
  logSystem: boolean;
  
  /** Show full payload (vs summary) */
  verbose: boolean;
  
  /** Use colors in console */
  useColors: boolean;
}

const DEFAULT_CONFIG: DevProbeConfig = {
  logEpistemic: true,
  logMotor: true,
  logConstitutional: true,
  logGovernance: true,
  logOracle: true,
  logSystem: false, // Too noisy by default
  verbose: false,
  useColors: true,
};

// =============================================================================
// COLOR CODES
// =============================================================================

const COLORS: Record<string, string> = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  
  // Category colors
  EPISTEMIC: '\x1b[36m',      // Cyan
  MOTOR: '\x1b[33m',          // Yellow
  CONSTITUTIONAL: '\x1b[35m', // Magenta
  GOVERNANCE: '\x1b[31m',     // Red
  ORACLE: '\x1b[32m',         // Green
  SYSTEM: '\x1b[90m',         // Gray
  
  // Severity colors
  FATAL: '\x1b[41m\x1b[37m',  // Red background, white text
  ERROR: '\x1b[31m',          // Red
  WARNING: '\x1b[33m',        // Yellow
  INFO: '\x1b[37m',           // White
  DEBUG: '\x1b[90m',          // Gray
};

// =============================================================================
// PROBE STATE
// =============================================================================

let subscriptions: Subscription[] = [];
let isRunning = false;
let config: DevProbeConfig = { ...DEFAULT_CONFIG };

// =============================================================================
// LOGGING FUNCTIONS
// =============================================================================

function formatTimestamp(): string {
  const now = new Date();
  return now.toISOString().slice(11, 23); // HH:MM:SS.mmm
}

function formatEvent(event: OracleEvent): string {
  const color = config.useColors ? (COLORS[event.category] || '') : '';
  const reset = config.useColors ? COLORS.reset : '';
  const dim = config.useColors ? COLORS.dim : '';
  
  const timestamp = formatTimestamp();
  const eventId = event.eventId.slice(0, 8);
  const source = event.source.nodeId.slice(0, 12).padEnd(12);
  
  let line = `${dim}[${timestamp}]${reset} ${color}[${event.category.padEnd(13)}]${reset} `;
  line += `${event.type.padEnd(30)} `;
  line += `${dim}(${source} #${eventId})${reset}`;
  
  return line;
}

function formatPayloadSummary(event: OracleEvent): string {
  const payload = event.payload as Record<string, unknown>;
  
  // Extract key fields based on event type
  const summaryFields: string[] = [];
  
  if (payload.pattern) summaryFields.push(`pattern=${payload.pattern}`);
  if (payload.regime) summaryFields.push(`regime=${payload.regime}`);
  if (payload.traceHash) summaryFields.push(`hash=${String(payload.traceHash).slice(0, 8)}...`);
  if (payload.proposalId) summaryFields.push(`proposal=${payload.proposalId}`);
  if (payload.parameter) summaryFields.push(`param=${payload.parameter}`);
  if (payload.delta !== undefined) summaryFields.push(`delta=${payload.delta}`);
  if (payload.confidence !== undefined) summaryFields.push(`conf=${payload.confidence}`);
  if (payload.tracesProcessed !== undefined) summaryFields.push(`traces=${payload.tracesProcessed}`);
  if (payload.cognitionsDerived !== undefined) summaryFields.push(`cognitions=${payload.cognitionsDerived}`);
  if (payload.consolidationType) summaryFields.push(`type=${payload.consolidationType}`);
  
  if (summaryFields.length === 0) {
    return '';
  }
  
  const dim = config.useColors ? COLORS.dim : '';
  const reset = config.useColors ? COLORS.reset : '';
  
  return `${dim}  → ${summaryFields.join(', ')}${reset}`;
}

function logEvent(event: OracleEvent): void {
  console.log(formatEvent(event));
  
  if (config.verbose) {
    console.log(formatPayloadSummary(event));
    console.log(JSON.stringify(event.payload, null, 2));
  } else {
    const summary = formatPayloadSummary(event);
    if (summary) {
      console.log(summary);
    }
  }
}

// =============================================================================
// PROBE CONTROL
// =============================================================================

/**
 * Start the development probe.
 * Subscribes to events and logs them to console.
 */
export function startDevProbe(customConfig?: Partial<DevProbeConfig>): void {
  if (isRunning) {
    console.log('[DevProbe] Already running');
    return;
  }
  
  config = { ...DEFAULT_CONFIG, ...customConfig };
  const bus = getEventBus();
  
  console.log('[DevProbe] Starting event probe...');
  console.log('[DevProbe] Subscribed categories:', 
    Object.entries(config)
      .filter(([k, v]) => k.startsWith('log') && v)
      .map(([k]) => k.replace('log', ''))
      .join(', ')
  );
  
  // Subscribe to each category based on config
  const categoryMap: Record<string, EventCategory> = {
    logEpistemic: 'EPISTEMIC',
    logMotor: 'MOTOR',
    logConstitutional: 'CONSTITUTIONAL',
    logGovernance: 'GOVERNANCE',
    logOracle: 'ORACLE',
    logSystem: 'SYSTEM',
  };
  
  for (const [configKey, category] of Object.entries(categoryMap)) {
    if (config[configKey as keyof DevProbeConfig]) {
      const sub = bus.onCategory(category, logEvent, `DevProbe-${category}`);
      subscriptions.push(sub);
    }
  }
  
  isRunning = true;
  console.log('[DevProbe] Probe active. Events will appear below.\n');
}

/**
 * Stop the development probe.
 * Unsubscribes from all events.
 */
export function stopDevProbe(): void {
  if (!isRunning) {
    console.log('[DevProbe] Not running');
    return;
  }
  
  console.log('[DevProbe] Stopping event probe...');
  
  for (const sub of subscriptions) {
    sub.unsubscribe();
  }
  subscriptions = [];
  isRunning = false;
  
  console.log('[DevProbe] Probe stopped.\n');
}

/**
 * Check if probe is running.
 */
export function isProbeRunning(): boolean {
  return isRunning;
}

/**
 * Update probe configuration while running.
 */
export function updateProbeConfig(newConfig: Partial<DevProbeConfig>): void {
  config = { ...config, ...newConfig };
  console.log('[DevProbe] Config updated');
}

// =============================================================================
// EXPORTS
// =============================================================================

export type { DevProbeConfig };

export default startDevProbe;
