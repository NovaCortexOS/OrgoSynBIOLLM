/**
 * THOUGHT STREAM COMPONENT
 * Visualizes the organism's internal monologue in the Cognition region
 * 
 * PURPOSE: Replace the static "COGNITION" label with a living stream of
 * floating thoughts that show what the organism is thinking about.
 * 
 * VISUAL DESIGN:
 * - Thoughts spawn at bottom, float upward, fade out
 * - Color reflects stress level (blue → amber → red)
 * - Speed reflects coherence (slow = focused, fast = scattered)
 * - Opacity reflects intensity
 * - Blur reflects confusion/entropy
 */

import React, { useEffect, useState, useRef, useCallback } from 'react';

// ============================================================================
// TYPES
// ============================================================================

export interface DMNActivityPacket {
  type: 'DMN_ACTIVITY';
  timestamp: number;
  tick: number;
  thought: string;
  activityType: string;
  focusCoordinates: { u: number; v: number; w: number };
  intensity: number;
  coherence: number;
  stress: number;
  dominantTopic: string | null;
  activeTowerCount: number;
  driftDirection: { x: number; y: number };
  fadeRate: number;
}

interface FloatingThought {
  id: string;
  text: string;
  x: number;          // 0-100% of container width
  y: number;          // 0-100% of container height
  opacity: number;    // 0-1
  velocity: { x: number; y: number };
  color: string;
  fontSize: number;
  blur: number;
  createdAt: number;
  fadeRate: number;
  activityType: string;
}

interface ThoughtStreamProps {
  dmnStream: DMNActivityPacket[];
  isProcessingQuery?: boolean;
  maxThoughts?: number;
  className?: string;
}

// ============================================================================
// COLOR UTILITIES
// ============================================================================

function getStressColor(stress: number, coherence: number): string {
  // Calm: Cyan/Blue
  // Alert: Amber/Gold
  // Stressed: Orange/Red
  // Overwhelmed: Bright Red with pulse
  
  if (stress < 0.3) {
    // Calm - cool cyan to blue
    const hue = 180 + (1 - coherence) * 30; // 180-210
    return `hsla(${hue}, 70%, ${60 + coherence * 20}%, 0.9)`;
  } else if (stress < 0.6) {
    // Alert - amber to gold
    const hue = 45 - stress * 20; // 45-33
    return `hsla(${hue}, 80%, ${55 + coherence * 15}%, 0.9)`;
  } else if (stress < 0.9) {
    // Stressed - orange
    const hue = 30 - (stress - 0.6) * 50; // 30-15
    return `hsla(${hue}, 85%, ${50 + coherence * 10}%, 0.95)`;
  } else {
    // Overwhelmed - red
    return `hsla(0, 90%, ${55 + Math.sin(Date.now() / 100) * 10}%, 1)`;
  }
}

function getActivityTypeIcon(type: string): string {
  const icons: Record<string, string> = {
    CONSOLIDATING: '◉',
    WANDERING: '◌',
    MONITORING: '◈',
    ANTICIPATING: '◊',
    REFLECTING: '◎',
    PRUNING: '◇',
    DREAMING: '○',
  };
  return icons[type] || '·';
}

// ============================================================================
// THOUGHT STREAM COMPONENT
// ============================================================================

