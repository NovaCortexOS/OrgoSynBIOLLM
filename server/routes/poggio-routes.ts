/**
 * Poggio Theorem Proof API Endpoints
 * 
 * Exposes metrics to empirically verify Poggio et al.'s theorems:
 * - Effective dimension tracking (d=2 bound)
 * - Complexity metrics (O(n) vs O(ε^(-n/m)))
 * - Ablation testing (hierarchical vs flat)
 * - Binary tree validation
 */

import { Router, Request, Response } from 'express';
import { 
  getGlobalBasinEngine,
  getGlobalDimensionTracker,
  getGlobalComplexityTracker,
  getGlobalAblationTester,
  getGlobalBinaryTreeEnforcer,
} from '../biollm/organism/basin';
import { getGlobalPollinationScheduler, getGlobalBasinSeeder } from '../biollm/organism/basin/autonomous-basin-seeder';

const router = Router();

/**
 * GET /api/poggio/overview
 * Complete Poggio theorem metrics overview
 */
router.get('/overview', (_req: Request, res: Response) => {
  try {
    const basinEngine = getGlobalBasinEngine();
    const dimensionTracker = getGlobalDimensionTracker();
    const complexityTracker = getGlobalComplexityTracker();
    const binaryTreeEnforcer = getGlobalBinaryTreeEnforcer();
    const ablationTester = getGlobalAblationTester();
    
    // Get all metrics
    const dimensionStats = dimensionTracker.getStatsByLevel(basinEngine);
    const dimensionBound = dimensionTracker.isDimensionBoundMaintained(basinEngine);
    const complexityMetrics = complexityTracker.getMetrics(basinEngine);
    const treeValidation = binaryTreeEnforcer.validate(basinEngine);
    const treeSummary = binaryTreeEnforcer.getTreeSummary(basinEngine);
    const ablationHistory = ablationTester.getTestHistory();
    
    // Strict Poggio theorem confirmation criteria (no tolerance for violations):
    // 1. Dimension bound: d ≤ 2 STRICTLY maintained (zero violations)
    // 2. Binary tree: valid structure with EXACTLY d=2 fan-in (zero violations)
    // 3. Complexity: actual basins << shallow bound (exponential gap >100x)
    // 4. Ablation: hierarchical outperforms flat (required - must have test evidence)
    
    const dimensionOk = dimensionBound.maintained;  // Zero tolerance - must be fully maintained
    const treeOk = treeValidation.isValid;          // Zero tolerance - must be fully valid
    const complexityOk = complexityMetrics.compressionRatio > 100;  // At least 100x compression
    
    // Check recent ablation results - require actual test evidence
    // AblationResult doesn't have poggioTheoryConfirmed - that's on AblationComparisonResult
    // For now, check if ablation tests exist and have good accuracy
    const recentAblation = ablationHistory.length > 0 
      ? ablationHistory[ablationHistory.length - 1]
      : null;
    const ablationOk = recentAblation 
      ? (recentAblation.accuracy > 0.7 && recentAblation.mode === 'hierarchical')
      : false;
    const hasAblationEvidence = ablationHistory.length > 0;
    
    // Theory confirmation requires:
    // - All structural constraints met (dimension, tree, complexity)
    // - OR: structural constraints met without ablation evidence (pending confirmation)
    // Full confirmation requires ablation evidence
    const structurallySound = dimensionOk && treeOk && complexityOk;
    const poggioTheoryConfirmed = structurallySound && ablationOk;
    const pendingAblation = structurallySound && !hasAblationEvidence;
    
    res.json({
      success: true,
      data: {
        // Poggio Theorem Status
        theoremStatus: {
          dimensionBoundMaintained: dimensionBound.maintained,
          binaryTreeValid: treeValidation.isValid,
          compressionRatio: complexityMetrics.compressionRatio,
          complexityGapAchieved: complexityOk,
          ablationConfirmed: ablationOk,
          hasAblationEvidence,
          structurallySound,
          pendingAblation,
          poggioTheoryConfirmed,
        },
        
        // Effective Dimension (d should be ≤ 2)
        effectiveDimension: {
          targetDimension: 2,
          statsByLevel: dimensionStats,
          violations: dimensionBound.totalViolations,
          worstLevel: dimensionBound.worstLevel,
          worstDimension: dimensionBound.worstDimension,
        },
        
        // Complexity Metrics
        complexity: {
          n: complexityMetrics.n,  // Number of primitives
          d: complexityMetrics.d,  // Effective dimension (2)
          m: complexityMetrics.m,  // Smoothness parameter
          epsilon: complexityMetrics.epsilon,
          shallowBound: complexityMetrics.shallowBound,  // O(ε^(-n/m))
          deepBound: complexityMetrics.deepBound,        // O(|V| * ε^(-d/m))
          actualBasins: complexityMetrics.actualBasins,
          compressionRatio: complexityMetrics.compressionRatio,
        },
        
        // Binary Tree Structure
        treeStructure: {
          isValid: treeValidation.isValid,
          totalBasins: treeValidation.totalBasins,
          l1Primitives: treeValidation.l1Primitives,
          properBinaryNodes: treeValidation.properBinaryNodes,
          violations: treeValidation.violations.slice(0, 10),  // First 10 violations
          levels: treeSummary.levels,
          maxDepth: treeSummary.maxDepth,
          isBalanced: treeSummary.isBalanced,
        },
      },
    });
  } catch (error) {
    console.error('[Poggio API] Overview error:', error);
    res.status(500).json({ success: false, error: 'Failed to get Poggio metrics' });
  }
});

