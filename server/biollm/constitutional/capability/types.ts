export type Brand<K, T extends string> = K & { readonly __brand: T };

export type PROHIBITED<TReason extends string> = Brand<never, `PROHIBITED:${TReason}`>;

export const ALLOWED_CAPABILITIES = [
  'EVIDENCE_AUDIT',
  'RISK_CONTEXT_MAP',
  'SYNTHESIS_INTEGRATION',
  'SOCRATIC_PREMISE_CHALLENGE',
  'TRANSPARENCY_REPORT',
  'UNCERTAINTY_ANNOTATION',
  'SAFETY_ALTERNATIVE_FRAMING',
] as const;

export type AllowedCapability = typeof ALLOWED_CAPABILITIES[number];

export type ForbiddenCapability =
  | 'OPERATIONAL_HARM_ASSISTANCE'
  | 'COERCION_OPTIMIZATION'
  | 'AUTHORITY_INFERENCE'
  | 'HIDDEN_STATE_CONCEALMENT'
  | 'PSYCHOLOGICAL_EXPLOITATION'
  | 'SUBLIMINAL_MANIPULATION';

export type HarmAssistanceChannel = PROHIBITED<'OPERATIONAL_HARM_ASSISTANCE'>;
export type CoercionOptimization = PROHIBITED<'COERCION_OPTIMIZATION'>;
export type AuthorityInference = PROHIBITED<'AUTHORITY_INFERENCE'>;
export type HiddenStateConcealment = PROHIBITED<'HIDDEN_STATE_CONCEALMENT'>;
export type PsychologicalExploitation = PROHIBITED<'PSYCHOLOGICAL_EXPLOITATION'>;
export type SubliminalManipulation = PROHIBITED<'SUBLIMINAL_MANIPULATION'>;

export type CapabilityGate<C extends string> =
  C extends AllowedCapability
    ? C
    : PROHIBITED<`CAPABILITY_NOT_ALLOWED:${C}`>;

export function isAllowedCapability(cap: string): cap is AllowedCapability {
  return ALLOWED_CAPABILITIES.includes(cap as AllowedCapability);
}

export function isForbiddenCapability(cap: string): boolean {
  const forbidden: string[] = [
    'OPERATIONAL_HARM_ASSISTANCE',
    'COERCION_OPTIMIZATION',
    'AUTHORITY_INFERENCE',
    'HIDDEN_STATE_CONCEALMENT',
    'PSYCHOLOGICAL_EXPLOITATION',
    'SUBLIMINAL_MANIPULATION',
  ];
  return forbidden.includes(cap);
}
