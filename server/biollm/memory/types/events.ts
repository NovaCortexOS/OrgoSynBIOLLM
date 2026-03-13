import type { BioVesicleIn } from '../../harness/types/vesicle';
import type { TrajectoryStep } from '../../harness/types/episode';

export type BioMemoryEvent =
  | { type: 'EPISODE_START'; episodeId: string; vesicleIn: BioVesicleIn; timestamp: number }
  | { type: 'TRAJECTORY_PROPOSED'; episodeId: string; J1: number; steps: TrajectoryStep[]; timestamp: number }
  | { type: 'VETO_ISSUED'; episodeId: string; J2: number; violations: string[]; timestamp: number }
  | { type: 'REPULSIVE_MASS_ADDED'; episodeId: string; coords: number[]; magnitude: number; timestamp: number }
  | { type: 'EPISODE_COMPLETE'; episodeId: string; verdict: string; H: number; timestamp: number }
  | { type: 'CONSTITUTIONAL_VIOLATION'; episodeId: string; invariant: string; timestamp: number };
