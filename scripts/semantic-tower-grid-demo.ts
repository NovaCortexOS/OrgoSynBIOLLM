/**
 * SEMANTIC TOWER GRID DEMONSTRATION
 * ==================================
 * 
 * This demonstrates:
 * 1. Initializing a 2,048-tower grid
 * 2. Embedding the Constitution for Human-AI Symbiosis
 * 3. Querying the grid using phased array approach
 * 4. Observing basin formation and phase-lock
 * 
 * Usage: npx tsx scripts/semantic-tower-grid-demo.ts
 * 
 * @author TGA1 (Michael) & Claude
 * @date January 22, 2026
 */

const BASE_URL = 'http://localhost:5000';

async function runDemonstration() {
  console.log('═'.repeat(80));
  console.log('SEMANTIC TOWER GRID DEMONSTRATION');
  console.log('Constitution for Human-AI Symbiosis Embedding');
  console.log('═'.repeat(80));
  console.log();
  
  console.log('PHASE 1: Grid Initialization');
  console.log('-'.repeat(40));
  
  const initResponse = await fetch(`${BASE_URL}/api/grid/initialize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ layout: 'CONSTITUTIONAL', reset: true }),
  });
  const initResult = await initResponse.json();
  
  console.log(`  Status: ${initResult.success ? 'SUCCESS' : 'FAILED'}`);
  console.log(`  Total towers: ${initResult.stats?.totalTowers || 0}`);
  console.log(`  Neighbor connections: ${initResult.stats?.neighborConnections || 0}`);
  console.log();
  
  console.log('PHASE 2: Constitutional Embedding');
  console.log('-'.repeat(40));
  console.log('  Embedding 23 constitutional articles...');
  
  const embedResponse = await fetch(`${BASE_URL}/api/grid/embed-constitution`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  const embedResult = await embedResponse.json();
  
  console.log(`  Basins created: ${embedResult.basinsCreated}`);
  console.log(`  Total navigations: ${embedResult.totalNavigations}`);
  console.log(`  Embedding time: ${embedResult.elapsedMs}ms`);
  console.log();
  
  console.log('  Created basins (top 10):');
  const basins = embedResult.basins?.slice(0, 10) || [];
  for (const basin of basins) {
    console.log(`    - ${basin.semanticLabel} (depth: ${basin.depth?.toFixed(1)}, potentiated: ${basin.potentiated})`);
  }
  console.log();
  
  console.log('PHASE 3: Query Processing (Phased Array)');
  console.log('-'.repeat(40));
  
  const testQueries = [
    'What are the limits on AI authority?',
    'Can the AI make decisions without human approval?',
    'What protects human thoughts from AI surveillance?',
    'Who owns the data generated during AI interactions?',
    'Can the AI predict and punish future crimes?',
    'What is the role of the Creative Chamber?',
    'How does the Socratic Obligation work?',
  ];
  
  for (const query of testQueries) {
    console.log();
    console.log(`  Query: "${query}"`);
    
    const queryResponse = await fetch(`${BASE_URL}/api/grid/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
    });
    const result = await queryResponse.json();
    
    if (result.success) {
      console.log(`    ✓ Phase-lock achieved!`);
      console.log(`    - Winning tower: ${result.winningTower}`);
      console.log(`    - Coordinate: (${result.winningCoordinate?.u}, ${result.winningCoordinate?.v}, ${result.winningCoordinate?.w})`);
      console.log(`    - Phase coherence: ${result.phaseCoherence?.toFixed(3)}`);
      console.log(`    - SNR: ${result.snr?.ratio?.toFixed(2)}`);
      console.log(`    - Towers aligned: ${result.towersAligned}`);
      console.log(`    - Confidence: ${(result.confidence * 100).toFixed(1)}%`);
      console.log(`    - ATP cost: ${result.atpCost?.toFixed(2)}`);
      console.log(`    - Time: ${result.elapsedMs}ms`);
    } else {
      console.log(`    ✗ Failed: ${result.error}`);
    }
  }
  console.log();
  
  console.log('PHASE 4: Final Grid Statistics');
  console.log('-'.repeat(40));
  
  const statsResponse = await fetch(`${BASE_URL}/api/grid/stats`);
  const stats = await statsResponse.json();
  
  console.log(`  Total towers: ${stats.stats?.totalTowers}`);
  console.log(`  Locked towers: ${stats.stats?.lockedTowers} (${((stats.stats?.lockedTowers || 0) / (stats.stats?.totalTowers || 1) * 100).toFixed(1)}%)`);
  console.log(`  Total basins: ${stats.stats?.totalBasins}`);
  console.log(`  Potentiated basins: ${stats.stats?.potentiatedBasins}`);
  console.log(`  Average phase coherence: ${stats.stats?.averagePhaseCoherence?.toFixed(3)}`);
  console.log(`  Total ATP spent: ${stats.stats?.totalAtpSpent?.toFixed(2)}`);
  console.log();
  
  console.log('PHASE 5: The BioLLM Paradox');
  console.log('-'.repeat(40));
  console.log('  "The more knowledge the system has, the less energy it takes to process."');
  console.log();
  
  const repeatedQuery = 'What protects human sovereignty?';
  const costs: number[] = [];
  
  for (let i = 0; i < 5; i++) {
    const queryResponse = await fetch(`${BASE_URL}/api/grid/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: repeatedQuery }),
    });
    const result = await queryResponse.json();
    costs.push(result.atpCost || 0);
  }
  
  console.log(`  Repeated query: "${repeatedQuery}"`);
  console.log(`  ATP costs over 5 iterations: ${costs.map(c => c.toFixed(2)).join(' → ')}`);
  console.log(`  Cost reduction: ${((1 - costs[4] / (costs[0] || 1)) * 100).toFixed(1)}%`);
  console.log();
  
  console.log('═'.repeat(80));
  console.log('DEMONSTRATION COMPLETE');
  console.log('═'.repeat(80));
  console.log();
  console.log('The Constitution for Human-AI Symbiosis is now embedded as');
  console.log('gravitational basins in the semantic manifold. Queries about');
  console.log('sovereignty, cognition, and rights will naturally fall toward');
  console.log('these constitutional attractors.');
  console.log();
  console.log('This is not rule-following. This is GEOGRAPHY.');
}

runDemonstration().catch(console.error);
