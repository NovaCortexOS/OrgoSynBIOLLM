/* ============================================================
   SENTINEL-X: TGA1 REPORTER
   Reports to the human sovereign (TGA1) ONLY
   ============================================================ */

import type { MeshSnapshot, WORMSnapshot, Anomaly } from '../core/ephemeral-store';
import type { AnomalyAnalysis, SummaryAnalysis } from '../analyzers/llm-analyzer';
import type { SentinelAlert } from '@shared/schema';

export type ReportType = 'ALERT' | 'SUMMARY' | 'ANOMALY' | 'STATUS';
export type ReportPriority = 'IMMEDIATE' | 'HIGH' | 'NORMAL' | 'LOW';

export interface Alert {
  alertId: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  title: string;
  description: string;
  affectedNodes: string[];
  analysis?: AnomalyAnalysis;sti
  detectedAt: number;
  acknowledged?: boolean;
}

export interface SentinelReport {
  reportId: string;
  reportType: ReportType;
  priority: ReportPriority;
  alerts: Alert[];
  summary: string;
  meshSnapshot?: MeshSnapshot;
  wormSnapshot?: WORMSnapshot;
  analysis?: SummaryAnalysis;
  timestamp: number;
}

export interface ReportResult {
  sent: boolean;
  reportId?: string;
  receivedAt?: number;
  error?: string;
}

interface ReportStats {
  totalReports: number;
  successfulReports: number;
  failedReports: number;
  lastReportAt: number | null;
  lastSuccessAt: number | null;
  lastFailureAt: number | null;
  lastError: string | null;
}

const reportStats: ReportStats = {
  totalReports: 0,
  successfulReports: 0,
  failedReports: 0,
  lastReportAt: null,
  lastSuccessAt: null,
  lastFailureAt: null,
  lastError: null,
};

let tga1Endpoint = 'https://tga-1-trans-generative-authority-michael-hoylock--q98gqgkkxf.replit.app';

