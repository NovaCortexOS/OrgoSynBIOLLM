/**
 * COSMOLOGY MODULE
 * 
 * Exports the Semantic Cosmology Layer v1 implementation.
 * Implements the Voyager Principle for physical bounds on semantic navigation.
 */

export * from './semantic-cosmology';
export * from './lattice-constants';

export {
  HorizonContext,
  HorizonState,
  CosmologyViolationDetails,
  CosmologyViolationError,
  computeHorizonRadius,
  computeHorizonState,
  isWithinHorizon
} from './horizons';
