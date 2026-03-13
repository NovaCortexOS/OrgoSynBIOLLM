# L5 Section C: Socratic System Unification

**Audit Date**: 2026-02-04
**Directive**: V4 C1 - Fix the dual Socratic fracture

## Decision: Migrate to SocraticDialogueEngine (V3)

Option B (recommended) was implemented: migrate UI entirely to `SocraticDialogueEngine` and mark the old controller "deprecated/dormant."

## Implementation Summary

### UI Changes (client/src/pages/introspection.tsx)

1. **Active Engine Banner**
   - Added banner: "Active Engine: SocraticDialogueEngine (V3)"
   - Shows WIRED status badge when engine is properly wired
   - Shows Enabled/Disabled status

2. **V3 API Integration**
   - Primary queries now use `/api/learning/socratic-dialogue/*` endpoints
   - Displays key V3 metrics: synthesis rate, anamnesis rate, emergent statements
   - Shows L5 tightening metrics: avgTightening, avgVoiceOverlap

3. **V3 Controls**
   - Enable/Disable autonomous mode
   - Trigger single dialogue
   - Replaces legacy start/stop controls as primary interface

4. **Legacy V2 Section**
   - Collapsed by default (user must click to expand)
   - Orange styling to indicate deprecated status
   - DEPRECATED badge
   - All V2 endpoints only polled when section is expanded

### Backend Changes (server/biollm/learning/socratic-dialogue-engine.ts)

1. **Subsystem Tracking**
   - Added import for `recordSocraticV3Dialogue`
   - Calls `recordSocraticV3Dialogue()` on dialogue completion
   - Enables System Truth Frame to show V3 activity

## API Endpoints

### Canonical V3 Endpoints
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/learning/socratic-dialogue/stats` | GET | V3 engine statistics |
| `/api/learning/socratic-dialogue/trigger` | POST | Trigger single dialogue |
| `/api/learning/socratic-dialogue/train` | POST | Run training session |
| `/api/learning/socratic-dialogue/history` | GET | Dialogue history |
| `/api/learning/socratic-dialogue/last` | GET | Last dialogue details |
| `/api/learning/socratic-dialogue/enable` | POST | Enable autonomous mode |
| `/api/learning/socratic-dialogue/disable` | POST | Disable autonomous mode |

### Deprecated V2 Endpoints (Legacy)
| Endpoint | Status |
|----------|--------|
| `/api/learning/socratic/status` | DEPRECATED |
| `/api/learning/socratic/telemetry` | DEPRECATED |
| `/api/learning/socratic/sessions` | DEPRECATED |
| `/api/learning/socratic/start` | DEPRECATED |
| `/api/learning/socratic/stop` | DEPRECATED |
| `/api/learning/socratic/trigger` | DEPRECATED |

## Key V3 Metrics Displayed

1. **totalDialogues**: Number of V3 dialogues conducted
2. **synthesisRate**: Fraction reaching SYNTHESIS phase
3. **anamnesisRate**: Fraction reaching ANAMNESIS (knowledge remembered)
4. **avgTightening**: Canonical tightening metric (coherence + stability + entropy + convergence)
5. **avgVoiceOverlap**: Distributional overlap between REASONER/REFLECTOR voices
6. **voiceDivergence**: JSD between voice distributions [0, 1]

## Verification

1. Navigate to `/introspection`
2. Verify "Active Engine: SocraticDialogueEngine (V3)" banner is visible
3. Verify V3 stats card shows non-zero metrics after triggering dialogues
4. Verify legacy section is collapsed by default
5. Verify System Truth Frame shows `socraticV3Active: true` after dialogue

## Migration Notes

- Legacy V2 controller still exists and can be accessed via collapsible section
- V2 endpoints still functional but not recommended for new training
- Users should use V3 Enable/Trigger controls for all new Socratic training
- V2 data will remain for historical comparison
