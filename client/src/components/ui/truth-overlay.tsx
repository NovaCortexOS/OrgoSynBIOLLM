/**
 * L5 Truth Overlay - Operator-Grade System State Display
 * 
 * Always-available overlay showing live truth metadata.
 * V4 Audit Requirement (C0): UI Truth Overlay for every physiological stream.
 * V5 Audit Requirement (C0.1): instanceId/deployId for topology identity.
 * 
 * Displays:
 * - instanceId, deployId (V5 C0.1 - topology identity)
 * - tickId, stateHash, receiptChainHead, chainIndex, deltaMs
 * - Subsystem active indicators
 * - Truth quality status
 */

import React, { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import type { SystemTruthFrame, SubsystemStatus } from '@/pap/pap-types';

interface TruthOverlayProps {
  truthFrame?: SystemTruthFrame;
  className?: string;
  collapsed?: boolean;
  onToggle?: () => void;
}

const StatusIndicator: React.FC<{
  active: boolean;
  label: string;
  lastTimestamp?: number;
}> = ({ active, label, lastTimestamp }) => {
  const timeSince = lastTimestamp && lastTimestamp > 0
    ? Math.round((Date.now() - lastTimestamp) / 1000)
    : null;

  return (
    <div className="flex items-center gap-1.5 text-xs">
      <div
        className={cn(
          "w-2 h-2 rounded-full",
          active ? "bg-green-500 animate-pulse" : "bg-gray-500"
        )}
      />
      <span className={active ? "text-green-400" : "text-gray-500"}>
        {label}
      </span>
      {timeSince !== null && active && (
        <span className="text-gray-600 text-[10px]">
          ({timeSince}s ago)
        </span>
      )}
    </div>
  );
};

const TruthQualityBadge: React.FC<{
  quality: 'FULL' | 'DEGRADED' | 'OFFLINE';
}> = ({ quality }) => {
  const colors = {
    FULL: 'bg-green-500/20 text-green-400 border-green-500/30',
    DEGRADED: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
    OFFLINE: 'bg-red-500/20 text-red-400 border-red-500/30',
  };

  return (
    <span className={cn(
      "px-2 py-0.5 text-[10px] font-mono rounded border",
      colors[quality]
    )}>
      {quality}
    </span>
  );
};

export const TruthOverlay: React.FC<TruthOverlayProps> = ({
  truthFrame,
  className,
  collapsed = false,
  onToggle,
}) => {
  const [frameRate, setFrameRate] = useState<number>(0);
  const [lastTick, setLastTick] = useState<number>(0);
  const [frameCount, setFrameCount] = useState<number>(0);

  // Calculate frame rate
  useEffect(() => {
    if (!truthFrame) return;

    setFrameCount(prev => prev + 1);
    setLastTick(truthFrame.tickId);

    const interval = setInterval(() => {
      setFrameRate(prev => {
        const currentCount = frameCount;
        setFrameCount(0);
        return currentCount;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [truthFrame?.tickId]);

  if (!truthFrame) {
    return (
      <div className={cn(
        "fixed top-2 right-2 z-50 bg-gray-900/90 border border-red-500/50 rounded-lg p-2",
        className
      )}>
        <div className="flex items-center gap-2 text-xs text-red-400">
          <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          <span>No Truth Frame</span>
        </div>
      </div>
    );
  }

  const { subsystems } = truthFrame;

  if (collapsed) {
    return (
      <button
        onClick={onToggle}
        className={cn(
          "fixed top-2 right-2 z-50 bg-gray-900/90 border rounded-lg p-2",
          "hover:bg-gray-800/90 transition-colors",
          truthFrame.truthQuality === 'FULL' 
            ? "border-green-500/30" 
            : truthFrame.truthQuality === 'DEGRADED'
            ? "border-yellow-500/30"
            : "border-red-500/30",
          className
        )}
      >
        <div className="flex items-center gap-2 text-xs">
          <TruthQualityBadge quality={truthFrame.truthQuality} />
          <span className="text-gray-400 font-mono">T{truthFrame.tickId}</span>
          {/* V5 C0.1: Show deployId in collapsed view for identity at a glance */}
          <span className="text-green-400 font-mono text-[10px]" title={`Instance: ${truthFrame.instanceId}`}>
            {truthFrame.deployId?.slice(0, 8) || '?'}
          </span>
        </div>
      </button>
    );
  }

  return (
    <div className={cn(
      "fixed top-2 right-2 z-50 bg-gray-900/95 border border-gray-700 rounded-lg shadow-xl",
      "min-w-[280px] font-mono text-xs",
      className
    )}>
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-700">
        <div className="flex items-center gap-2">
          <span className="text-gray-400 text-[10px] uppercase tracking-wider">
            L5 Truth Frame
          </span>
          <TruthQualityBadge quality={truthFrame.truthQuality} />
        </div>
        {onToggle && (
          <button
            onClick={onToggle}
            className="text-gray-500 hover:text-gray-300 transition-colors"
          >
            ×
          </button>
        )}
      </div>

      {/* V5 C0.1: Topology Identity - PROMINENTLY DISPLAYED */}
      <div className="px-3 py-2 border-b border-cyan-500/30 bg-cyan-900/10 space-y-1">
        <div className="text-cyan-400 text-[10px] uppercase tracking-wider mb-1">
          Organism Identity
        </div>
        <div className="flex justify-between items-center">
          <span className="text-gray-500">instanceId</span>
          <span className="text-cyan-300 font-semibold text-[11px]" title={truthFrame.instanceId}>
            {truthFrame.instanceId?.slice(0, 16) || 'unknown'}...
          </span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-gray-500">deployId</span>
          <span className="text-green-400 font-semibold" title={truthFrame.deployId}>
            {truthFrame.deployId || 'unknown'}
          </span>
        </div>
      </div>

      {/* Core Metrics */}
      <div className="px-3 py-2 border-b border-gray-700/50 space-y-1">
        <div className="flex justify-between">
          <span className="text-gray-500">tickId</span>
          <span className="text-cyan-400">{truthFrame.tickId}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">stateHash</span>
          <span className="text-purple-400">{truthFrame.stateHash.slice(0, 12)}...</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">chainHead</span>
          <span className="text-purple-400">{truthFrame.receiptChainHead.slice(0, 12)}...</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">chainIndex</span>
          <span className="text-yellow-400">{truthFrame.chainIndex}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">deltaMs</span>
          <span className={cn(
            truthFrame.deltaMs > 200 ? "text-red-400" :
            truthFrame.deltaMs > 100 ? "text-yellow-400" :
            "text-green-400"
          )}>
            {truthFrame.deltaMs.toFixed(0)}ms
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">fps</span>
          <span className="text-gray-400">{frameRate}</span>
        </div>
      </div>

      {/* Subsystem Status */}
      <div className="px-3 py-2 space-y-1.5">
        <div className="text-gray-500 text-[10px] uppercase tracking-wider mb-1">
          Subsystems
        </div>
        <StatusIndicator
          active={subsystems.wormGenesis}
          label="WORM Genesis"
        />
        <StatusIndicator
          active={subsystems.gatesActive}
          label="Gates"
          lastTimestamp={subsystems.lastGateEvaluation}
        />
        <StatusIndicator
          active={subsystems.ensembleActive}
          label="Ensemble"
          lastTimestamp={subsystems.lastEnsembleComputation}
        />
        <StatusIndicator
          active={subsystems.socraticV3Active}
          label="Socratic V3"
          lastTimestamp={subsystems.lastSocraticDialogue}
        />
        <StatusIndicator
          active={subsystems.coherencePropagation}
          label="Coherence Prop"
        />
        
        {/* Deprecated indicator */}
        {subsystems.socraticV2Active && (
          <div className="flex items-center gap-1.5 text-xs">
            <div className="w-2 h-2 rounded-full bg-orange-500" />
            <span className="text-orange-400">Socratic V2 (deprecated)</span>
          </div>
        )}

        {/* Critical failures */}
        {subsystems.criticalGateFailures > 0 && (
          <div className="flex items-center gap-1.5 text-xs mt-2 pt-2 border-t border-red-500/30">
            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            <span className="text-red-400">
              {subsystems.criticalGateFailures} gate failure{subsystems.criticalGateFailures > 1 ? 's' : ''}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export default TruthOverlay;
