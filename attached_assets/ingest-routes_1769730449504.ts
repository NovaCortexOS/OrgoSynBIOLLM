/**
 * INGEST ROUTES - Document Digestion API
 * 
 * Endpoints for feeding the organism dense knowledge matter (PDFs, books, documents).
 * 
 * Routes:
 *   POST /api/ingest/analyze  - Analyze document, get ATP cost estimate
 *   POST /api/ingest/pdf      - Begin PDF digestion
 *   POST /api/ingest/text     - Begin raw text digestion
 *   GET  /api/ingest/progress/:id - Get digestion progress
 *   GET  /api/ingest/active   - List all active digestions
 *   POST /api/ingest/cancel/:id - Cancel digestion
 *   GET  /api/ingest/stream   - SSE stream for digestion progress
 */

import type { Request, Response, Router } from 'express';
import { EventEmitter } from 'events';
import {
  KnowledgeDigester,
  knowledgeDigester,
  type DigestProgress,
  type DigestDMNPacket,
  type DigestRequest,
} from './gastric-broth';

// ============================================================================
// PDF PARSING (lazy loaded)
// ============================================================================

let pdfParse: ((buffer: Buffer) => Promise<{ text: string; numpages: number }>) | null = null;

async function loadPdfParser() {
  if (!pdfParse) {
    try {
      // Dynamic import to avoid hard dependency
      const module = await import('pdf-parse');
      pdfParse = module.default;
    } catch (err) {
      console.warn('[Ingest] pdf-parse not available. PDF ingestion disabled.');
      console.warn('[Ingest] Install with: npm install pdf-parse');
    }
  }
  return pdfParse;
}

// ============================================================================
// REQUEST TYPES
// ============================================================================

interface AnalyzeRequest {
  text?: string;
  title: string;
}

interface TextIngestRequest {
  text: string;
  title: string;
  sourceType?: 'TEXT' | 'URL' | 'EPUB';
  metadata?: {
    author?: string;
    chapters?: string[];
  };
}

// ============================================================================
// RESPONSE TYPES
// ============================================================================

interface AnalyzeResponse {
  success: boolean;
  title: string;
  wordCount: number;
  estimatedChunks: number;
  estimatedAtpCost: number;
  estimatedTimeSeconds: number;
  canAfford: boolean;
  currentAtp: number;
  warning?: string;
}

interface IngestResponse {
  success: boolean;
  documentId: string;
  title: string;
  message: string;
  estimatedTimeSeconds?: number;
  error?: string;
}

interface ProgressResponse {
  success: boolean;
  progress: DigestProgress | null;
  error?: string;
}

// ============================================================================
// ROUTE HANDLERS
// ============================================================================

/**
 * POST /api/ingest/analyze
 * Analyze document before digestion - returns ATP cost estimate
 */
export async function handleAnalyze(req: Request, res: Response): Promise<void> {
  const { text, title } = req.body as AnalyzeRequest;

  if (!text || !title) {
    res.status(400).json({
      success: false,
      error: 'Missing required fields: text, title',
    });
    return;
  }

  const analysis = knowledgeDigester.analyzeDocument(text, title);

  const response: AnalyzeResponse = {
    success: true,
    title,
    wordCount: analysis.wordCount,
    estimatedChunks: analysis.estimatedChunks,
    estimatedAtpCost: analysis.estimatedAtpCost,
    estimatedTimeSeconds: Math.ceil(analysis.estimatedTimeMs / 1000),
    canAfford: analysis.canAfford,
    currentAtp: analysis.currentAtp,
  };

  if (!analysis.canAfford) {
    response.warning = `Insufficient ATP. Need ${analysis.estimatedAtpCost}, have ${analysis.currentAtp}`;
  }

  res.json(response);
}

/**
 * POST /api/ingest/pdf
 * Upload and digest a PDF file
 * Expects multipart/form-data with 'file' field
 */
