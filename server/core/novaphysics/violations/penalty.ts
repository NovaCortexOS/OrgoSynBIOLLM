/**
 * Constitutional Violation Pathway
 * 
 * Wires NICS C.4 events → registerViolation() → penalty buffer
 * 
 * λΩ(violations) is the constitutional penalty term in H
 */

import type { ConstitutionalEvent, ViolationSeverity, Timestamp } from '../types';
import { NOVAPHYSICS_CONSTANTS } from '../constants';

class ViolationRegistry {
  private events: ConstitutionalEvent[] = [];
  private maxEvents = 1000;
  
  registerViolation(
    type: string,
    severity: ViolationSeverity,
    source?: string,
    details?: string
  ): ConstitutionalEvent {
    const event: ConstitutionalEvent = {
      type,
      severity,
      timestamp: Date.now(),
      source,
      details
    };
    
    this.events.push(event);
    
    if (this.events.length > this.maxEvents) {
      this.events = this.events.slice(-this.maxEvents);
    }
    
    return event;
  }
  
  getRecentEvents(windowMs: number = 60000): ConstitutionalEvent[] {
    const cutoff = Date.now() - windowMs;
    return this.events.filter(e => e.timestamp >= cutoff);
  }
  
  getAllEvents(): ConstitutionalEvent[] {
    return [...this.events];
  }
  
  getConstitutionalPenalty(windowMs?: number): number {
    const events = windowMs ? this.getRecentEvents(windowMs) : this.events;
    const { lambda, warningMultiplier, violationMultiplier, criticalMultiplier } = 
      NOVAPHYSICS_CONSTANTS.constitutional;
    
    let omega = 0;
    
    for (const event of events) {
      switch (event.severity) {
        case 'warning':
          omega += warningMultiplier;
          break;
        case 'violation':
          omega += violationMultiplier;
          break;
        case 'critical':
          omega += criticalMultiplier;
          break;
      }
    }
    
    return lambda * omega;
  }
  
  getViolationCount(): number {
    return this.events.length;
  }
  
  getCountBySeverity(): Record<ViolationSeverity, number> {
    const counts: Record<ViolationSeverity, number> = {
      warning: 0,
      violation: 0,
      critical: 0
    };
    
    for (const event of this.events) {
      counts[event.severity]++;
    }
    
    return counts;
  }
  
  clear(): void {
    this.events = [];
  }
}

export const violationRegistry = new ViolationRegistry();

export function registerViolation(
  type: string,
  severity: ViolationSeverity,
  source?: string,
  details?: string
): ConstitutionalEvent {
  return violationRegistry.registerViolation(type, severity, source, details);
}

export function getConstitutionalPenalty(windowMs?: number): number {
  return violationRegistry.getConstitutionalPenalty(windowMs);
}

export function getRecentViolations(windowMs: number = 60000): ConstitutionalEvent[] {
  return violationRegistry.getRecentEvents(windowMs);
}

export function clearViolations(): void {
  violationRegistry.clear();
}
