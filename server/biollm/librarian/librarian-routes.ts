/**
 * LIBRARIAN API ROUTES
 * 
 * Endpoints for the Nova Library epistemic gateway.
 * 
 * Routes:
 *   GET  /api/librarian/search     - Search for knowledge
 *   GET  /api/librarian/chain      - Get audit chain
 *   GET  /api/librarian/providers  - Get provider status
 *   GET  /api/librarian/consent    - Get consent gate config
 *   POST /api/librarian/consent    - Set consent mode
 *   POST /api/librarian/config     - Set API keys
 */

import type { Request, Response, Router } from 'express';
import { librarian } from './index';
import { consentGate, type ConsentMode } from './consent-gate';

// ============================================================================
// ROUTE HANDLERS
// ============================================================================

/**
 * Search for knowledge via the epistemic gateway
 * 
 * GET /api/librarian/search?q=query&limit=5
 */
export async function handleSearch(req: Request, res: Response): Promise<void> {
  const { q, limit = '5', freshness } = req.query;

  if (!q || typeof q !== 'string') {
    res.status(400).json({
      success: false,
      error: 'Query parameter "q" is required',
    });
    return;
  }

  try {
    const response = await librarian.search(q, {
      limit: Math.min(10, parseInt(limit as string, 10) || 5),
      freshness: freshness as 'day' | 'week' | 'month' | 'any' | undefined,
    });

    res.json(response);
  } catch (err) {
    console.error('[Librarian] Search error:', err);
    res.status(500).json({
      success: false,
      error: 'Search failed',
      message: err instanceof Error ? err.message : 'Unknown error',
    });
  }
}

/**
 * Get search audit chain
 * 
 * GET /api/librarian/chain?limit=100
 */
export function handleGetChain(req: Request, res: Response): void {
  const limit = Math.min(1000, parseInt(req.query.limit as string, 10) || 100);
  
  const chain = librarian.getChain(limit);
  const integrity = librarian.verifyChain();
  
  res.json({
    success: true,
    entries: chain,
    length: chain.length,
    head: integrity.head,
    chainValid: integrity.valid,
  });
}

/**
 * Get provider status
 * 
 * GET /api/librarian/providers
 */
export function handleGetProviders(req: Request, res: Response): void {
  const providers = librarian.getProviders();
  
  res.json({
    success: true,
    providers,
  });
}

/**
 * Verify chain integrity
 * 
 * GET /api/librarian/chain/verify
 */
export function handleVerifyChain(req: Request, res: Response): void {
  const result = librarian.verifyChain();
  
  res.json({
    success: true,
    ...result,
  });
}

/**
 * Classify a query (useful for debugging)
 * 
 * GET /api/librarian/classify?q=query
 */
export function handleClassify(req: Request, res: Response): void {
  const { q } = req.query;

  if (!q || typeof q !== 'string') {
    res.status(400).json({
      success: false,
      error: 'Query parameter "q" is required',
    });
    return;
  }

  const normalized = librarian.normalize(q);
  const classification = librarian.classify(q);

  res.json({
    success: true,
    original: q,
    normalized,
    classification,
  });
}

/**
 * Get consent gate configuration
 * 
 * GET /api/librarian/consent
 */
export function handleGetConsent(req: Request, res: Response): void {
  const config = consentGate.getConfig();
  res.json({
    success: true,
    ...config,
    modes: ['AUTO', 'CONSENT', 'DISABLED'],
    description: {
      AUTO: 'Search automatically when NO_MATCH (faster)',
      CONSENT: 'Ask user permission before searching (transparent)',
      DISABLED: 'Never search externally (basin-only mode)',
    },
  });
}

/**
 * Set consent gate mode
 * 
 * POST /api/librarian/consent
 */
export function handleSetConsent(req: Request, res: Response): void {
  const { mode, threshold } = req.body;

  if (mode) {
    const validModes: ConsentMode[] = ['AUTO', 'CONSENT', 'DISABLED'];
    if (!validModes.includes(mode.toUpperCase())) {
      res.status(400).json({
        success: false,
        error: `Invalid mode: ${mode}. Valid modes: ${validModes.join(', ')}`,
      });
      return;
    }
    consentGate.setMode(mode.toUpperCase() as ConsentMode);
  }

  if (typeof threshold === 'number') {
    consentGate.setThreshold(threshold);
  }

  res.json({
    success: true,
    message: 'Consent configuration updated',
    config: consentGate.getConfig(),
  });
}

/**
 * Set API key for a provider (runtime configuration)
 * 
 * POST /api/librarian/config
 */
export async function handleSetConfig(req: Request, res: Response): Promise<void> {
  const { provider, apiKey } = req.body;

  if (!provider || !apiKey) {
    res.status(400).json({
      success: false,
      error: 'Both "provider" and "apiKey" are required',
    });
    return;
  }

  const providerUpper = provider.toUpperCase();

  // Set environment variable at runtime
  switch (providerUpper) {
    case 'BRAVE':
      process.env.BRAVE_SEARCH_API_KEY = apiKey;
      console.log('[Librarian] Brave API key configured at runtime');
      break;
    case 'GOOGLE':
      process.env.GOOGLE_CSE_API_KEY = apiKey;
      console.log('[Librarian] Google API key configured at runtime');
      break;
    case 'BING':
      process.env.BING_SEARCH_API_KEY = apiKey;
      console.log('[Librarian] Bing API key configured at runtime');
      break;
    default:
      res.status(400).json({
        success: false,
        error: `Unknown provider: ${provider}. Valid: BRAVE, GOOGLE, BING`,
      });
      return;
  }

  // Re-initialize the provider by recreating it
  // Note: This requires the provider to check env vars on each isAvailable() call
  res.json({
    success: true,
    message: `${providerUpper} API key configured. Provider should now be available.`,
    providers: librarian.getProviders(),
  });
}

// ============================================================================
// ROUTE REGISTRATION
// ============================================================================

/**
 * Register all librarian routes
 */
export function registerLibrarianRoutes(router: Router): void {
  // Search endpoint
  router.get('/api/librarian/search', handleSearch);
  
  // Audit chain
  router.get('/api/librarian/chain', handleGetChain);
  router.get('/api/librarian/chain/verify', handleVerifyChain);
  
  // Provider status
  router.get('/api/librarian/providers', handleGetProviders);
  
  // Query classification (debug)
  router.get('/api/librarian/classify', handleClassify);

  // Consent gate
  router.get('/api/librarian/consent', handleGetConsent);
  router.post('/api/librarian/consent', handleSetConsent);

  // Runtime configuration
  router.post('/api/librarian/config', handleSetConfig);

  console.log('[Librarian] Routes registered:');
  console.log('[Librarian]   GET  /api/librarian/search');
  console.log('[Librarian]   GET  /api/librarian/chain');
  console.log('[Librarian]   GET  /api/librarian/chain/verify');
  console.log('[Librarian]   GET  /api/librarian/providers');
  console.log('[Librarian]   GET  /api/librarian/classify');
  console.log('[Librarian]   GET  /api/librarian/consent');
  console.log('[Librarian]   POST /api/librarian/consent');
  console.log('[Librarian]   POST /api/librarian/config');
}

export default registerLibrarianRoutes;
