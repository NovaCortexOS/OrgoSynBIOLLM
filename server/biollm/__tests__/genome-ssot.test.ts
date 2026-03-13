/**
 * SSOT Drift Prevention Tests
 * 
 * These tests prevent definition drift by asserting canonical imports/patterns
 * are used throughout the codebase. They fail if duplicate definitions sneak back in.
 */

import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

const BIOLLM_ROOT = path.resolve(__dirname, '..');

function readFileContent(relativePath: string): string {
  const fullPath = path.join(BIOLLM_ROOT, relativePath);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`File not found: ${fullPath}`);
  }
  return fs.readFileSync(fullPath, 'utf-8');
}

describe('Genome SSOT Drift Prevention', () => {
  describe('Codon Table', () => {
    it('CODON_TABLE is exported from organism/genome/codon-table.ts', () => {
      const content = readFileContent('organism/genome/codon-table.ts');
      expect(content).toContain('export const CODON_TABLE');
    });

    it('translation/index.ts derives codon map from CODON_TABLE', () => {
      const content = readFileContent('organism/translation/index.ts');
      expect(content).toContain("from '../genome/codon-table'");
      expect(content).toMatch(/CODON_TABLE\.map\(/);
      expect(content).not.toMatch(/const CODON_MAP.*=.*\{[^}]*AAA/);
    });
  });

  describe('ChromosomeId Enum', () => {
    it('ChromosomeId is exported from organism/genome/chromosome-map.ts', () => {
      const content = readFileContent('organism/genome/chromosome-map.ts');
      expect(content).toContain('export enum ChromosomeId');
    });

    it('telemetry/types.ts imports ChromosomeId from chromosome-map.ts', () => {
      const content = readFileContent('telemetry/types.ts');
      expect(content).toContain("import { ChromosomeId } from '../organism/genome/chromosome-map'");
      expect(content).not.toMatch(/type ChromosomeId\s*=/);
    });

    it('ChromosomeId uses CHR_ prefix naming convention', () => {
      const content = readFileContent('organism/genome/chromosome-map.ts');
      expect(content).toContain("CHR_COGNITION = 'CHR1'");
      expect(content).toContain("CHR_TEMPORAL = 'CHR11'");
    });
  });

  describe('OperationType Disambiguation', () => {
    it('gene.ts OperationType is for gene computation operations', () => {
      const content = readFileContent('core/gene.ts');
      expect(content).toContain('export enum OperationType');
      expect(content).toContain('LINEAR');
      expect(content).toContain('SIGMOID');
    });

    it('atp/manager.ts uses AtpOperationType for metabolic operations', () => {
      const content = readFileContent('csn2/atp/manager.ts');
      expect(content).toContain('export enum AtpOperationType');
      expect(content).toContain('READ_STATE');
      expect(content).toContain('INFERENCE');
      expect(content).not.toMatch(/^export enum OperationType/m);
    });

    it('AtpOperationType has @domain atp_budget annotation', () => {
      const content = readFileContent('csn2/atp/manager.ts');
      expect(content).toContain('@domain atp_budget');
    });
  });

  describe('Domain Annotations', () => {
    it('core/chromosome.ts has @domain neuron_level annotation', () => {
      const content = readFileContent('core/chromosome.ts');
      expect(content).toContain('@domain neuron_level');
    });

    it('organism/genome/chromosome-map.ts has @domain organism_level annotation', () => {
      const content = readFileContent('organism/genome/chromosome-map.ts');
      expect(content).toContain('@domain organism_level');
    });
  });

  describe('No Duplicate Definitions', () => {
    it('no type ChromosomeId = union in telemetry files', () => {
      const content = readFileContent('telemetry/types.ts');
      expect(content).not.toMatch(/type\s+ChromosomeId\s*=\s*['"][^'"]+['"]\s*\|/);
    });

    it('no inline codon maps outside codon-table.ts', () => {
      const translationContent = readFileContent('organism/translation/index.ts');
      const hasInlineCodonDef = /['"]AAA['"]\s*:\s*['"]K['"]/.test(translationContent);
      expect(hasInlineCodonDef).toBe(false);
    });
  });
});
