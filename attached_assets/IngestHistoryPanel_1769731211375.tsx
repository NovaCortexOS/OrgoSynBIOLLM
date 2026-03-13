/**
 * INGEST HISTORY PANEL - Knowledge Library Browser
 * 
 * PURPOSE: Allow users to review all knowledge the organism has ingested.
 * This is like Claude's conversation history sidebar, but for ingested documents.
 * 
 * FEATURES:
 * - List all ingested documents with metadata
 * - Search by title/content
 * - View document details
 * - View basins created from document
 * - Delete documents (soft delete with confirmation)
 * - Statistics overview
 * 
 * CONSTITUTIONAL COMPLIANCE:
 * - I-15: All ingested content reviewable by user
 * - I-14: Full audit trail visible
 */

import React, { useState, useEffect, useCallback } from 'react';

// ============================================================================
// TYPES
// ============================================================================

interface IngestHistoryEntry {
  documentId: string;
  title: string;
  sourceType: 'PDF' | 'TEXT' | 'URL' | 'EPUB';
  ingestedAt: number;
  completedAt: number;
  wordCount: number;
  chunkCount: number;
  basinsCreated: number;
  basinsMerged: number;
  atpCost: number;
  processingTimeMs: number;
  status: 'COMPLETE' | 'FAILED' | 'PARTIAL';
  deleted: boolean;
  metadata?: {
    author?: string;
    pageCount?: number;
  };
}

interface IngestStats {
  totalDocuments: number;
  totalChunks: number;
  totalBasins: number;
  totalAtpSpent: number;
  documentsByType: Record<string, number>;
}

interface IngestHistoryPanelProps {
  apiBase?: string;
  onSelectDocument?: (documentId: string) => void;
  onClose?: () => void;
  className?: string;
}

// ============================================================================
// ICONS
// ============================================================================

const ICONS: Record<string, string> = {
  PDF: '📖',
  TEXT: '📝',
  URL: '🔗',
  EPUB: '📚',
  search: '🔍',
  delete: '🗑️',
  view: '👁️',
  basins: '🧠',
  back: '←',
  close: '✕',
  settings: '⚙️',
  add: '➕',
};

// ============================================================================
// COMPONENT
// ============================================================================

