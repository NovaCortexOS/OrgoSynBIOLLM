import { OrganismChat } from "@/components/OrganismChat";

/**
 * Chat Page - PAP-Native Organism Interface
 * 
 * Routes queries through the PAP contract:
 *   POST /api/pap/command { type: 'SUBMIT_QUERY', query }
 *   GET  /api/pap/stream  → SSE for live PerceptPacket updates
 * 
 * Each query flows through the constitutional physics pipeline:
 *   1. INJECTING - Query enters the manifold
 *   2. DECOHERENCE - Towers evaluate candidates
 *   3. CONVERGING - Basins compete for the query
 *   4. PHASE_LOCK - Winner selected via Kuramoto synchronization
 *   5. CRYSTALLIZING - Output forms from basin state
 * 
 * Every response carries its physics trace and is WORM-audited.
 */
export default function ChatPage() {
  return (
    <div className="h-screen w-full">
      <OrganismChat />
    </div>
  );
}
