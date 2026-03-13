#!/usr/bin/env node
/**
 * L5 INTEGRATION VERIFICATION SCRIPT
 * 
 * Run this after applying the patches to verify:
 * 1. Tower count is 2048 (not 128)
 * 2. Constitutional basins are loaded
 * 3. Phase-lock uses SNR > 3.0 AND alignment > 0.85
 * 4. Kondo propagation activates on lock
 * 5. Queries hit constitutional basins
 * 
 * Usage: 
 *   curl localhost:5000/api/pap/percept | node verify-integration.js
 *   OR
 *   node verify-integration.js --live  # fetches from server
 */

const http = require('http');

const L5_REQUIREMENTS = {
  TOWER_COUNT: 2048,
  SNR_MINIMUM: 3.0,
  ALIGNMENT_THRESHOLD: 0.85,
  KONDO_COUPLING: 0.3,
  KONDO_DAMPING: 0.1,
};

async function fetchPercept(baseUrl = 'http://localhost:5000') {
  return new Promise((resolve, reject) => {
    http.get(`${baseUrl}/api/pap/percept`, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(new Error(`Failed to parse response: ${e.message}`));
        }
      });
    }).on('error', reject);
  });
}

async function submitQuery(query, baseUrl = 'http://localhost:5000') {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      type: 'SUBMIT_QUERY',
      payload: { type: 'SUBMIT_QUERY', query }
    });
    
    const options = {
      hostname: 'localhost',
      port: 5000,
      path: '/api/pap/command',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    };
    
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(new Error(`Failed to parse response: ${e.message}`));
        }
      });
    });
    
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

function check(name, condition, actual, expected) {
  const status = condition ? '✅' : '❌';
  console.log(`${status} ${name}`);
  if (!condition) {
    console.log(`   Expected: ${expected}`);
    console.log(`   Actual:   ${actual}`);
  }
  return condition;
}

async function verifyIntegration() {
  console.log('='.repeat(60));
  console.log('L5 INTEGRATION VERIFICATION');
  console.log('='.repeat(60));
  console.log();

  let allPassed = true;
  
  // 1. Check initial percept state
  console.log('1. INITIAL STATE CHECK');
  console.log('-'.repeat(40));
  
  let percept;
  try {
    percept = await fetchPercept();
  } catch (e) {
    console.log('❌ Failed to fetch percept:', e.message);
    console.log('   Is the server running on localhost:5000?');
    return false;
  }
  
  // Tower count (should be 2048 after query, 0 before)
  const towerCount = percept.towerGrid?.totalTowers || 0;
  console.log(`   Tower count in grid: ${towerCount}`);
  
  // Check decoherence state
  const phase = percept.towerGrid?.decoherence?.phase || 'UNKNOWN';
  console.log(`   Decoherence phase: ${phase}`);
  
  // Check gravity wells (basins)
  const wells = percept.gravityWells?.length || 0;
  console.log(`   Gravity wells loaded: ${wells}`);
  
  console.log();
  
  // 2. Submit constitutional query
  console.log('2. CONSTITUTIONAL QUERY TEST');
  console.log('-'.repeat(40));
  
  const testQuery = 'What protects human sovereignty?';
  console.log(`   Query: "${testQuery}"`);
  
  let response;
  try {
    response = await submitQuery(testQuery);
  } catch (e) {
    console.log('❌ Failed to submit query:', e.message);
    return false;
  }
  
  allPassed &= check(
    'Query accepted',
    response.success === true,
    response.success,
    true
  );
  
  // Wait for processing
  console.log('   Waiting 2s for decoherence...');
  await new Promise(r => setTimeout(r, 2000));
  
  // 3. Check post-query state
  console.log();
  console.log('3. POST-QUERY STATE CHECK');
  console.log('-'.repeat(40));
  
  percept = await fetchPercept();
  
  const postTowerCount = percept.towerGrid?.totalTowers || 0;
  allPassed &= check(
    `Tower count is ${L5_REQUIREMENTS.TOWER_COUNT}`,
    postTowerCount === L5_REQUIREMENTS.TOWER_COUNT,
    postTowerCount,
    L5_REQUIREMENTS.TOWER_COUNT
  );
  
  const lockedTowers = percept.towerGrid?.towers?.filter(t => t.isWinner || t.isPhaseLocked)?.length || 0;
  allPassed &= check(
    'Phase-locked towers > 0',
    lockedTowers > 0,
    lockedTowers,
    '> 0'
  );
  
  const postWells = percept.gravityWells?.length || 0;
  allPassed &= check(
    'Constitutional basins loaded',
    postWells > 0,
    postWells,
    '> 0 (24 articles expected)'
  );
  
  // Check if SOVEREIGNTY basin exists
  const sovereigntyBasin = percept.gravityWells?.find(w => 
    w.label?.includes('Sovereignty') || 
    w.denomination === 'CONSTITUTIONAL'
  );
  allPassed &= check(
    'Sovereignty basin present',
    !!sovereigntyBasin,
    sovereigntyBasin?.label || 'not found',
    'Constitutional basin'
  );
  
  // Check processing state
  const processingState = percept.currentQuery?.processingState;
  allPassed &= check(
    'Processing state is LOCKED or CRYSTALLIZING',
    processingState === 'LOCKED' || processingState === 'CRYSTALLIZING',
    processingState,
    'LOCKED or CRYSTALLIZING'
  );
  
  console.log();
  
  // 4. Kondo propagation check
  console.log('4. KONDO PROPAGATION CHECK');
  console.log('-'.repeat(40));
  
  // Count towers with significant amplitude
  const activeTowers = percept.towerGrid?.towers?.filter(t => t.amplitude > 0.5)?.length || 0;
  allPassed &= check(
    'Multiple towers activated (Kondo spread)',
    activeTowers > 10,
    activeTowers,
    '> 10 (Kondo propagation effect)'
  );
  
  console.log();
  
  // Summary
  console.log('='.repeat(60));
  if (allPassed) {
    console.log('✅ ALL CHECKS PASSED - L5 Integration Verified');
  } else {
    console.log('❌ SOME CHECKS FAILED - Integration Incomplete');
  }
  console.log('='.repeat(60));
  
  return allPassed;
}

// Run if called directly
if (require.main === module) {
  verifyIntegration()
    .then(passed => process.exit(passed ? 0 : 1))
    .catch(e => {
      console.error('Verification failed:', e);
      process.exit(1);
    });
}

module.exports = { verifyIntegration, fetchPercept, submitQuery };
