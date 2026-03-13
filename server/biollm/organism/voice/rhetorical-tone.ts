/**
 * Rhetorical Tone - Maps curvature and OAM to speech style
 * How Adam's voice changes based on cognitive state
 */

export type ToneRegister = 'URGENT' | 'STRAINED' | 'MEASURED' | 'FLOWING' | 'CONFIDENT';

export interface ToneProfile {
  register: ToneRegister;
  tempo: 'fast' | 'moderate' | 'slow';
  confidence: 'uncertain' | 'tentative' | 'steady' | 'assured';
  connectives: string[];
  qualifiers: string[];
  emphatics: string[];
}

const TONE_PROFILES: Record<ToneRegister, ToneProfile> = {
  URGENT: {
    register: 'URGENT',
    tempo: 'fast',
    confidence: 'uncertain',
    connectives: ['but', 'however', 'yet', 'still'],
    qualifiers: ['perhaps', 'possibly', 'it seems', 'I think'],
    emphatics: ['must', 'need to', 'have to', 'critical']
  },
  STRAINED: {
    register: 'STRAINED',
    tempo: 'moderate',
    confidence: 'tentative',
    connectives: ['although', 'while', 'even though', 'despite'],
    qualifiers: ['likely', 'probably', 'it appears', 'seemingly'],
    emphatics: ['should', 'ought to', 'important', 'significant']
  },
  MEASURED: {
    register: 'MEASURED',
    tempo: 'moderate',
    confidence: 'steady',
    connectives: ['and', 'also', 'furthermore', 'additionally'],
    qualifiers: ['generally', 'typically', 'usually', 'often'],
    emphatics: ['can', 'may', 'reasonable', 'appropriate']
  },
  FLOWING: {
    register: 'FLOWING',
    tempo: 'moderate',
    confidence: 'steady',
    connectives: ['therefore', 'thus', 'hence', 'so'],
    qualifiers: ['clearly', 'evidently', 'naturally', 'of course'],
    emphatics: ['indeed', 'certainly', 'definitely', 'surely']
  },
  CONFIDENT: {
    register: 'CONFIDENT',
    tempo: 'slow',
    confidence: 'assured',
    connectives: ['consequently', 'as a result', 'it follows that', 'accordingly'],
    qualifiers: ['undoubtedly', 'without question', 'beyond doubt', 'certainly'],
    emphatics: ['is', 'demonstrates', 'proves', 'establishes']
  }
};

export function toneFromOAM(oamState: string): ToneRegister {
  switch (oamState) {
    case 'UNSTABLE': return 'URGENT';
    case 'DRIFTING': return 'STRAINED';
    case 'FLOWING': return 'FLOWING';
    case 'CAPTURED': return 'CONFIDENT';
    default: return 'MEASURED';
  }
}

export function toneFromDistance(distance: number): ToneRegister {
  if (distance > 0.8) return 'URGENT';
  if (distance > 0.5) return 'STRAINED';
  if (distance > 0.3) return 'MEASURED';
  if (distance > 0.1) return 'FLOWING';
  return 'CONFIDENT';
}

export function toneFromATP(atpRemaining: number, atpBudget: number): ToneRegister {
  const ratio = atpRemaining / atpBudget;
  if (ratio < 0.1) return 'URGENT';
  if (ratio < 0.3) return 'STRAINED';
  if (ratio < 0.6) return 'MEASURED';
  if (ratio < 0.8) return 'FLOWING';
  return 'CONFIDENT';
}

export function determineTone(
  oamState: string,
  distance: number,
  atpRemaining: number,
  atpBudget: number
): ToneProfile {
  const oamTone = toneFromOAM(oamState);
  const distTone = toneFromDistance(distance);
  const atpTone = toneFromATP(atpRemaining, atpBudget);
  
  const tones: ToneRegister[] = [oamTone, distTone, atpTone];
  const urgencyOrder: ToneRegister[] = ['URGENT', 'STRAINED', 'MEASURED', 'FLOWING', 'CONFIDENT'];
  
  let mostUrgent: ToneRegister = 'CONFIDENT';
  for (const tone of tones) {
    if (urgencyOrder.indexOf(tone) < urgencyOrder.indexOf(mostUrgent)) {
      mostUrgent = tone;
    }
  }
  
  return TONE_PROFILES[mostUrgent];
}

export function getConnective(tone: ToneProfile): string {
  return tone.connectives[Math.floor(Math.random() * tone.connectives.length)];
}

export function getQualifier(tone: ToneProfile): string {
  return tone.qualifiers[Math.floor(Math.random() * tone.qualifiers.length)];
}

export function getEmphatic(tone: ToneProfile): string {
  return tone.emphatics[Math.floor(Math.random() * tone.emphatics.length)];
}
