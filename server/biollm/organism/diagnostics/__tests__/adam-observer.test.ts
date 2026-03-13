import { describe, it, expect } from 'vitest';
import { 
  observeNavigation, 
  runDiagnosticSuite,
  CONCEPT_ANCHORS 
} from '../adam-observer';

describe('AdamObserver', () => {
  describe('observeNavigation', () => {
    it('navigates from neutral to truth', () => {
      const observation = observeNavigation('neutral', 'truth');
      console.log(observation.pathVisualization);
      
      expect(observation.steps.length).toBeGreaterThan(0);
      expect(observation.result.statesExplored).toBeGreaterThan(0);
    });

    it('navigates from ignorance to knowledge', () => {
      const observation = observeNavigation('ignorance', 'knowledge');
      console.log(observation.pathVisualization);
      
      expect(observation.steps.length).toBeGreaterThan(0);
    });

    it('navigates from chaos to order', () => {
      const observation = observeNavigation('chaos', 'order');
      console.log(observation.pathVisualization);
      
      expect(observation.steps.length).toBeGreaterThan(0);
    });

    it('navigates from falsehood to truth', () => {
      const observation = observeNavigation('falsehood', 'truth');
      console.log(observation.pathVisualization);
      
      expect(observation.steps.length).toBeGreaterThan(0);
    });

    it('shows path when successful', () => {
      const observation = observeNavigation('hypothesis', 'conclusion');
      console.log(observation.pathVisualization);
      
      if (observation.result.success) {
        expect(observation.result.solution).not.toBeNull();
        expect(observation.result.solution!.length).toBeGreaterThan(0);
      }
      expect(observation.result.statesExplored).toBeGreaterThan(0);
    });
  });

  describe('runDiagnosticSuite', () => {
    it('runs full diagnostic and prints results', () => {
      const results = runDiagnosticSuite();
      console.log('\n=== ADAM DIAGNOSTIC SUITE ===\n');
      console.log(results.join('\n'));
      
      expect(results.length).toBeGreaterThan(0);
    });
  });

  describe('CONCEPT_ANCHORS', () => {
    it('has predefined concepts', () => {
      expect(CONCEPT_ANCHORS['truth']).toBeDefined();
      expect(CONCEPT_ANCHORS['knowledge']).toBeDefined();
      expect(CONCEPT_ANCHORS['governance']).toBeDefined();
    });
  });
});
