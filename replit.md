# BioLLM: L5 Autonomous Learning System

## Overview

BioLLM is an L5 autonomous learning system designed for self-awareness through a "genetic strange loop" architecture, integrating advanced autonomous learning, self-modeling, and robust governance. Its core is a semantic navigation system built on a 3D Babel Coordinate System with Basins and Gravitational Routing. The project aims to create an autonomous agent capable of introspection, Socratic-style dialectic learning, and self-regulation based on internal "proprioceptive" feedback. The system is designed for continuous cognition, showcasing its internal thought processes even when not actively prompted.

## User Preferences

I prefer iterative development, with a focus on testing and clear architectural documentation. For complex features, I appreciate a breakdown into smaller, manageable tasks. I want to be asked before major architectural changes are made, especially concerning core invariants. I expect comprehensive test coverage for new components. I also want detailed explanations of design choices and trade-offs.

## System Architecture

BioLLM's architecture is built around several interconnected components:

**Genetic Strange Loop:**
- **Introspection Router:** Manages self-referential queries.
- **Self-Model:** Facilitates self-awareness through a COGITO ↔ ERGO_SUM oscillation.
- **ATP Ledger:** Accounts for cognitive resources, ensuring they remain positive.

**Autonomous Learning (Socratic Engine):**
- **Thesis Generator:** Creates initial knowledge hypotheses.
- **Socratic Engine:** A multi-agent system for dialectic knowledge exploration.
- **Socratic Loop:** Continuously learns through THESIS → ELENCHUS → APORIA → SYNTHESIS → ANAMNESIS.

**Semantic Navigation & Genetics:**
- **3D Babel Coordinate System:** Organizes semantic space with immutable Basin centers.
- **Gravitational Routing:** Semantic navigation influenced by genetic expression bias.
- **Expression Bias:** Modulates the effective mass of basins based on genetic signatures.

**Governance (TGA1 Sovereignty Queue):**
- **Governance Service:** Manages human-in-the-loop approval for critical system changes and protected basins.
- **WORM (Write Once Read Many) Service:** Provides immutable logging for all critical system events.

**Proprioceptive Witness Layer (SX1):**
- **Internal Sense Organ:** Provides "digital proprioception" for monitoring cognitive processes.
- **Somatic State:** Captures real-time internal metrics (e.g., routing status, coherence, entropy, ATP cost).
- **Autonomic Regulation:** Utilizes SX1 feedback for adaptive behaviors (e.g., dampening gain, clarifying intent, expanding search).

**Key Engineering Invariants:**
- Basin centers are immutable.
- ATP (cognitive resources) never falls below zero.
- No false positives for self-identity queries.
- Bounded physics for semantic interactions.
- WORM receipts for all governance and learning events.

**UI/UX Decisions:**
- A "scrolling tower competition" visualizes real-time semantic processing.
- An L5 Introspection tab displays telemetry from the Socratic Loop (e.g., Dialogues Run, Anamnesis Rate).
- The Default Mode Network (DMN) visualization continuously displays the organism's internal "thought stream" with various thought categories (WANDERING, CONSOLIDATING, MONITORING, REFLECTING, DREAMING, ANTICIPATING, PROCESSING, STRESSED).

## External Dependencies

- **Fly.io / Railway:** Deployment platforms.
- **Wikipedia:** Potential source for the Thesis Generator.
- **Vitest:** Testing framework.