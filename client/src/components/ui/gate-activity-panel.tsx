/**
 * Gate Activity Panel - L5 V4 C3 UI Component
 * 
 * Displays M0 Gate evaluation status with real-time updates.
 * Shows pass/fail counts, severity levels, and failed gate details.
 * 
 * V4 Audit Requirement (C3): Gate Activity UI Panel
 */

import React, { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';

export interface GateResult {
  gate: string;
  status: 'PASS' | 'FAIL' | 'UNKNOWN' | 'PENDING';
  severity?: 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL' | 'AGONY';
  ring?: string;
  message?: string;
  timestamp: number;
}

export interface GateEvaluationResult {
  gates: GateResult[];
  allPassed: boolean;
  passCount: number;
  failCount: number;
  unknownCount: number;
  maxSeverity?: string;
  timestamp: number;
  tick: number;
}

interface GateActivityPanelProps {
  evaluation?: GateEvaluationResult;
  className?: string;
  collapsed?: boolean;
  onToggle?: () => void;
}

const SEVERITY_COLORS: Record<string, string> = {
  INFO: 'text-blue-400',
  WARNING: 'text-yellow-400',
  ERROR: 'text-orange-400',
  CRITICAL: 'text-red-500',
  AGONY: 'text-red-700 animate-pulse',
};

const STATUS_ICONS: Record<string, string> = {
  PASS: '✓',
  FAIL: '✗',
  UNKNOWN: '?',
  PENDING: '⋯',
};

const STATUS_COLORS: Record<string, string> = {
  PASS: 'text-green-400',
  FAIL: 'text-red-400',
  UNKNOWN: 'text-gray-400',
  PENDING: 'text-blue-400',
};

export const GateActivityPanel: React.FC<GateActivityPanelProps> = ({
  evaluation,
  className,
  collapsed = false,
  onToggle,
}) => {
  const [isExpanded, setIsExpanded] = useState(!collapsed);

  // Determine overall status color
  const getOverallColor = () => {
    if (!evaluation) return 'bg-gray-800 border-gray-600';
    if (evaluation.maxSeverity === 'CRITICAL' || evaluation.maxSeverity === 'AGONY') {
      return 'bg-red-950 border-red-500';
    }
    if (evaluation.failCount > 0) {
      return 'bg-yellow-950 border-yellow-500';
    }
    return 'bg-green-950 border-green-600';
  };

  // Toggle expansion
  const handleToggle = () => {
    setIsExpanded(!isExpanded);
    onToggle?.();
  };

  if (!evaluation) {
    return (
      <div className={cn(
        'p-3 rounded-lg border bg-gray-800 border-gray-600 opacity-50',
        className
      )}>
        <div className="flex items-center justify-between">
          <span className="text-xs font-mono text-gray-400">
            M0 GATES: Awaiting evaluation...
          </span>
        </div>
      </div>
    );
  }

  const failedGates = evaluation.gates.filter(g => g.status === 'FAIL');
  const criticalGates = failedGates.filter(
    g => g.severity === 'CRITICAL' || g.severity === 'AGONY'
  );

  return (
    <div className={cn(
      'rounded-lg border transition-all duration-200',
      getOverallColor(),
      className
    )}>
      {/* Header */}
      <button
        onClick={handleToggle}
        className="w-full p-3 flex items-center justify-between hover:opacity-80"
      >
        <div className="flex items-center gap-3">
          <span className="text-xs font-mono font-bold text-white">M0 GATES</span>
          
          {/* Pass/Fail Counter */}
          <div className="flex items-center gap-1 text-xs font-mono">
            <span className="text-green-400">{evaluation.passCount}✓</span>
            <span className="text-gray-500">/</span>
            <span className={evaluation.failCount > 0 ? 'text-red-400' : 'text-gray-400'}>
              {evaluation.failCount}✗
            </span>
            {evaluation.unknownCount > 0 && (
              <>
                <span className="text-gray-500">/</span>
                <span className="text-gray-400">{evaluation.unknownCount}?</span>
              </>
            )}
          </div>
          
          {/* Max Severity Badge */}
          {evaluation.maxSeverity && (
            <span className={cn(
              'px-2 py-0.5 rounded text-xs font-mono font-bold uppercase',
              SEVERITY_COLORS[evaluation.maxSeverity] || 'text-gray-400',
              evaluation.maxSeverity === 'CRITICAL' || evaluation.maxSeverity === 'AGONY'
                ? 'bg-red-900/50'
                : evaluation.maxSeverity === 'ERROR'
                ? 'bg-orange-900/50'
                : 'bg-yellow-900/50'
            )}>
              {evaluation.maxSeverity}
            </span>
          )}
        </div>
        
        {/* Expand/Collapse Indicator */}
        <span className="text-gray-400 text-xs">
          {isExpanded ? '▼' : '▶'}
        </span>
      </button>

      {/* Expanded Content */}
      {isExpanded && (
        <div className="px-3 pb-3 space-y-2">
          {/* Critical Alert */}
          {criticalGates.length > 0 && (
            <div className="p-2 bg-red-900/30 rounded border border-red-600/50">
              <div className="text-xs font-mono text-red-400 font-bold mb-1">
                ⚠ CRITICAL VIOLATIONS ({criticalGates.length})
              </div>
              {criticalGates.map(gate => (
                <div key={gate.gate} className="text-xs font-mono text-red-300 pl-2">
                  • {gate.gate}: {gate.message || 'No details'}
                </div>
              ))}
            </div>
          )}

          {/* Gate Grid */}
          <div className="grid grid-cols-2 gap-1">
            {evaluation.gates.map(gate => (
              <div
                key={gate.gate}
                className={cn(
                  'px-2 py-1 rounded text-xs font-mono flex items-center justify-between',
                  gate.status === 'PASS' ? 'bg-green-900/20' :
                  gate.status === 'FAIL' ? 'bg-red-900/20' :
                  'bg-gray-800/50'
                )}
              >
                <div className="flex items-center gap-1">
                  <span className={STATUS_COLORS[gate.status]}>
                    {STATUS_ICONS[gate.status]}
                  </span>
                  <span className="text-gray-300">{gate.gate}</span>
                </div>
                {gate.severity && gate.status === 'FAIL' && (
                  <span className={cn('text-[10px]', SEVERITY_COLORS[gate.severity])}>
                    {gate.severity}
                  </span>
                )}
              </div>
            ))}
          </div>

          {/* Timestamp */}
          <div className="text-[10px] font-mono text-gray-500 text-right">
            tick: {evaluation.tick} | {new Date(evaluation.timestamp).toLocaleTimeString()}
          </div>
        </div>
      )}
    </div>
  );
};

export default GateActivityPanel;
