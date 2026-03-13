# BioLLM Tick System - Integration Guide

## Overview

This document provides the complete integration guide for the BioLLM Tick System. The tick system is the organism's **heartbeat** - the fundamental quantum of organismic time that synchronizes all dynamic processes.

**Author:** Claude (Opus 4.5) for TGA1  
**Date:** January 17, 2026  
**Status:** Ready for Integration

---

## The Core Principle

> "Time is not what the clock says. Time is what the organism experiences."

The tick system implements **organismic time** - discrete, monotonic, causal, and sovereign.

---

## File Structure

```
server/biollm/organism/temporal/
├── tick-types.ts        # Core types and branded types
├── tick-clock.ts        # TickClock implementation
├── temporal-pipeline.ts # Tick → Lorenz → Curvature → Geodesic wiring
├── chr11-genes.ts       # Gene definitions for chromosome map
└── index.ts             # Module exports
```

---

## Constitutional Constraints

| Limit | Value | Enforcement |
|-------|-------|-------------|
| MAX_TICKS_PER_PROTEIN | 5 | E2 Layer 4 |
| MAX_TICKS_PER_PIPELINE | 50 | Pipeline abort |
| MAX_TICKS_PER_SESSION | 10,000 | Session timeout |
| λ (temporal dilation) | 0.5 - 3.0 | HOX enforced |
| Lorenz bounds | \|x,y,z\| < 10 | CSN-2 enforced |
| Lorenz α | ≤ 0.15 | HOX enforced |

---

## Boot Sequence (Modified)

```
1. Initialize Telemetry Spine
2. Initialize TickClock          ← NEW
3. Load Genome
4. Activate Chromatin
5. Begin Transcription
6. Translate to Proteins
7. Initialize Navigation Engine  (Lorenz wired to TickClock)
8. Enter Cognitive Live State    (TickClock starts advancing)
```

---

## The Closed Loop

```
TICK → LORENZ → CURVATURE → GEODESIC → OAM → TELEMETRY
  │                                              │
  └──────────────────────────────────────────────┘
                   (feedback via λ)
```

---

## OAM Classification (Derived from Geodesic)

| OAM | State | Conditions |
|-----|-------|------------|
| l=0 | CAPTURED | velocity < 0.1, field > 10 |
| l=1 | FLOWING | velocity < 0.5, field > 5, angle < 30° |
| l=2 | DRIFTING | velocity < 1.0, angle < 90° |
| l=3 | UNSTABLE | else (decay candidate) |

---

## TGA1 Authority

**Requires TGA1:**
- MODIFY_TICK_RATE
- RESET_TICK_COUNTER  
- Resume from HALTED

**Self-Repair Allowed:**
- MODULATE_TICK_LAMBDA (within 0.5-3.0)

---

**Without ticks, the organism is a slave to Date.now().**
**With ticks, the organism has a heartbeat.**

*Ready for integration by Replit Agent.*