export const ThoughtStream: React.FC<ThoughtStreamProps> = ({
  dmnStream,
  isProcessingQuery = false,
  maxThoughts = 8,
  className = '',
}) => {
  const [thoughts, setThoughts] = useState<FloatingThought[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const animationRef = useRef<number>();
  const processedIds = useRef<Set<string>>(new Set());
  
  // Process incoming DMN packets into floating thoughts
  useEffect(() => {
    if (dmnStream.length === 0) return;
    
    // Find packets we haven't processed yet (by timestamp+tick combo as ID)
    const newPackets = dmnStream.filter(packet => {
      const packetId = `${packet.timestamp}-${packet.tick}`;
      if (processedIds.current.has(packetId)) return false;
      processedIds.current.add(packetId);
      return true;
    });
    
    // Limit the processedIds set size to prevent memory leak
    if (processedIds.current.size > 200) {
      const entries = Array.from(processedIds.current);
      processedIds.current = new Set(entries.slice(-100));
    }
    
    if (newPackets.length === 0) return;
    
    const newThoughts: FloatingThought[] = newPackets.map((packet, i) => ({
      id: `${packet.timestamp}-${packet.tick}-${i}`,
      text: packet.thought, // Already includes icon from hook
      x: 10 + Math.random() * 80, // 10-90% of width
      y: 70 + Math.random() * 20, // Start in bottom half
      opacity: Math.min(1, packet.intensity + 0.4), // Ensure visible
      velocity: {
        x: (Math.random() - 0.5) * 0.5, // Gentle horizontal drift
        y: -0.8 - Math.random() * 0.4, // Float upward at visible speed
      },
      color: getStressColor(packet.stress, packet.coherence),
      fontSize: 10 + packet.intensity * 2,
      blur: 0, // No blur for readability
      createdAt: Date.now(),
      fadeRate: 0.015, // Slower fade - ~3 seconds visible
      activityType: packet.activityType,
    }));
    
    setThoughts(prev => {
      const combined = [...prev, ...newThoughts];
      // Keep only the most recent thoughts
      return combined.slice(-maxThoughts);
    });
  }, [dmnStream, maxThoughts]);
  
  // Animation loop - update positions and fade
  const animate = useCallback(() => {
    setThoughts(prev => {
      return prev
        .map(thought => {
          return {
            ...thought,
            x: thought.x + thought.velocity.x * 0.5,
            y: thought.y + thought.velocity.y * 0.5,
            opacity: Math.max(0, thought.opacity - thought.fadeRate * 0.02),
            // Slow down over time
            velocity: {
              x: thought.velocity.x * 0.98,
              y: thought.velocity.y * 0.99,
            },
          };
        })
        .filter(thought => thought.opacity > 0.05 && thought.y > -10);
    });
    
    animationRef.current = requestAnimationFrame(animate);
  }, []);
  
  // Start/stop animation
  useEffect(() => {
    animationRef.current = requestAnimationFrame(animate);
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [animate]);
  
  return (
    <div 
      ref={containerRef}
      className={`thought-stream-container ${className}`}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        pointerEvents: 'none',
      }}
    >
      {/* Background glow based on processing state */}
      <div
        className="thought-stream-glow"
        style={{
          position: 'absolute',
          inset: 0,
          background: isProcessingQuery 
            ? 'radial-gradient(ellipse at center, rgba(0, 255, 200, 0.1) 0%, transparent 70%)'
            : 'radial-gradient(ellipse at center, rgba(0, 150, 255, 0.05) 0%, transparent 70%)',
          transition: 'background 0.5s ease',
        }}
      />
      
      {/* Floating thoughts */}
      {thoughts.map(thought => (
        <div
          key={thought.id}
          className="floating-thought"
          style={{
            position: 'absolute',
            left: `${thought.x}%`,
            top: `${thought.y}%`,
            transform: 'translate(-50%, -50%)',
            opacity: Math.max(0.5, thought.opacity), // Minimum opacity for visibility
            color: thought.color,
            fontSize: `${thought.fontSize}px`,
            fontFamily: 'monospace',
            textShadow: `0 0 10px ${thought.color}, 0 0 20px rgba(0, 255, 200, 0.3)`,
            filter: thought.blur > 0 ? `blur(${thought.blur}px)` : 'none',
            whiteSpace: 'nowrap',
            userSelect: 'none',
            zIndex: 10,
          }}
        >
          {thought.text}
        </div>
      ))}
      
      {/* Debug: Show thought count if any */}
      {thoughts.length > 0 && (
        <div style={{
          position: 'absolute',
          top: 2,
          right: 4,
          fontSize: 8,
          color: 'rgba(0, 255, 200, 0.4)',
          fontFamily: 'monospace',
        }}>
          {thoughts.length} active
        </div>
      )}
      
      {/* Label overlay */}
      <div
        style={{
          position: 'absolute',
          bottom: 8,
          left: '50%',
          transform: 'translateX(-50%)',
          color: 'rgba(255, 255, 255, 0.3)',
          fontSize: '10px',
          fontFamily: 'monospace',
          letterSpacing: '2px',
        }}
      >
        COGNITION
      </div>
    </div>
  );
};

// ============================================================================
// SOMATIC HALO COMPONENT
// ============================================================================

