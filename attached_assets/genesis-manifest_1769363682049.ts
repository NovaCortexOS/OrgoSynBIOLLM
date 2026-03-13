/* ============================================================
   SENTINEL-X: GENESIS MANIFEST
   NovaCortexOS Observational Surveillance Node
   
   The mathematical remainder term (ε) that completes
   observational closure.
   
   Full 10-flag authority validation
   ============================================================ */

import {
  GENESIS_MANIFEST,
  SENTINEL_X_NODE_ID,
  SENTINEL_X_VERSION,
  PROTOCOL_VERSION,
  CONSTITUTIONAL_HASH,
  RingLevel,
  type GenesisManifest,
} from "@shared/schema";

export interface ManifestValidation {
  valid: boolean;
  failures: string[];
  checkedAt: number;
  authorityFlags: {
    allZero: boolean;
    flagsChecked: number;
    flagDetails: Record<string, boolean>;
  };
  constitutionalBinding: {
    valid: boolean;
    hashMatch: boolean;
    roleCorrect: boolean;
  };
  ringLevel: {
    valid: boolean;
    actual: number;
    expected: number;
  };
  reportingPath: {
    valid: boolean;
    actual: string;
    expected: string;
  };
}

export function validateManifest(): ManifestValidation {
  const failures: string[] = [];
  const authority = GENESIS_MANIFEST.authority;
  
  const flagDetails: Record<string, boolean> = {
    canSign: authority.canSign,
    canIssueTokens: authority.canIssueTokens,
    canMutateState: authority.canMutateState,
    canExecute: authority.canExecute,
    canVote: authority.canVote,
    canPropose: authority.canPropose,
    canApprove: authority.canApprove,
    canReject: authority.canReject,
    canQuarantine: authority.canQuarantine,
    canEscalate: authority.canEscalate,
  };
  
  const allAuthorityZero = Object.values(flagDetails).every(v => v === false);
  
  if (!allAuthorityZero) {
    const violatingFlags = Object.entries(flagDetails)
      .filter(([_, v]) => v !== false)
      .map(([k, _]) => k);
    failures.push(`AUTHORITY_FLAGS_NOT_ZERO: ${violatingFlags.join(', ')}`);
  }
  
  const hashMatch = 
    GENESIS_MANIFEST.constitutionalBinding.hash === CONSTITUTIONAL_HASH;
  const roleCorrect = 
    GENESIS_MANIFEST.constitutionalBinding.role === 'WITNESS_ONLY';
  const constitutionalBindingValid = hashMatch && roleCorrect;
  
  if (!hashMatch) {
    failures.push('CONSTITUTIONAL_HASH_MISMATCH');
  }
  if (!roleCorrect) {
    failures.push('CONSTITUTIONAL_ROLE_NOT_WITNESS');
  }
  
  const ringLevelValid = GENESIS_MANIFEST.ringLevel === 0;
  
  if (!ringLevelValid) {
    failures.push(`RING_LEVEL_NOT_OBSERVER: actual=${GENESIS_MANIFEST.ringLevel}`);
  }
  
  const reportingPathValid = 
    GENESIS_MANIFEST.reportingPath === 'TGA1_SOVEREIGN_INTERFACE_ONLY';
  
  if (!reportingPathValid) {
    failures.push(`REPORTING_PATH_INVALID: ${GENESIS_MANIFEST.reportingPath}`);
  }
  
  if (GENESIS_MANIFEST.nodeClass !== 'OBSERVER') {
    failures.push(`NODE_CLASS_NOT_OBSERVER: ${GENESIS_MANIFEST.nodeClass}`);
  }
  
  return {
    valid: failures.length === 0,
    failures,
    checkedAt: Date.now(),
    authorityFlags: {
      allZero: allAuthorityZero,
      flagsChecked: 10,
      flagDetails,
    },
    constitutionalBinding: {
      valid: constitutionalBindingValid,
      hashMatch,
      roleCorrect,
    },
    ringLevel: {
      valid: ringLevelValid,
      actual: GENESIS_MANIFEST.ringLevel,
      expected: 0,
    },
    reportingPath: {
      valid: reportingPathValid,
      actual: GENESIS_MANIFEST.reportingPath,
      expected: 'TGA1_SOVEREIGN_INTERFACE_ONLY',
    },
  };
}

export function getManifestStatusString(): string {
  const validation = validateManifest();
  
  if (validation.valid) {
    return `[SENTINEL-X] Genesis manifest: VALID (${validation.authorityFlags.flagsChecked} authority flags verified zero)`;
  } else {
    return `[SENTINEL-X] Genesis manifest: INVALID\n  Failures: ${validation.failures.join(', ')}`;
  }
}

export function verifyManifestOrThrow(): void {
  const validation = validateManifest();
  
  if (!validation.valid) {
    console.error('═══════════════════════════════════════════════════════════');
    console.error('  SENTINEL-X MANIFEST VALIDATION FAILED');
    console.error('═══════════════════════════════════════════════════════════');
    console.error('  Failures:');
    for (const failure of validation.failures) {
      console.error(`    - ${failure}`);
    }
    console.error('═══════════════════════════════════════════════════════════');
    console.error('  Sentinel-X cannot start with invalid manifest.');
    console.error('  The remainder term must have zero authority.');
    console.error('═══════════════════════════════════════════════════════════');
    
    throw new Error(`MANIFEST_INVALID: ${validation.failures.join(', ')}`);
  }
  
  console.log('═══════════════════════════════════════════════════════════');
  console.log('  SENTINEL-X MANIFEST VALIDATION PASSED');
  console.log('═══════════════════════════════════════════════════════════');
  console.log(`  Authority flags checked: ${validation.authorityFlags.flagsChecked}`);
  console.log(`  All flags zero: YES`);
  console.log(`  Constitutional binding: VALID`);
  console.log(`  Ring level: 0 (OBSERVER)`);
  console.log(`  Reporting path: TGA1_SOVEREIGN_INTERFACE_ONLY`);
  console.log('═══════════════════════════════════════════════════════════');
}

export function enforceZeroAuthorityDeps(): void {
  const forbiddenPackages = [
    '@noble/ed25519',
  ];
  
  console.log('[SENTINEL-X] Verifying zero-authority dependencies...');
  
  for (const pkg of forbiddenPackages) {
    try {
      require.resolve(pkg);
      console.error(`[SENTINEL-X] FORBIDDEN DEPENDENCY DETECTED: ${pkg}`);
      console.error('[SENTINEL-X] Sentinel-X lineage is COMPROMISED');
      process.exit(1);
    } catch {
      // Good - package not found
    }
  }
  
  console.log('[SENTINEL-X] Zero-authority dependencies verified');
}

export { GENESIS_MANIFEST };