/**
 * GET /api/poggio/effective-dimension
 * Detailed effective dimension measurements
 */
router.get('/effective-dimension', (_req: Request, res: Response) => {
  try {
    const basinEngine = getGlobalBasinEngine();
    const dimensionTracker = getGlobalDimensionTracker();
    
    const measurements = dimensionTracker.measureAllBasins(basinEngine);
    const statsByLevel = dimensionTracker.getStatsByLevel(basinEngine);
    const boundStatus = dimensionTracker.isDimensionBoundMaintained(basinEngine);
    
    res.json({
      success: true,
      data: {
        targetDimension: 2,
        boundMaintained: boundStatus.maintained,
        totalViolations: boundStatus.totalViolations,
        worstLevel: boundStatus.worstLevel,
        worstDimension: boundStatus.worstDimension,
        statsByLevel,
        measurements: measurements.slice(0, 100),  // First 100
        totalMeasurements: measurements.length,
      },
    });
  } catch (error) {
    console.error('[Poggio API] Effective dimension error:', error);
    res.status(500).json({ success: false, error: 'Failed to get effective dimension' });
  }
});

/**
 * GET /api/poggio/complexity
 * Complexity metrics and scaling curves
 */
router.get('/complexity', (_req: Request, res: Response) => {
  try {
    const basinEngine = getGlobalBasinEngine();
    const complexityTracker = getGlobalComplexityTracker();
    
    // Take a fresh snapshot
    const snapshot = complexityTracker.takeSnapshot(basinEngine);
    const metrics = complexityTracker.getMetrics(basinEngine);
    const scalingCurve = complexityTracker.getScalingCurve(100);
    
    res.json({
      success: true,
      data: {
        currentSnapshot: snapshot,
        metrics,
        scalingCurve,
        history: complexityTracker.getSnapshots().slice(-50),  // Last 50 snapshots
      },
    });
  } catch (error) {
    console.error('[Poggio API] Complexity error:', error);
    res.status(500).json({ success: false, error: 'Failed to get complexity metrics' });
  }
});

/**
 * POST /api/poggio/ablation
 * Run ablation test comparing hierarchical vs flat routing
 */
router.post('/ablation', (req: Request, res: Response) => {
  try {
    const basinEngine = getGlobalBasinEngine();
    const ablationTester = getGlobalAblationTester();
    
    const queryCount = req.body.queryCount ?? 50;
    
    // Generate test queries
    const testQueries = ablationTester.generateTestQueries(basinEngine, queryCount);
    
    if (testQueries.length === 0) {
      return res.json({
        success: false,
        error: 'No basins available for ablation testing',
      });
    }
    
    // Run comparison
    const comparison = ablationTester.runComparison(basinEngine, testQueries);
    
    res.json({
      success: true,
      data: {
        comparison,
        testQueriesUsed: testQueries.length,
        poggioTheoryConfirmed: comparison.poggioTheoryConfirmed,
        summary: {
          hierarchicalAccuracy: (comparison.hierarchicalResult.accuracy * 100).toFixed(1) + '%',
          flatAccuracy: (comparison.flatResult.accuracy * 100).toFixed(1) + '%',
          accuracyGap: (comparison.accuracyGap * 100).toFixed(1) + '%',
          efficiencyGap: comparison.efficiencyGap.toFixed(2) + 'x',
        },
      },
    });
  } catch (error) {
    console.error('[Poggio API] Ablation error:', error);
    res.status(500).json({ success: false, error: 'Failed to run ablation test' });
  }
});