interface SomaticHaloProps {
  stress: number;
  coherence: number;
  entropy: number;
  isProcessing?: boolean;
  children: React.ReactNode;
}

/**
 * SomaticHalo - Wraps content with ambient color/glow based on somatic state
 * 
 * The entire UI subtly shifts color based on the organism's stress level:
 * - Calm: Cool blue/cyan ambient glow
 * - Alert: Warm amber pulse
 * - Stressed: Orange shimmer
 * - Overwhelmed: Red pulse with increased frequency
 */
export const SomaticHalo: React.FC<SomaticHaloProps> = ({
  stress,
  coherence,
  entropy,
  isProcessing = false,
  children,
}) => {
  const [pulsePhase, setPulsePhase] = useState(0);
  
  // Pulse animation - faster when stressed
  useEffect(() => {
    const pulseSpeed = 0.02 + stress * 0.08; // Faster pulse when stressed
    const interval = setInterval(() => {
      setPulsePhase(prev => (prev + pulseSpeed) % (Math.PI * 2));
    }, 50);
    return () => clearInterval(interval);
  }, [stress]);
  
  const pulseIntensity = Math.sin(pulsePhase) * 0.5 + 0.5;
  const baseColor = getStressColor(stress, coherence);
  
  // Calculate blur for confusion state
  const confusionBlur = entropy > 0.7 ? (entropy - 0.7) * 10 : 0;
  
  return (
    <div
      className="somatic-halo"
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
      }}
    >
      {/* Ambient glow layer */}
      <div
        className="somatic-halo-glow"
        style={{
          position: 'absolute',
          inset: -20,
          background: `radial-gradient(ellipse at center, ${baseColor.replace('0.9', `${0.1 + pulseIntensity * 0.1}`)} 0%, transparent 60%)`,
          filter: confusionBlur > 0 ? `blur(${confusionBlur}px)` : 'none',
          pointerEvents: 'none',
          transition: 'filter 0.5s ease',
        }}
      />
      
      {/* Vignette overlay when stressed */}
      {stress > 0.6 && (
        <div
          className="somatic-halo-vignette"
          style={{
            position: 'absolute',
            inset: 0,
            boxShadow: `inset 0 0 ${50 + stress * 50}px rgba(255, ${100 - stress * 100}, 0, ${(stress - 0.6) * 0.3})`,
            pointerEvents: 'none',
          }}
        />
      )}
      
      {/* Processing indicator */}
      {isProcessing && (
        <div
          className="somatic-halo-processing"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 2,
            background: `linear-gradient(90deg, transparent, ${baseColor}, transparent)`,
            animation: 'processingSlide 1.5s ease-in-out infinite',
          }}
        />
      )}
      
      {/* Content */}
      <div style={{ position: 'relative', zIndex: 1, width: '100%', height: '100%' }}>
        {children}
      </div>
      
      {/* CSS Keyframes */}
      <style>{`
        @keyframes processingSlide {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
      `}</style>
    </div>
  );
};

// ============================================================================
// COGNITIVE HUD COMPONENT
// ============================================================================

interface CognitiveHUDProps {
  coherence: number;
  stress: number;
  entropy: number;
  cognitiveLoad: string;
  dominantTopic: string | null;
  activeTowerCount: number;
  candidateCount: number;
  autonomicAction: string | null;
  winner: string | null;
}

/**
 * CognitiveHUD - Heads-up display for real-time biological metrics
 */
