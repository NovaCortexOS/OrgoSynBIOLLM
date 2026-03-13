export type CognitionPrecludedCode =
  | 'MANIFEST_SIGNATURE_INVALID'
  | 'SYMBIOSIS_FIELD_MISSING'
  | 'SYMBIOSIS_HASH_MISMATCH'
  | 'SYMBIOSIS_EMBEDMENT_INVALID'
  | 'SYMBIOSIS_INHERITANCE_NOT_MANDATORY'
  | 'SYMBIOSIS_MUTABILITY_INVALID'
  | 'SYMBIOSIS_VIOLATION_RESPONSE_INVALID'
  | 'CONSTITUTIONAL_PHYSICS_VIOLATION'
  | 'WORM_RECORD_MISSING'
  | 'WORM_HASH_MISMATCH';

export class CognitionPrecludedError extends Error {
  public readonly code: CognitionPrecludedCode;

  constructor(code: CognitionPrecludedCode, message: string) {
    super(message);
    this.name = 'CognitionPrecludedError';
    this.code = code;
  }
}

export function halt(code: CognitionPrecludedCode, message: string): never {
  console.error(`[HALT] COGNITION_PRECLUDED: ${code} - ${message}`);
  throw new CognitionPrecludedError(code, message);
}