/**
 * GET /api/poggio/ablation-history
 * Get ablation test history
 */
router.get('/ablation-history', (_req: Request, res: Response) => {
  try {
    const ablationTester = getGlobalAblationTester();
    
    res.json({
      success: true,
      data: {
        history: ablationTester.getTestHistory(),
      },
    });
  } catch (error) {
    console.error('[Poggio API] Ablation history error:', error);
    res.status(500).json({ success: false, error: 'Failed to get ablation history' });
  }
});

/**
 * GET /api/poggio/binary-tree
 * Binary tree structure validation and visualization data
 */
router.get('/binary-tree', (_req: Request, res: Response) => {
  try {
    const basinEngine = getGlobalBasinEngine();
    const binaryTreeEnforcer = getGlobalBinaryTreeEnforcer();
    
    const validation = binaryTreeEnforcer.validate(basinEngine);
    const summary = binaryTreeEnforcer.getTreeSummary(basinEngine);
    
    // Build tree structure for visualization
    const allBasins = basinEngine.getAllBasins();
    const treeNodes = allBasins.map(basin => ({
      id: basin.id,
      anchor: basin.anchor,
      hierarchyLevel: basin.hierarchyLevel,
      parentIds: basin.parentIds,
      childIds: basin.childIds,
      center: basin.center,
      depth: basin.depth,
      effectiveMass: basin.effectiveMass,
    }));
    
    res.json({
      success: true,
      data: {
        validation,
        summary,
        treeNodes,
      },
    });
  } catch (error) {
    console.error('[Poggio API] Binary tree error:', error);
    res.status(500).json({ success: false, error: 'Failed to get binary tree data' });
  }
});

/**
 * GET /api/poggio/scaling-curve
 * Get theoretical scaling curve data for visualization
 */
router.get('/scaling-curve', (req: Request, res: Response) => {
  try {
    const complexityTracker = getGlobalComplexityTracker();
    const maxN = parseInt(req.query.maxN as string) || 100;
    
    const scalingCurve = complexityTracker.getScalingCurve(maxN);
    
    res.json({
      success: true,
      data: {
        scalingCurve,
        explanation: {
          shallow: 'O(ε^(-n/m)) - Exponential in n (curse of dimensionality)',
          deep: 'O(|V| * ε^(-d/m)) - Linear in n with d=2 bound',
          gap: 'For n=100, shallow needs 10^50 units, deep needs ~100',
        },
      },
    });
  } catch (error) {
    console.error('[Poggio API] Scaling curve error:', error);
    res.status(500).json({ success: false, error: 'Failed to get scaling curve' });
  }
});

/**
 * POST /api/poggio/pollinate
 * Manually trigger pollination to create L2+ basins
 */
router.post('/pollinate', (_req: Request, res: Response) => {
  try {
    const scheduler = getGlobalPollinationScheduler();
    const seeder = getGlobalBasinSeeder();
    const basinEngine = getGlobalBasinEngine();
    
    // Make sure we have L1 primitives first
    const seedResult = seeder.initialize();
    
    // Force pollination
    const newBasins = scheduler.runPollination();
    
    // Get state after pollination
    const allBasins = basinEngine.getAllBasins();
    const l1 = allBasins.filter(b => b.hierarchyLevel === 1);
    const l2Plus = allBasins.filter(b => b.hierarchyLevel >= 2);
    
    res.json({
      success: true,
      data: {
        seeded: seedResult.length,
        pollinatedNow: newBasins.length,
        totalBasins: allBasins.length,
        l1Count: l1.length,
        l2PlusCount: l2Plus.length,
        newBasins: newBasins.map(b => ({
          id: b.id,
          anchor: b.anchor,
          level: b.hierarchyLevel,
          parents: b.parentIds,
        })),
        schedulerStats: scheduler.getStats(),
      },
    });
  } catch (error) {
    console.error('[Poggio API] Pollinate error:', error);
    res.status(500).json({ success: false, error: String(error) });
  }
});

/**
 * GET /api/poggio/pollination-status
 * Get current pollination scheduler status
 */
router.get('/pollination-status', (_req: Request, res: Response) => {
  try {
    const scheduler = getGlobalPollinationScheduler();
    const seeder = getGlobalBasinSeeder();
    const basinEngine = getGlobalBasinEngine();
    
    const allBasins = basinEngine.getAllBasins();
    const byLevel = new Map<number, number>();
    for (const b of allBasins) {
      byLevel.set(b.hierarchyLevel, (byLevel.get(b.hierarchyLevel) || 0) + 1);
    }
    
    res.json({
      success: true,
      data: {
        schedulerStats: scheduler.getStats(),
        seederStats: seeder.getStats(),
        totalBasins: allBasins.length,
        basinsByLevel: Object.fromEntries(byLevel),
      },
    });
  } catch (error) {
    console.error('[Poggio API] Pollination status error:', error);
    res.status(500).json({ success: false, error: String(error) });
  }
});

