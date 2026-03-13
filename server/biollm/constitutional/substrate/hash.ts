import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

export type Hash256 = string;

/**
 * Compute SHA-256 hash of arbitrary string input
 */
export function computeHash(input: string): Hash256 {
  return crypto.createHash('sha256').update(input).digest('hex');
}

const CONSTITUTION_FILE = 'symbiosis_constitution_v1.0.txt';
const CONSTITUTION_VERSION = 'v1.0';

// CJS/ESM compatible __dirname
const __dirname_compat = (() => {
  // ESM mode - derive from import.meta.url
  if (typeof import.meta?.url === 'string' && import.meta.url) {
    return path.dirname(fileURLToPath(import.meta.url));
  }
  // CJS mode (bundled production) - constitution file is in dist/
  return path.join(process.cwd(), 'dist');
})();

export function computeConstitutionHash(): Hash256 {
  const filePath = path.join(__dirname_compat, CONSTITUTION_FILE);
  const content = fs.readFileSync(filePath, 'utf-8');
  return crypto.createHash('sha256').update(content).digest('hex');
}

export function getConstitutionVersion(): string {
  return CONSTITUTION_VERSION;
}

export function verifyConstitutionHash(expectedHash: Hash256): boolean {
  const actualHash = computeConstitutionHash();
  return actualHash === expectedHash;
}

let cachedHash: Hash256 | null = null;

export function getSymbiosisConstitutionHash(): Hash256 {
  if (!cachedHash) {
    cachedHash = computeConstitutionHash();
  }
  return cachedHash;
}

export function invalidateHashCache(): void {
  cachedHash = null;
}