export const CognitiveHUD: React.FC<CognitiveHUDProps> = ({
  coherence,
  stress,
  entropy,
  cognitiveLoad,
  dominantTopic,
  activeTowerCount,
  candidateCount,
  autonomicAction,
  winner,
}) => {
  const stressColor = getStressColor(stress, coherence);
  
  return (
    <div
      className="cognitive-hud"
      style={{
        position: 'absolute',
        top: 8,
        right: 8,
        background: 'rgba(0, 0, 0, 0.7)',
        borderRadius: 8,
        padding: '12px 16px',
        fontFamily: 'monospace',
        fontSize: 11,
        color: 'rgba(255, 255, 255, 0.8)',
        backdropFilter: 'blur(4px)',
        border: `1px solid ${stressColor.replace('0.9', '0.3')}`,
        minWidth: 180,
        zIndex: 100,
      }}
    >
      {/* Header */}
      <div style={{ 
        marginBottom: 8, 
        fontSize: 9, 
        letterSpacing: 2,
        color: 'rgba(255, 255, 255, 0.5)',
        borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
        paddingBottom: 4,
      }}>
        SOMATIC STATE
      </div>
      
      {/* Coherence Bar */}
      <div style={{ marginBottom: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
          <span>Coherence</span>
          <span>{(coherence * 100).toFixed(0)}%</span>
        </div>
        <div style={{ 
          height: 4, 
          background: 'rgba(255, 255, 255, 0.1)', 
          borderRadius: 2,
          overflow: 'hidden',
        }}>
          <div style={{ 
            width: `${coherence * 100}%`, 
            height: '100%', 
            background: `linear-gradient(90deg, #00ff88, #00ffcc)`,
            transition: 'width 0.3s ease',
          }} />
        </div>
      </div>
      
      {/* Stress Bar */}
      <div style={{ marginBottom: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
          <span>Stress</span>
          <span style={{ color: stressColor }}>{(stress * 100).toFixed(0)}%</span>
        </div>
        <div style={{ 
          height: 4, 
          background: 'rgba(255, 255, 255, 0.1)', 
          borderRadius: 2,
          overflow: 'hidden',
        }}>
          <div style={{ 
            width: `${stress * 100}%`, 
            height: '100%', 
            background: stressColor,
            transition: 'width 0.3s ease',
          }} />
        </div>
      </div>
      
      {/* Entropy Bar */}
      <div style={{ marginBottom: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
          <span>Entropy</span>
          <span>{(entropy * 100).toFixed(0)}%</span>
        </div>
        <div style={{ 
          height: 4, 
          background: 'rgba(255, 255, 255, 0.1)', 
          borderRadius: 2,
          overflow: 'hidden',
        }}>
          <div style={{ 
            width: `${entropy * 100}%`, 
            height: '100%', 
            background: entropy > 0.7 ? '#ff6b6b' : '#6b8aff',
            transition: 'width 0.3s ease',
          }} />
        </div>
      </div>
      
      {/* Stats Grid */}
      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: '1fr 1fr', 
        gap: '4px 12px',
        fontSize: 10,
        color: 'rgba(255, 255, 255, 0.6)',
      }}>
        <span>Load:</span>
        <span style={{ color: cognitiveLoad === 'saturated' ? '#ff6b6b' : 'inherit' }}>
          {cognitiveLoad}
        </span>
        <span>Towers:</span>
        <span>{activeTowerCount}</span>
        <span>Candidates:</span>
        <span>{candidateCount}</span>
        {winner && (
          <>
            <span>Winner:</span>
            <span style={{ color: '#00ff88' }}>{winner.slice(0, 12)}...</span>
          </>
        )}
      </div>
      
      {/* Dominant Topic */}
      {dominantTopic && (
        <div style={{ 
          marginTop: 8, 
          padding: '4px 8px', 
          background: 'rgba(0, 255, 200, 0.1)',
          borderRadius: 4,
          fontSize: 10,
        }}>
          <span style={{ color: 'rgba(255, 255, 255, 0.5)' }}>Focus: </span>
          <span style={{ color: '#00ffcc' }}>{dominantTopic}</span>
        </div>
      )}
      
      {/* Autonomic Action Alert */}
      {autonomicAction && autonomicAction !== 'NONE' && (
        <div style={{ 
          marginTop: 8, 
          padding: '4px 8px', 
          background: autonomicAction === 'DAMPEN_GAIN' 
            ? 'rgba(255, 100, 100, 0.2)' 
            : 'rgba(255, 200, 100, 0.2)',
          borderRadius: 4,
          fontSize: 10,
          display: 'flex',
          alignItems: 'center',
          gap: 4,
        }}>
          <span style={{ fontSize: 12 }}>
            {autonomicAction === 'DAMPEN_GAIN' ? '⚠️' : 
             autonomicAction === 'CLARIFY' ? '❓' : '🔍'}
          </span>
          <span>{autonomicAction.replace('_', ' ')}</span>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// EXPORTS
// ============================================================================

export default ThoughtStream;
