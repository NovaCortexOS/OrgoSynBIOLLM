/**
 * FEED PANEL - Document Ingestion UI
 * 
 * PURPOSE: Drag-and-drop interface for feeding the organism dense knowledge.
 * Shows ATP cost estimation and requires consent before digestion.
 * 
 * FEATURES:
 * - Drag & drop PDF/text upload
 * - ATP cost preview with consent dialog
 * - Real-time digestion progress
 * - Integration with DMN visualization
 * 
 * PATCH 3 APPLIED: Uses real PDF analysis endpoint
 */

import React, { useState, useCallback, useEffect, useRef } from 'react';

// ============================================================================
// TYPES
// ============================================================================

interface DigestAnalysis {
  wordCount: number;
  estimatedChunks: number;
  estimatedAtpCost: number;
  estimatedTimeSeconds: number;
  canAfford: boolean;
  currentAtp: number;
  pageCount?: number;
  textPreview?: string;
}

interface DigestProgress {
  documentId: string;
  title: string;
  phase: 'ANALYZING' | 'MASTICATING' | 'DIGESTING' | 'ABSORBING' | 'COMPLETE' | 'FAILED';
  totalChunks: number;
  processedChunks: number;
  atpConsumed: number;
  atpRemaining: number;
  currentChunkPreview: string;
  basinsCreated: number;
  basinsMerged: number;
  estimatedTimeRemaining: number;
  error?: string;
}

interface DigestResult {
  success: boolean;
  documentId: string;
  title: string;
  basinsCreated: number;
  basinsMerged: number;
  totalAtpCost: number;
  processingTimeMs: number;
  chunks: number;
  error?: string;
}

interface FeedPanelProps {
  currentAtp?: number;
  maxAtp?: number;
  apiBase?: string;
  onDigestStart?: (documentId: string, title: string) => void;
  onDigestComplete?: (result: DigestResult) => void;
  onDigestProgress?: (progress: DigestProgress) => void;
  className?: string;
}

// ============================================================================
// PHASE COLORS AND ICONS
// ============================================================================

const PHASE_CONFIG: Record<DigestProgress['phase'], { color: string; icon: string; label: string }> = {
  ANALYZING: { color: '#00bcd4', icon: '🔍', label: 'Analyzing' },
  MASTICATING: { color: '#ff9800', icon: '🦷', label: 'Chunking' },
  DIGESTING: { color: '#4caf50', icon: '🧬', label: 'Processing' },
  ABSORBING: { color: '#9c27b0', icon: '💫', label: 'Absorbing' },
  COMPLETE: { color: '#00e676', icon: '✅', label: 'Complete' },
  FAILED: { color: '#f44336', icon: '❌', label: 'Failed' },
};

// ============================================================================
// FEED PANEL COMPONENT
// ============================================================================