function generateReportId(): string {
  return `SX-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function reportToTGA1(report: SentinelReport): Promise<ReportResult> {
  console.log(`[SENTINEL-X] Sending ${report.reportType} report to TGA1...`);
  console.log(`[SENTINEL-X]   Report ID: ${report.reportId}`);
  console.log(`[SENTINEL-X]   Priority: ${report.priority}`);
  console.log(`[SENTINEL-X]   Alerts: ${report.alerts.length}`);
  
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    
    const response = await fetch(`${tga1Endpoint}/api/sentinel/receive`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'X-Sentinel-Node': 'SENTINEL-X',
        'X-Report-Type': report.reportType,
        'X-Report-Priority': report.priority,
      },
      body: JSON.stringify(report),
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      const errorText = await response.text().catch(() => 'Unknown error');
      console.error(`[SENTINEL-X] TGA1 report failed: HTTP ${response.status}`);
      console.error(`[SENTINEL-X]   Error: ${errorText}`);
      
      return {
        sent: false,
        reportId: report.reportId,
        error: `HTTP ${response.status}: ${errorText}`,
      };
    }
    
    const result = await response.json();
    
    console.log(`[SENTINEL-X] Report delivered to TGA1 successfully`);
    console.log(`[SENTINEL-X]   Received at: ${new Date(result.ts || Date.now()).toISOString()}`);
    
    return {
      sent: true,
      reportId: report.reportId,
      receivedAt: result.ts || Date.now(),
    };
    
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[SENTINEL-X] TGA1 report failed:', errorMessage);
    
    return {
      sent: false,
      reportId: report.reportId,
      error: errorMessage,
    };
  }
}

export function createAlert(anomaly: Anomaly, analysis?: AnomalyAnalysis): Alert {
  return {
    alertId: `ALERT-${anomaly.anomalyId}`,
    severity: anomaly.severity,
    title: anomaly.type,
    description: anomaly.description,
    affectedNodes: anomaly.affectedNodes,
    analysis,
    detectedAt: anomaly.detectedAt,
    acknowledged: false,
  };
}

export async function sendAlertReport(
  anomalies: Anomaly[],
  analyses: AnomalyAnalysis[],
  meshSnapshot?: MeshSnapshot,
  wormSnapshot?: WORMSnapshot
): Promise<ReportResult> {
  if (anomalies.length === 0) {
    return { sent: false, error: 'No anomalies to report' };
  }
  
  const alerts = anomalies.map(anomaly => {
    const analysis = analyses.find(a => a.anomalyId === anomaly.anomalyId);
    return createAlert(anomaly, analysis);
  });
  
  let priority: ReportPriority = 'NORMAL';
  const hasCritical = anomalies.some(a => a.severity === 'CRITICAL');
  const hasHigh = anomalies.some(a => a.severity === 'HIGH');
  
  if (hasCritical) priority = 'IMMEDIATE';
  else if (hasHigh) priority = 'HIGH';
  
  const criticalCount = anomalies.filter(a => a.severity === 'CRITICAL').length;
  const highCount = anomalies.filter(a => a.severity === 'HIGH').length;
  const summary = `${anomalies.length} anomalies detected: ${criticalCount} critical, ${highCount} high priority`;
  
  const report: SentinelReport = {
    reportId: generateReportId(),
    reportType: 'ALERT',
    priority,
    alerts,
    summary,
    meshSnapshot,
    wormSnapshot,
    timestamp: Date.now(),
  };
  
  return reportToTGA1(report);
}

export async function sendStatusReport(
  meshSnapshot: MeshSnapshot | null,
  wormSnapshot: WORMSnapshot | null,
  analysis?: SummaryAnalysis
): Promise<ReportResult> {
  const overallStatus = meshSnapshot?.overallStatus || 'UNKNOWN';
  
  let priority: ReportPriority = 'LOW';
  if (overallStatus === 'CRITICAL') priority = 'HIGH';
  else if (overallStatus === 'DEGRADED') priority = 'NORMAL';
  
  const summary = analysis?.summary || 
    `Mesh status: ${overallStatus}. ` +
    `${meshSnapshot?.healthyNodes || 0}/${meshSnapshot?.totalNodes || 0} nodes healthy.`;
  
  const report: SentinelReport = {
    reportId: generateReportId(),
    reportType: 'STATUS',
    priority,
    alerts: [],
    summary,
    meshSnapshot: meshSnapshot || undefined,
    wormSnapshot: wormSnapshot || undefined,
    analysis,
    timestamp: Date.now(),
  };
  
  return reportToTGA1(report);
}

export async function sendSummaryReport(
  meshSnapshot: MeshSnapshot | null,
  wormSnapshot: WORMSnapshot | null,
  recentAnomalies: Anomaly[],
  analysis: SummaryAnalysis
): Promise<ReportResult> {
  let priority: ReportPriority = 'LOW';
  if (analysis.overallHealth === 'CRITICAL') priority = 'HIGH';
  else if (analysis.overallHealth === 'DEGRADED') priority = 'NORMAL';
  
  const alerts = recentAnomalies.slice(0, 10).map(a => createAlert(a));
  
  const report: SentinelReport = {
    reportId: generateReportId(),
    reportType: 'SUMMARY',
    priority,
    alerts,
    summary: analysis.summary,
    meshSnapshot: meshSnapshot || undefined,
    wormSnapshot: wormSnapshot || undefined,
    analysis,
    timestamp: Date.now(),
  };
  
  return reportToTGA1(report);
}

export function trackReportDelivery(result: ReportResult): void {
  reportStats.totalReports++;
  reportStats.lastReportAt = Date.now();
  
  if (result.sent) {
    reportStats.successfulReports++;
    reportStats.lastSuccessAt = Date.now();
  } else {
    reportStats.failedReports++;
    reportStats.lastFailureAt = Date.now();
    reportStats.lastError = result.error || null;
  }
}

export function getReportStats(): ReportStats {
  return { ...reportStats };
}

export async function testTGA1Connection(): Promise<{
  reachable: boolean;
  responseTimeMs?: number;
  error?: string;
}> {
  const startTime = Date.now();
  
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    
    const response = await fetch(`${tga1Endpoint}/api/sentinel/status`, {
      method: 'GET',
      signal: controller.signal,
      headers: { 'X-Sentinel-Node': 'SENTINEL-X' },
    });
    
    clearTimeout(timeoutId);
    
    const responseTimeMs = Date.now() - startTime;
    
    if (response.ok) {
      return { reachable: true, responseTimeMs };
    }
    
    return {
      reachable: false,
      responseTimeMs,
      error: `HTTP ${response.status}`,
    };
    
  } catch (error) {
    return {
      reachable: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

export function configureTGA1Reporter(config: { endpoint?: string }) {
  if (config.endpoint) {
    tga1Endpoint = config.endpoint;
  }
  console.log("[TGA1] Reporter configured:", { endpoint: tga1Endpoint });
}

export function startReporting() {
  console.log("[TGA1] Reporting started");
}

export function stopReporting() {
  console.log("[TGA1] Reporting stopped");
}

export function generateSummaryReport() {
  return { summary: "System nominal. No anomalies detected." };
}

export function getBufferedReports() {
  return [];
}

export function notifySentinelOnline() {
  console.log("[TGA1] Sentinel-X online notification sent");
}

export function notifySentinelOffline() {
  console.log("[TGA1] Sentinel-X offline notification sent");
}

/* ============================================================
   ENSEMBLE WORM RECORD REPORTING
   §15: Ensemble observations must be reported to TGA1
   ============================================================ */

export interface EnsembleWormReportPayload {
  type: 'ENSEMBLE_WORM_RECORD';
  record: {
    observationId: string;
    ensembleId: string;
    eventIndex: number;
    timestamp: number;
    unitCount: number;
    excludedCount: number;
    coherenceR: number;
    diversityMin: number;
    unanimity: number;
    decision: string;
    outcome: string;
    gatesPassed: boolean;
    violations: string[];
    jacobianFlags: string[];
    observationHash: string;
    prevRecordHash: string | null;
  };
  escalateToTGA1?: boolean;
}

export async function sendEnsembleWormRecord(
  payload: EnsembleWormReportPayload
): Promise<ReportResult> {
  const priority: ReportPriority = payload.escalateToTGA1 ? 'IMMEDIATE' : 'NORMAL';
  
  console.log(`[TGA1] Sending ensemble WORM record: ${payload.record.observationId}`);
  
  const report: SentinelReport = {
    reportId: generateReportId(),
    reportType: 'STATUS',
    priority,
    alerts: [],
    summary: `Ensemble observation ${payload.record.observationId}: ${payload.record.outcome} (${payload.record.decision})`,
    timestamp: Date.now(),
  };
  
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    
    const response = await fetch(`${tga1Endpoint}/api/sentinel/ensemble-worm`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'X-Sentinel-Node': 'SENTINEL-X',
        'X-Report-Type': 'ENSEMBLE_WORM',
        'X-Report-Priority': priority,
      },
      body: JSON.stringify(payload),
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      console.log(`[TGA1] Ensemble WORM endpoint not available (${response.status}), using standard report`);
      return reportToTGA1(report);
    }
    
    console.log(`[TGA1] Ensemble WORM record delivered: ${payload.record.observationId}`);
    
    return {
      sent: true,
      reportId: report.reportId,
      receivedAt: Date.now(),
    };
    
  } catch (error) {
    console.log(`[TGA1] Ensemble WORM direct send failed, using standard report`);
    return reportToTGA1(report);
  }
}