export const IngestHistoryPanel: React.FC<IngestHistoryPanelProps> = ({
  apiBase = '/api',
  onSelectDocument,
  onClose,
  className = '',
}) => {
  // State
  const [entries, setEntries] = useState<IngestHistoryEntry[]>([]);
  const [stats, setStats] = useState<IngestStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEntry, setSelectedEntry] = useState<IngestHistoryEntry | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  // ============================================================================
  // DATA FETCHING
  // ============================================================================

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`${apiBase}/ingest/history`);
      const data = await response.json();

      if (data.success) {
        setEntries(data.entries || []);
        setStats(data.stats || null);
      } else {
        setError(data.error || 'Failed to load history');
      }
    } catch (err) {
      setError('Failed to connect to server');
    } finally {
      setLoading(false);
    }
  }, [apiBase]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  // ============================================================================
  // ACTIONS
  // ============================================================================

  const handleDelete = async (documentId: string) => {
    setDeleting(true);

    try {
      const response = await fetch(`${apiBase}/ingest/history/${documentId}`, {
        method: 'DELETE',
      });
      const data = await response.json();

      if (data.success) {
        // Refresh list
        await fetchHistory();
        setShowDeleteConfirm(null);
        setSelectedEntry(null);
      } else {
        setError(data.error || 'Failed to delete');
      }
    } catch (err) {
      setError('Failed to delete document');
    } finally {
      setDeleting(false);
    }
  };

  const handleViewBasins = (documentId: string) => {
    onSelectDocument?.(documentId);
  };

  // ============================================================================
  // FILTERING
  // ============================================================================

  const filteredEntries = entries.filter(entry => {
    if (!searchQuery) return !entry.deleted;
    const query = searchQuery.toLowerCase();
    return (
      !entry.deleted &&
      (entry.title.toLowerCase().includes(query) ||
        entry.sourceType.toLowerCase().includes(query) ||
        entry.metadata?.author?.toLowerCase().includes(query))
    );
  });

  // ============================================================================
  // FORMATTING
  // ============================================================================

  const formatDate = (timestamp: number): string => {
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const formatNumber = (num: number): string => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
  };

  const formatDuration = (ms: number): string => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  // ============================================================================
  // RENDER: DETAIL VIEW
  // ============================================================================

  if (selectedEntry) {
    return (
      <div style={styles.container} className={className}>
        {/* Header */}
        <div style={styles.header}>
          <button 
            style={styles.backButton}
            onClick={() => setSelectedEntry(null)}
          >
            {ICONS.back} Back
          </button>
          {onClose && (
            <button style={styles.closeButton} onClick={onClose}>
              {ICONS.close}
            </button>
          )}
        </div>

        {/* Document Title */}
        <div style={styles.detailTitle}>
          <span style={styles.detailIcon}>{ICONS[selectedEntry.sourceType]}</span>
          <span>{selectedEntry.title}</span>
        </div>

        {/* Source Info */}
        <div style={styles.section}>
          <div style={styles.sectionTitle}>SOURCE</div>
          <div style={styles.detailRow}>
            <span style={styles.detailLabel}>Type:</span>
            <span>{selectedEntry.sourceType}</span>
          </div>
          <div style={styles.detailRow}>
            <span style={styles.detailLabel}>Ingested:</span>
            <span>{formatDate(selectedEntry.ingestedAt)}</span>
          </div>
          <div style={styles.detailRow}>
            <span style={styles.detailLabel}>Processing Time:</span>
            <span>{formatDuration(selectedEntry.processingTimeMs)}</span>
          </div>
          {selectedEntry.metadata?.author && (
            <div style={styles.detailRow}>
              <span style={styles.detailLabel}>Author:</span>
              <span>{selectedEntry.metadata.author}</span>
            </div>
          )}
        </div>

        {/* Metrics */}
        <div style={styles.section}>
          <div style={styles.sectionTitle}>METRICS</div>
          <div style={styles.metricsGrid}>
            <div style={styles.metricCard}>
              <div style={styles.metricValue}>{formatNumber(selectedEntry.wordCount)}</div>
              <div style={styles.metricLabel}>Words</div>
            </div>
            <div style={styles.metricCard}>
              <div style={styles.metricValue}>{selectedEntry.chunkCount}</div>
              <div style={styles.metricLabel}>Chunks</div>
            </div>
            <div style={styles.metricCard}>
              <div style={styles.metricValue}>{selectedEntry.basinsCreated}</div>
              <div style={styles.metricLabel}>Basins Created</div>
            </div>
            <div style={styles.metricCard}>
              <div style={styles.metricValue}>{selectedEntry.basinsMerged}</div>
              <div style={styles.metricLabel}>Basins Merged</div>
            </div>
          </div>
          <div style={styles.atpCostBadge}>
            ⚡ {formatNumber(selectedEntry.atpCost)} ATP spent
          </div>
        </div>

        {/* Actions */}
        <div style={styles.section}>
          <button 
            style={styles.actionButton}
            onClick={() => handleViewBasins(selectedEntry.documentId)}
          >
            {ICONS.basins} View {selectedEntry.basinsCreated + selectedEntry.basinsMerged} Basins
          </button>
          
          <button 
            style={styles.deleteButton}
            onClick={() => setShowDeleteConfirm(selectedEntry.documentId)}
          >
            {ICONS.delete} Delete Document
          </button>
          
          <div style={styles.deleteWarning}>
            Deleting will mark {selectedEntry.basinsCreated} basins as orphaned
          </div>
        </div>

        {/* Delete Confirmation */}
        {showDeleteConfirm === selectedEntry.documentId && (
          <div style={styles.confirmOverlay}>
            <div style={styles.confirmDialog}>
              <div style={styles.confirmTitle}>Delete "{selectedEntry.title}"?</div>
              <div style={styles.confirmText}>
                This will remove the document from history and mark {selectedEntry.basinsCreated} basins as orphaned.
                The audit trail will be preserved.
              </div>
              <div style={styles.confirmButtons}>
                <button 
                  style={styles.cancelButton}
                  onClick={() => setShowDeleteConfirm(null)}
                  disabled={deleting}
                >
                  Cancel
                </button>
                <button 
                  style={styles.confirmDeleteButton}
                  onClick={() => handleDelete(selectedEntry.documentId)}
                  disabled={deleting}
                >
                  {deleting ? 'Deleting...' : 'Delete'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ============================================================================
  // RENDER: LIST VIEW
  // ============================================================================

  return (
    <div style={styles.container} className={className}>
      {/* Header */}
      <div style={styles.header}>
        <span style={styles.title}>📚 Knowledge Library</span>
        <div style={styles.headerActions}>
          {onClose && (
            <button style={styles.closeButton} onClick={onClose}>
              {ICONS.close}
            </button>
          )}
        </div>
      </div>

      {/* Search */}
      <div style={styles.searchContainer}>
        <span style={styles.searchIcon}>{ICONS.search}</span>
        <input
          type="text"
          placeholder="Search ingested knowledge..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={styles.searchInput}
        />
      </div>

      {/* Error */}
      {error && <div style={styles.error}>{error}</div>}

      {/* Loading */}
      {loading && <div style={styles.loading}>Loading history...</div>}

      {/* Entry List */}
      {!loading && (
        <div style={styles.entryList}>
          {filteredEntries.length === 0 ? (
            <div style={styles.emptyState}>
              {searchQuery 
                ? 'No documents match your search'
                : 'No documents ingested yet. Drop a PDF to get started!'
              }
            </div>
          ) : (
            filteredEntries.map((entry) => (
              <div 
                key={entry.documentId} 
                style={styles.entryCard}
                onClick={() => setSelectedEntry(entry)}
              >
                <div style={styles.entryHeader}>
                  <span style={styles.entryIcon}>{ICONS[entry.sourceType]}</span>
                  <span style={styles.entryTitle}>{entry.title}</span>
                </div>
                <div style={styles.entryMeta}>
                  <span>{entry.sourceType}</span>
                  <span>•</span>
                  <span>{formatDate(entry.ingestedAt)}</span>
                </div>
                <div style={styles.entryStats}>
                  <span>{formatNumber(entry.wordCount)} words</span>
                  <span>•</span>
                  <span>{entry.chunkCount} chunks</span>
                  <span>•</span>
                  <span>{entry.basinsCreated} basins</span>
                </div>
                <div style={styles.entryAtp}>
                  ⚡ {formatNumber(entry.atpCost)} ATP
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Statistics */}
      {stats && !loading && (
        <div style={styles.statsBar}>
          <span>📄 {stats.totalDocuments} docs</span>
          <span>•</span>
          <span>🧠 {formatNumber(stats.totalBasins)} basins</span>
          <span>•</span>
          <span>⚡ {formatNumber(stats.totalAtpSpent)} ATP</span>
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
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    background: 'rgba(0, 0, 0, 0.9)',
    color: '#fff',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    fontSize: 14,
    borderRadius: 12,
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '16px 20px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
  },
  title: {
    fontSize: 18,
    fontWeight: 600,
  },
  headerActions: {
    display: 'flex',
    gap: 8,
  },
  closeButton: {
    background: 'transparent',
    border: 'none',
    color: 'rgba(255, 255, 255, 0.6)',
    cursor: 'pointer',
    fontSize: 18,
    padding: 4,
  },
  backButton: {
    background: 'transparent',
    border: 'none',
    color: 'rgba(255, 255, 255, 0.8)',
    cursor: 'pointer',
    fontSize: 14,
    padding: '4px 8px',
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  },
  searchContainer: {
    display: 'flex',
    alignItems: 'center',
    padding: '12px 20px',
    gap: 8,
    borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
  },
  searchIcon: {
    color: 'rgba(255, 255, 255, 0.4)',
  },
  searchInput: {
    flex: 1,
    background: 'transparent',
    border: 'none',
    color: '#fff',
    fontSize: 14,
    outline: 'none',
  },
  error: {
    padding: '12px 20px',
    background: 'rgba(244, 67, 54, 0.2)',
    color: '#f44336',
  },
  loading: {
    padding: 40,
    textAlign: 'center',
    color: 'rgba(255, 255, 255, 0.6)',
  },
  entryList: {
    flex: 1,
    overflowY: 'auto',
    padding: 12,
  },
  emptyState: {
    padding: 40,
    textAlign: 'center',
    color: 'rgba(255, 255, 255, 0.5)',
  },
  entryCard: {
    background: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 8,
    padding: 16,
    marginBottom: 8,
    cursor: 'pointer',
    transition: 'background 0.2s',
  },
  entryHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  entryIcon: {
    fontSize: 20,
  },
  entryTitle: {
    fontWeight: 500,
    flex: 1,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  entryMeta: {
    display: 'flex',
    gap: 8,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.5)',
    marginBottom: 4,
  },
  entryStats: {
    display: 'flex',
    gap: 8,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.6)',
  },
  entryAtp: {
    marginTop: 8,
    fontSize: 12,
    color: '#4caf50',
    fontWeight: 500,
  },
  statsBar: {
    display: 'flex',
    justifyContent: 'center',
    gap: 12,
    padding: '12px 20px',
    borderTop: '1px solid rgba(255, 255, 255, 0.1)',
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.6)',
  },
  detailTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '20px',
    fontSize: 20,
    fontWeight: 600,
  },
  detailIcon: {
    fontSize: 32,
  },
  section: {
    padding: '0 20px 20px',
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: 600,
    color: 'rgba(255, 255, 255, 0.5)',
    marginBottom: 12,
    letterSpacing: 1,
  },
  detailRow: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBottom: 8,
    fontSize: 14,
  },
  detailLabel: {
    color: 'rgba(255, 255, 255, 0.6)',
  },
  metricsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: 12,
    marginBottom: 16,
  },
  metricCard: {
    background: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 8,
    padding: 12,
    textAlign: 'center',
  },
  metricValue: {
    fontSize: 24,
    fontWeight: 600,
  },
  metricLabel: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.5)',
    marginTop: 4,
  },
  atpCostBadge: {
    background: 'rgba(76, 175, 80, 0.2)',
    color: '#4caf50',
    padding: '8px 12px',
    borderRadius: 6,
    textAlign: 'center',
    fontWeight: 500,
  },
  actionButton: {
    width: '100%',
    padding: '12px 16px',
    background: 'rgba(255, 255, 255, 0.1)',
    border: 'none',
    borderRadius: 8,
    color: '#fff',
    cursor: 'pointer',
    marginBottom: 8,
    fontSize: 14,
  },
  deleteButton: {
    width: '100%',
    padding: '12px 16px',
    background: 'rgba(244, 67, 54, 0.2)',
    border: 'none',
    borderRadius: 8,
    color: '#f44336',
    cursor: 'pointer',
    marginBottom: 8,
    fontSize: 14,
  },
  deleteWarning: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.5)',
    textAlign: 'center',
  },
  confirmOverlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0, 0, 0, 0.8)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  confirmDialog: {
    background: '#1a1a1a',
    borderRadius: 12,
    padding: 24,
    maxWidth: 400,
    width: '90%',
  },
  confirmTitle: {
    fontSize: 18,
    fontWeight: 600,
    marginBottom: 12,
  },
  confirmText: {
    color: 'rgba(255, 255, 255, 0.7)',
    marginBottom: 20,
    lineHeight: 1.5,
  },
  confirmButtons: {
    display: 'flex',
    gap: 12,
    justifyContent: 'flex-end',
  },
  cancelButton: {
    padding: '10px 20px',
    background: 'rgba(255, 255, 255, 0.1)',
    border: 'none',
    borderRadius: 6,
    color: '#fff',
    cursor: 'pointer',
  },
  confirmDeleteButton: {
    padding: '10px 20px',
    background: '#f44336',
    border: 'none',
    borderRadius: 6,
    color: '#fff',
    cursor: 'pointer',
  },
};

// ============================================================================
// EXPORTS
// ============================================================================

export default IngestHistoryPanel;