export const FeedPanel: React.FC<FeedPanelProps> = ({
  currentAtp = 10000,
  maxAtp = 10000,
  apiBase = '/api',
  onDigestStart,
  onDigestComplete,
  onDigestProgress,
  className = '',
}) => {
  // State
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [textInput, setTextInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [analysis, setAnalysis] = useState<DigestAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [activeDigests, setActiveDigests] = useState<DigestProgress[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<'file' | 'text'>('file');
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  // ============================================================================
  // SSE CONNECTION
  // ============================================================================

  useEffect(() => {
    // Connect to digestion stream
    const eventSource = new EventSource(`${apiBase}/ingest/stream`);
    eventSourceRef.current = eventSource;

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        
        if (data.type === 'PROGRESS') {
          const progress = data as DigestProgress;
          setActiveDigests(prev => {
            const existing = prev.findIndex(d => d.documentId === progress.documentId);
            if (existing >= 0) {
              const updated = [...prev];
              updated[existing] = progress;
              return updated;
            }
            return [...prev, progress];
          });
          onDigestProgress?.(progress);
        } else if (data.type === 'COMPLETE') {
          const result = data as DigestResult;
          setActiveDigests(prev => prev.filter(d => d.documentId !== result.documentId));
          onDigestComplete?.(result);
        }
      } catch (err) {
        console.warn('[FeedPanel] Failed to parse SSE:', err);
      }
    };

    return () => {
      eventSource.close();
    };
  }, [apiBase, onDigestProgress, onDigestComplete]);

  // ============================================================================
  // FILE HANDLING
  // ============================================================================

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    setError(null);

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
        setSelectedFile(file);
        setTitleInput(file.name.replace('.pdf', ''));
        analyzeFile(file);
      } else if (file.type === 'text/plain' || file.name.endsWith('.txt')) {
        // Read text file
        const reader = new FileReader();
        reader.onload = (e) => {
          const text = e.target?.result as string;
          setTextInput(text);
          setTitleInput(file.name.replace('.txt', ''));
          setMode('text');
          analyzeText(text, file.name);
        };
        reader.readAsText(file);
      } else {
        setError('Unsupported file type. Please use PDF or TXT files.');
      }
    }
  }, []);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setTitleInput(file.name.replace('.pdf', ''));
      analyzeFile(file);
    }
  }, []);

  // ============================================================================
  // ANALYSIS - PATCH 3: Use real PDF analysis endpoint
  // ============================================================================

  const analyzeFile = async (file: File) => {
    setIsAnalyzing(true);
    setError(null);

    try {
      // Use actual PDF analysis endpoint (PATCH 3)
      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', titleInput || file.name);

      const response = await fetch(`${apiBase}/ingest/analyze-pdf`, {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();
      
      if (data.success) {
        setAnalysis({
          wordCount: data.wordCount,
          estimatedChunks: data.estimatedChunks,
          estimatedAtpCost: data.estimatedAtpCost,
          estimatedTimeSeconds: data.estimatedTimeSeconds,
          canAfford: data.canAfford,
          currentAtp: data.currentAtp,
          pageCount: data.pageCount,
          textPreview: data.textPreview,
        });
      } else {
        if (data.isScanned) {
          setError('This PDF appears to be scanned images. OCR is not yet supported.');
        } else {
          setError(data.error || 'Analysis failed');
        }
      }
    } catch (err) {
      setError('Failed to analyze document');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const analyzeText = async (text: string, title: string) => {
    setIsAnalyzing(true);
    setError(null);

    try {
      const response = await fetch(`${apiBase}/ingest/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, title }),
      });

      const data = await response.json();
      if (data.success) {
        setAnalysis({
          wordCount: data.wordCount,
          estimatedChunks: data.estimatedChunks,
          estimatedAtpCost: data.estimatedAtpCost,
          estimatedTimeSeconds: data.estimatedTimeSeconds,
          canAfford: data.canAfford,
          currentAtp: data.currentAtp,
        });
      } else {
        setError(data.error || 'Analysis failed');
      }
    } catch (err) {
      setError('Failed to analyze text');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // ============================================================================
  // DIGESTION
  // ============================================================================

  const startDigestion = async () => {
    if (!analysis) return;
    setError(null);

    if (mode === 'file' && selectedFile) {
      // Upload PDF
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('title', titleInput || selectedFile.name);

      try {
        const response = await fetch(`${apiBase}/ingest/pdf`, {
          method: 'POST',
          body: formData,
        });

        const data = await response.json();
        if (data.success) {
          onDigestStart?.(data.documentId, data.title);
          resetForm();
        } else {
          setError(data.error || 'Failed to start digestion');
        }
      } catch (err) {
        setError('Failed to upload file');
      }
    } else if (mode === 'text' && textInput) {
      // Submit text
      try {
        const response = await fetch(`${apiBase}/ingest/text`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: textInput,
            title: titleInput || 'Untitled',
          }),
        });

        const data = await response.json();
        if (data.success) {
          onDigestStart?.(data.documentId, data.title);
          resetForm();
        } else {
          setError(data.error || 'Failed to start digestion');
        }
      } catch (err) {
        setError('Failed to submit text');
      }
    }
  };

  const resetForm = () => {
    setSelectedFile(null);
    setTextInput('');
    setTitleInput('');
    setAnalysis(null);
    setError(null);
  };

  // ============================================================================
  // RENDER
  // ============================================================================

  const atpPercentage = (currentAtp / maxAtp) * 100;
  const costPercentage = analysis ? (analysis.estimatedAtpCost / maxAtp) * 100 : 0;

  return (
    <div className={`feed-panel ${className}`} style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <span style={styles.title}>🍽️ Knowledge Ingestion</span>
        <div style={styles.atpDisplay}>
          <span style={styles.atpLabel}>ATP:</span>
          <span style={styles.atpValue}>{currentAtp.toLocaleString()}</span>
          <span style={styles.atpMax}>/ {maxAtp.toLocaleString()}</span>
        </div>
      </div>

      {/* Mode Toggle */}
      <div style={styles.modeToggle}>
        <button
          style={{
            ...styles.modeButton,
            ...(mode === 'file' ? styles.modeButtonActive : {}),
          }}
          onClick={() => setMode('file')}
        >
          📄 File
        </button>
        <button
          style={{
            ...styles.modeButton,
            ...(mode === 'text' ? styles.modeButtonActive : {}),
          }}
          onClick={() => setMode('text')}
        >
          📝 Text
        </button>
      </div>

      {/* Drop Zone / Text Input */}
      {mode === 'file' ? (
        <div
          style={{
            ...styles.dropZone,
            ...(isDragging ? styles.dropZoneActive : {}),
          }}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt"
            style={{ display: 'none' }}
            onChange={handleFileSelect}
          />
          {selectedFile ? (
            <div style={styles.selectedFile}>
              <span style={styles.fileIcon}>📄</span>
              <span style={styles.fileName}>{selectedFile.name}</span>
              <span style={styles.fileSize}>
                ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
              </span>
            </div>
          ) : (
            <div style={styles.dropPrompt}>
              <span style={styles.dropIcon}>📥</span>
              <span>Drop PDF or click to upload</span>
            </div>
          )}
        </div>
      ) : (
        <textarea
          style={styles.textArea}
          placeholder="Paste text content here..."
          value={textInput}
          onChange={(e) => {
            setTextInput(e.target.value);
            if (e.target.value.length > 100) {
              analyzeText(e.target.value, titleInput || 'Pasted Text');
            }
          }}
        />
      )}

      {/* Title Input */}
      <input
        style={styles.titleInput}
        type="text"
        placeholder="Document title..."
        value={titleInput}
        onChange={(e) => setTitleInput(e.target.value)}
      />

      {/* Analysis Results */}
      {analysis && (
        <div style={styles.analysisCard}>
          <div style={styles.analysisHeader}>
            <span>📊 Analysis</span>
            {isAnalyzing && <span style={styles.spinner}>⏳</span>}
          </div>
          
          <div style={styles.analysisGrid}>
            <div style={styles.analysisStat}>
              <span style={styles.statLabel}>Words</span>
              <span style={styles.statValue}>{analysis.wordCount.toLocaleString()}</span>
            </div>
            <div style={styles.analysisStat}>
              <span style={styles.statLabel}>Chunks</span>
              <span style={styles.statValue}>{analysis.estimatedChunks}</span>
            </div>
            <div style={styles.analysisStat}>
              <span style={styles.statLabel}>Time</span>
              <span style={styles.statValue}>{analysis.estimatedTimeSeconds}s</span>
            </div>
            {analysis.pageCount && (
              <div style={styles.analysisStat}>
                <span style={styles.statLabel}>Pages</span>
                <span style={styles.statValue}>{analysis.pageCount}</span>
              </div>
            )}
          </div>

          {/* Text Preview */}
          {analysis.textPreview && (
            <div style={styles.previewBox}>
              <span style={styles.previewLabel}>Preview:</span>
              <span style={styles.previewText}>{analysis.textPreview}</span>
            </div>
          )}

          {/* ATP Cost Bar */}
          <div style={styles.atpCostSection}>
            <div style={styles.atpCostHeader}>
              <span>ATP Cost</span>
              <span style={{
                color: analysis.canAfford ? '#4caf50' : '#f44336',
              }}>
                {analysis.estimatedAtpCost.toLocaleString()} ATP
                ({costPercentage.toFixed(1)}%)
              </span>
            </div>
            <div style={styles.atpBar}>
              <div
                style={{
                  ...styles.atpBarFill,
                  width: `${atpPercentage}%`,
                  background: '#4caf50',
                }}
              />
              <div
                style={{
                  ...styles.atpBarCost,
                  width: `${costPercentage}%`,
                  left: `${atpPercentage - costPercentage}%`,
                  background: analysis.canAfford ? '#ff9800' : '#f44336',
                }}
              />
            </div>
          </div>

          {/* Warning */}
          {!analysis.canAfford && (
            <div style={styles.warning}>
              ⚠️ Insufficient ATP. Need {analysis.estimatedAtpCost - currentAtp} more.
            </div>
          )}
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div style={styles.error}>
          ❌ {error}
        </div>
      )}

      {/* Digest Button */}
      <button
        style={{
          ...styles.digestButton,
          opacity: analysis?.canAfford ? 1 : 0.5,
        }}
        disabled={!analysis?.canAfford}
        onClick={startDigestion}
      >
        🧬 Begin Digestion
      </button>

      {/* Active Digestions */}
      {activeDigests.length > 0 && (
        <div style={styles.activeSection}>
          <div style={styles.activeSectionTitle}>Active Digestions</div>
          {activeDigests.map((digest) => (
            <DigestProgressCard key={digest.documentId} progress={digest} />
          ))}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// PROGRESS CARD COMPONENT
// ============================================================================

const DigestProgressCard: React.FC<{ progress: DigestProgress }> = ({ progress }) => {
  const config = PHASE_CONFIG[progress.phase];
  const percentage = progress.totalChunks > 0
    ? (progress.processedChunks / progress.totalChunks) * 100
    : 0;

  return (
    <div style={styles.progressCard}>
      <div style={styles.progressHeader}>
        <span>{config.icon} {progress.title}</span>
        <span style={{ color: config.color }}>{config.label}</span>
      </div>
      
      <div style={styles.progressBar}>
        <div
          style={{
            ...styles.progressBarFill,
            width: `${percentage}%`,
            background: config.color,
          }}
        />
      </div>

      <div style={styles.progressStats}>
        <span>{progress.processedChunks}/{progress.totalChunks} chunks</span>
        <span>{progress.basinsCreated} created, {progress.basinsMerged} merged</span>
        <span>{progress.atpConsumed} ATP used</span>
      </div>

      {progress.currentChunkPreview && (
        <div style={styles.chunkPreview}>
          "{progress.currentChunkPreview}"
        </div>
      )}

      {progress.error && (
        <div style={styles.progressError}>
          {progress.error}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// STYLES
// ============================================================================

const styles: Record<string, React.CSSProperties> = {
  container: {
    background: 'rgba(0, 0, 0, 0.8)',
    borderRadius: 12,
    padding: 16,
    color: '#fff',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    fontSize: 14,
    maxWidth: 400,
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 16,
    fontWeight: 600,
  },
  atpDisplay: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 4,
  },
  atpLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.6)',
  },
  atpValue: {
    fontSize: 16,
    fontWeight: 600,
    color: '#4caf50',
  },
  atpMax: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.4)',
  },
  modeToggle: {
    display: 'flex',
    gap: 8,
    marginBottom: 12,
  },
  modeButton: {
    flex: 1,
    padding: '8px 12px',
    background: 'rgba(255, 255, 255, 0.1)',
    border: 'none',
    borderRadius: 6,
    color: 'rgba(255, 255, 255, 0.6)',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  modeButtonActive: {
    background: 'rgba(76, 175, 80, 0.3)',
    color: '#4caf50',
  },
  dropZone: {
    border: '2px dashed rgba(255, 255, 255, 0.3)',
    borderRadius: 8,
    padding: 24,
    textAlign: 'center' as const,
    cursor: 'pointer',
    transition: 'all 0.2s',
    marginBottom: 12,
  },
  dropZoneActive: {
    borderColor: '#4caf50',
    background: 'rgba(76, 175, 80, 0.1)',
  },
  dropPrompt: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    gap: 8,
    color: 'rgba(255, 255, 255, 0.6)',
  },
  dropIcon: {
    fontSize: 32,
  },
  selectedFile: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  fileIcon: {
    fontSize: 24,
  },
  fileName: {
    fontWeight: 500,
  },
  fileSize: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 12,
  },
  textArea: {
    width: '100%',
    height: 120,
    padding: 12,
    background: 'rgba(255, 255, 255, 0.1)',
    border: '1px solid rgba(255, 255, 255, 0.2)',
    borderRadius: 8,
    color: '#fff',
    fontSize: 14,
    resize: 'vertical' as const,
    marginBottom: 12,
    boxSizing: 'border-box' as const,
  },
  titleInput: {
    width: '100%',
    padding: '10px 12px',
    background: 'rgba(255, 255, 255, 0.1)',
    border: '1px solid rgba(255, 255, 255, 0.2)',
    borderRadius: 6,
    color: '#fff',
    fontSize: 14,
    marginBottom: 12,
    boxSizing: 'border-box' as const,
  },
  analysisCard: {
    background: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  analysisHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBottom: 12,
    fontWeight: 500,
  },
  spinner: {
    animation: 'spin 1s linear infinite',
  },
  analysisGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: 8,
    marginBottom: 12,
  },
  analysisStat: {
    textAlign: 'center' as const,
  },
  statLabel: {
    display: 'block',
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.5)',
  },
  statValue: {
    display: 'block',
    fontSize: 18,
    fontWeight: 600,
  },
  previewBox: {
    background: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 6,
    padding: 8,
    marginBottom: 12,
    fontSize: 12,
    maxHeight: 60,
    overflow: 'hidden',
  },
  previewLabel: {
    color: 'rgba(255, 255, 255, 0.5)',
    marginRight: 8,
  },
  previewText: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontStyle: 'italic' as const,
  },
  atpCostSection: {
    marginTop: 12,
  },
  atpCostHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBottom: 4,
    fontSize: 12,
  },
  atpBar: {
    position: 'relative' as const,
    height: 8,
    background: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  atpBarFill: {
    position: 'absolute' as const,
    height: '100%',
    borderRadius: 4,
    transition: 'width 0.3s',
  },
  atpBarCost: {
    position: 'absolute' as const,
    height: '100%',
    borderRadius: 4,
    opacity: 0.7,
  },
  warning: {
    marginTop: 8,
    padding: 8,
    background: 'rgba(244, 67, 54, 0.2)',
    borderRadius: 4,
    fontSize: 12,
    color: '#f44336',
  },
  error: {
    padding: 12,
    background: 'rgba(244, 67, 54, 0.2)',
    borderRadius: 6,
    marginBottom: 12,
    color: '#f44336',
  },
  digestButton: {
    width: '100%',
    padding: '12px 16px',
    background: 'linear-gradient(135deg, #4caf50, #2e7d32)',
    border: 'none',
    borderRadius: 8,
    color: '#fff',
    fontSize: 16,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  activeSection: {
    marginTop: 16,
    borderTop: '1px solid rgba(255, 255, 255, 0.1)',
    paddingTop: 12,
  },
  activeSectionTitle: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.6)',
    marginBottom: 8,
    textTransform: 'uppercase' as const,
    letterSpacing: 1,
  },
  progressCard: {
    background: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 6,
    padding: 10,
    marginBottom: 8,
  },
  progressHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBottom: 8,
    fontSize: 13,
  },
  progressBar: {
    height: 4,
    background: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBarFill: {
    height: '100%',
    transition: 'width 0.3s',
  },
  progressStats: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.5)',
  },
  chunkPreview: {
    marginTop: 8,
    padding: 6,
    background: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 4,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.6)',
    fontStyle: 'italic' as const,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap' as const,
  },
  progressError: {
    marginTop: 8,
    color: '#f44336',
    fontSize: 11,
  },
};

// ============================================================================
// EXPORTS
// ============================================================================

export default FeedPanel;