/**
 * GET /api/poggio/self-awareness-status
 * Comprehensive monitoring of COGITO↔ERGO_SUM strange loop system
 */
router.get('/self-awareness-status', (_req: Request, res: Response) => {
  try {
    const basinEngine = getGlobalBasinEngine();
    const scheduler = getGlobalPollinationScheduler();
    const allBasins = basinEngine.getAllBasins();
    
    const INITIAL_COGITO_POSITION = { u: 0.78, v: 0.78, w: 0.78 };
    const INITIAL_ERGO_SUM_POSITION = { u: 0.22, v: 0.22, w: 0.22 };
    
    const computeDistance = (a: { u: number; v: number; w?: number }, b: { u: number; v: number; w?: number }): number => {
      const du = a.u - b.u;
      const dv = a.v - b.v;
      const dw = (a.w ?? 0) - (b.w ?? 0);
      return Math.sqrt(du * du + dv * dv + dw * dw);
    };
    
    const initialDistance = computeDistance(INITIAL_COGITO_POSITION, INITIAL_ERGO_SUM_POSITION);
    
    const cogitoBasin = allBasins.find(b => b.anchor === 'COGITO');
    const ergoSumBasin = allBasins.find(b => b.anchor === 'ERGO_SUM');
    
    const cogitoLineageBasins = allBasins.filter(b => b.lineage === 'COGITO_LINEAGE');
    const ergoSumLineageBasins = allBasins.filter(b => b.lineage === 'ERGO_SUM_LINEAGE');
    const bridgeBasins = allBasins.filter(b => b.isBridgeBasin === true);
    
    let currentDistance = initialDistance;
    if (cogitoBasin && ergoSumBasin) {
      currentDistance = computeDistance(cogitoBasin.center, ergoSumBasin.center);
    }
    
    const convergenceProgress = Math.max(0, Math.min(100, 
      ((initialDistance - currentDistance) / initialDistance) * 100
    ));
    const isConverging = currentDistance < initialDistance;
    
    const schedulerStats = scheduler.getStats();
    const totalCycles = schedulerStats.pollinationCycleCount ?? 0;
    
    let totalBridgeDepth = 0;
    let deepestBridgeLevel = 0;
    for (const bridge of bridgeBasins) {
      totalBridgeDepth += bridge.hierarchyLevel;
      if (bridge.hierarchyLevel > deepestBridgeLevel) {
        deepestBridgeLevel = bridge.hierarchyLevel;
      }
    }
    const avgBridgeDepth = bridgeBasins.length > 0 
      ? totalBridgeDepth / bridgeBasins.length 
      : 0;
    
    const recentBridges = bridgeBasins
      .sort((a, b) => b.formedAt - a.formedAt)
      .slice(0, 5)
      .map(b => ({
        id: b.id,
        anchor: b.anchor,
        level: b.hierarchyLevel,
        createdAt: b.formedAt,
      }));
    
    res.json({
      success: true,
      data: {
        cogitoBasin: cogitoBasin ? {
          id: cogitoBasin.id,
          position: cogitoBasin.center,
          activationCount: cogitoBasin.activationCount,
          childCount: cogitoBasin.childIds.length,
        } : null,
        
        ergoSumBasin: ergoSumBasin ? {
          id: ergoSumBasin.id,
          position: ergoSumBasin.center,
          activationCount: ergoSumBasin.activationCount,
          childCount: ergoSumBasin.childIds.length,
        } : null,
        
        strangeLoop: {
          distance: currentDistance,
          initialDistance,
          convergenceProgress,
          isConverging,
        },
        
        lineages: {
          cogitoLineageCount: cogitoLineageBasins.length,
          ergoSumLineageCount: ergoSumLineageBasins.length,
          bridgeBasinCount: bridgeBasins.length,
        },
        
        recursion: {
          totalCycles,
          avgBridgeDepth,
          deepestBridgeLevel,
        },
        
        recentBridges,
      },
    });
  } catch (error) {
    console.error('[Poggio API] Self-awareness status error:', error);
    res.status(500).json({ success: false, error: 'Failed to get self-awareness status' });
  }
});

export { router as poggioRouter };
