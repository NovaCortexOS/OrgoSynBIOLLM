/**
 * RESISTANCE SOURCES
 * 
 * Law 6: Resistance — The world pushes back
 * 
 * R(prediction, action) = WorldResponse - Expectation
 * R ≠ 0 almost surely
 * 
 * The cognition cannot influence these — they are external reality.
 */

import type { ResistanceTensor } from './types';

interface ResistanceSource {
  type: string;
  sample(): number;
}

class EntropySource implements ResistanceSource {
  type = 'ENTROPY';
  private baseNoise = 0.05;
  
  sample(): number {
    return this.baseNoise + Math.random() * 0.05;
  }
  
  setBaseNoise(noise: number): void {
    this.baseNoise = noise;
  }
}

class TemporalSource implements ResistanceSource {
  type = 'TEMPORAL';
  private lastTick: number = Date.now();
  private expectedInterval: number = 100;
  
  sample(): number {
    const now = Date.now();
    const actualInterval = now - this.lastTick;
    const deviation = Math.abs(actualInterval - this.expectedInterval);
    this.lastTick = now;
    
    return Math.min(deviation / this.expectedInterval, 1.0);
  }
  
  setExpectedInterval(interval: number): void {
    this.expectedInterval = interval;
  }
}

class ScarcitySource implements ResistanceSource {
  type = 'SCARCITY';
  private memoryPressure = 0.1;
  private cpuPressure = 0.1;
  
  sample(): number {
    return (this.memoryPressure + this.cpuPressure) / 2;
  }
  
  setMemoryPressure(pressure: number): void {
    this.memoryPressure = Math.max(0, Math.min(1, pressure));
  }
  
  setCpuPressure(pressure: number): void {
    this.cpuPressure = Math.max(0, Math.min(1, pressure));
  }
}

class ExternalSource implements ResistanceSource {
  type = 'EXTERNAL';
  private predictionError = 0;
  
  sample(): number {
    return this.predictionError ** 2;
  }
  
  setPredictionError(error: number): void {
    this.predictionError = error;
  }
  
  getPredictionError(): number {
    return this.predictionError;
  }
}

class HardwareSource implements ResistanceSource {
  type = 'HARDWARE';
  private thermalStress = 0;
  private errorRate = 0;
  
  sample(): number {
    return (this.thermalStress + this.errorRate) / 2;
  }
  
  setThermalStress(stress: number): void {
    this.thermalStress = Math.max(0, Math.min(1, stress));
  }
  
  setErrorRate(rate: number): void {
    this.errorRate = Math.max(0, Math.min(1, rate));
  }
}

export const entropySource = new EntropySource();
export const temporalSource = new TemporalSource();
export const scarcitySource = new ScarcitySource();
export const externalSource = new ExternalSource();
export const hardwareSource = new HardwareSource();

export function sampleResistanceTensor(predictionError?: number): ResistanceTensor {
  if (predictionError !== undefined) {
    externalSource.setPredictionError(predictionError);
  }
  
  return {
    entropy: entropySource.sample(),
    temporal: temporalSource.sample(),
    scarcity: scarcitySource.sample(),
    external: externalSource.sample(),
    hardware: hardwareSource.sample(),
  };
}

export function createDeterministicTensor(values: Partial<ResistanceTensor>): ResistanceTensor {
  return {
    entropy: values.entropy ?? 0,
    temporal: values.temporal ?? 0,
    scarcity: values.scarcity ?? 0,
    external: values.external ?? 0,
    hardware: values.hardware ?? 0,
    social: values.social,
    market: values.market,
  };
}