export async function handlePdfIngest(req: Request, res: Response): Promise<void> {
  const parser = await loadPdfParser();
  
  if (!parser) {
    res.status(501).json({
      success: false,
      error: 'PDF parsing not available. Install pdf-parse: npm install pdf-parse',
    });
    return;
  }

  // Check for file in request
  // This assumes multer or similar middleware has processed the upload
  const file = (req as any).file;
  
  if (!file) {
    res.status(400).json({
      success: false,
      error: 'No file uploaded. Use multipart/form-data with "file" field.',
    });
    return;
  }

  const title = req.body.title || file.originalname || 'Untitled Document';

  try {
    // Parse PDF
    const pdfData = await parser(file.buffer);
    const text = pdfData.text;

    if (!text || text.length < 100) {
      res.status(400).json({
        success: false,
        error: 'PDF appears to be empty or unreadable.',
      });
      return;
    }

    // Check ATP cost
    const analysis = knowledgeDigester.analyzeDocument(text, title);
    
    if (!analysis.canAfford) {
      res.status(402).json({
        success: false,
        error: `Insufficient ATP. Cost: ${analysis.estimatedAtpCost}, Available: ${analysis.currentAtp}`,
        estimatedAtpCost: analysis.estimatedAtpCost,
        currentAtp: analysis.currentAtp,
      });
      return;
    }

    // Generate document ID
    const documentId = `pdf_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    // Start digestion (async - returns immediately)
    const digestRequest: DigestRequest = {
      documentId,
      title,
      text,
      sourceType: 'PDF',
      metadata: {
        pageCount: pdfData.numpages,
      },
    };

    // Start digestion in background
    knowledgeDigester.digestDocument(digestRequest).catch(err => {
      console.error(`[Ingest] Digestion failed for ${documentId}:`, err);
    });

    res.json({
      success: true,
      documentId,
      title,
      message: `Digestion started. ${analysis.estimatedChunks} chunks to process.`,
      estimatedTimeSeconds: Math.ceil(analysis.estimatedTimeMs / 1000),
      wordCount: analysis.wordCount,
      estimatedAtpCost: analysis.estimatedAtpCost,
    });

  } catch (err) {
    res.status(500).json({
      success: false,
      error: `PDF parsing failed: ${err instanceof Error ? err.message : 'Unknown error'}`,
    });
  }
}

/**
 * POST /api/ingest/text
 * Digest raw text content
 */
export async function handleTextIngest(req: Request, res: Response): Promise<void> {
  const { text, title, sourceType = 'TEXT', metadata } = req.body as TextIngestRequest;

  if (!text || !title) {
    res.status(400).json({
      success: false,
      error: 'Missing required fields: text, title',
    });
    return;
  }

  if (text.length < 100) {
    res.status(400).json({
      success: false,
      error: 'Text too short. Minimum 100 characters.',
    });
    return;
  }

  // Check ATP cost
  const analysis = knowledgeDigester.analyzeDocument(text, title);
  
  if (!analysis.canAfford) {
    res.status(402).json({
      success: false,
      error: `Insufficient ATP. Cost: ${analysis.estimatedAtpCost}, Available: ${analysis.currentAtp}`,
      estimatedAtpCost: analysis.estimatedAtpCost,
      currentAtp: analysis.currentAtp,
    });
    return;
  }

  // Generate document ID
  const documentId = `txt_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

  // Start digestion
  const digestRequest: DigestRequest = {
    documentId,
    title,
    text,
    sourceType: sourceType as 'TEXT' | 'URL' | 'EPUB',
    metadata,
  };

  // Start digestion in background
  knowledgeDigester.digestDocument(digestRequest).catch(err => {
    console.error(`[Ingest] Digestion failed for ${documentId}:`, err);
  });

  res.json({
    success: true,
    documentId,
    title,
    message: `Digestion started. ${analysis.estimatedChunks} chunks to process.`,
    estimatedTimeSeconds: Math.ceil(analysis.estimatedTimeMs / 1000),
  });
}

/**
 * GET /api/ingest/progress/:id
 * Get progress for a specific digestion
 */
export function handleGetProgress(req: Request, res: Response): void {
  const { id } = req.params;
  const progress = knowledgeDigester.getProgress(id);

  res.json({
    success: true,
    progress,
  });
}

/**
 * GET /api/ingest/active
 * List all active digestions
 */
export function handleGetActive(_req: Request, res: Response): void {
  const active = knowledgeDigester.getAllProgress();

  res.json({
    success: true,
    count: active.length,
    digestions: active,
  });
}

/**
 * POST /api/ingest/cancel/:id
 * Cancel a digestion in progress
 */
export function handleCancel(req: Request, res: Response): void {
  const { id } = req.params;
  const cancelled = knowledgeDigester.cancelDigestion(id);

  res.json({
    success: cancelled,
    message: cancelled ? 'Digestion cancelled' : 'Digestion not found or already complete',
  });
}

/**
 * GET /api/ingest/stream
 * SSE stream for digestion progress (integrates with DMN)
 */
export function handleDigestStream(req: Request, res: Response): void {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');

  // Send initial connection message
  res.write(`data: ${JSON.stringify({ type: 'CONNECTED', timestamp: Date.now() })}\n\n`);

  // Progress handler
  const onProgress = (progress: DigestProgress) => {
    res.write(`data: ${JSON.stringify({ type: 'PROGRESS', ...progress })}\n\n`);
  };

  // DMN handler (digestion thoughts)
  const onDMN = (packet: DigestDMNPacket) => {
    res.write(`data: ${JSON.stringify(packet)}\n\n`);
  };

  // Completion handler
  const onComplete = (result: any) => {
    res.write(`data: ${JSON.stringify({ type: 'COMPLETE', ...result })}\n\n`);
  };

  // Register listeners
  knowledgeDigester.on('progress', onProgress);
  knowledgeDigester.on('dmn', onDMN);
  knowledgeDigester.on('digestComplete', onComplete);

  // Cleanup on disconnect
  req.on('close', () => {
    knowledgeDigester.off('progress', onProgress);
    knowledgeDigester.off('dmn', onDMN);
    knowledgeDigester.off('digestComplete', onComplete);
  });
}

// ============================================================================
// ROUTE REGISTRATION
// ============================================================================

/**
 * Register all ingest routes on an Express router
 * 
 * @example
 * ```typescript
 * import { registerIngestRoutes } from './ingest-routes';
 * import multer from 'multer';
 * 
 * const upload = multer({ storage: multer.memoryStorage() });
 * registerIngestRoutes(app, upload);
 * ```
 */
export function registerIngestRoutes(
  router: Router,
  upload?: { single: (field: string) => any }
): void {
  router.post('/ingest/analyze', handleAnalyze);
  router.post('/ingest/text', handleTextIngest);
  router.get('/ingest/progress/:id', handleGetProgress);
  router.get('/ingest/active', handleGetActive);
  router.post('/ingest/cancel/:id', handleCancel);
  router.get('/ingest/stream', handleDigestStream);

  // PDF upload requires multer middleware
  if (upload) {
    router.post('/ingest/pdf', upload.single('file'), handlePdfIngest);
    console.log('[Ingest] PDF upload enabled');
  } else {
    router.post('/ingest/pdf', (_req, res) => {
      res.status(501).json({
        success: false,
        error: 'PDF upload not configured. Install multer and configure file upload middleware.',
      });
    });
    console.log('[Ingest] PDF upload disabled (no multer)');
  }

  console.log('[Ingest] Routes registered:');
  console.log('[Ingest]   POST /api/ingest/analyze');
  console.log('[Ingest]   POST /api/ingest/pdf');
  console.log('[Ingest]   POST /api/ingest/text');
  console.log('[Ingest]   GET  /api/ingest/progress/:id');
  console.log('[Ingest]   GET  /api/ingest/active');
  console.log('[Ingest]   POST /api/ingest/cancel/:id');
  console.log('[Ingest]   GET  /api/ingest/stream');
}
