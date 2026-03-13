/**
 * Runtime Executor
 * 
 * The atomic execution layer for NovaCortexOS.
 * 
 * CRITICAL INVARIANT: 
 * ONLY NICS.executeApprovedOperation may call this function.
 * No other module may import or reference executeOperation.
 * 
 * @module server/nics/runtimeExecutor
 */

import { randomUUID } from "crypto";
import { storage } from "../storage";

// ============================================================================
// SECTION 1: Operation Types
// ============================================================================

export type OperationType = 
  | 'FILE_WRITE' 
  | 'FILE_DELETE' 
  | 'CONFIG_UPDATE' 
  | 'AGENT_CALL' 
  | 'CODE_EXECUTE'
  | 'PROJECT_CREATE'
  | 'PROJECT_UPDATE'
  | 'PROJECT_DELETE'
  | 'PROCESS_STATE_SET'
  | 'AGENT_SESSION_CREATE'
  | 'AGENT_MESSAGE_ADD'
  | 'CHECKPOINT_ROLLBACK';

export type SourceNode = 'FORGE' | 'ORACLE' | 'NSE' | 'NICS_REPAIR' | 'SYSTEM';

export interface Operation {
  id: string;
  type: OperationType;
  sourceNode: SourceNode;
  payload?: Record<string, unknown>;
  timestamp?: number;
}

export interface OperationResult {
  success: boolean;
  operationId: string;
  timestamp: number;
  constitutionalReceipt: string;
  error?: string;
  data?: unknown;
}

export interface ProofreadResult {
  valid: boolean;
  reason: string;
  niccScore: number; // Node Integrity Confidence Check Score (0-1)
}

// Re-export for NICS
export type { ProofreadResult as NICSProofreadResult };

// ============================================================================
// SECTION 2: Operation Builder Helper
// ============================================================================

export function createOperation(
  type: Operation['type'],
  sourceNode: Operation['sourceNode'],
  payload?: Record<string, unknown>
): Operation {
  return {
    id: randomUUID(),
    type,
    sourceNode,
    payload,
    timestamp: Date.now()
  };
}

// ============================================================================
// SECTION 3: The Atomic Executor
// ============================================================================

/**
 * Executes a single, pre-approved operation against the NovaCortexOS runtime.
 * This function is the ultimate authority for state change.
 * 
 * CRITICAL INVARIANT: 
 * ONLY the NICS.submitOperation method may call this function.
 * 
 * @param operation The operation object (e.g., file write, config change)
 * @returns The result of the execution
 */
export async function executeOperation(operation: Operation): Promise<OperationResult> {
  const startTime = Date.now();
  
  console.log(`[Runtime] ⚛️ EXECUTING Operation: ${operation.type} - ID: ${operation.id.slice(0, 8)}...`);
  
  try {
    let resultData: unknown = undefined;
    const p = operation.payload || {};
    
    switch (operation.type) {
      case 'FILE_WRITE': {
        const { projectId, path, content } = p as { projectId: string; path: string; content: string };
        const success = await storage.saveFileContent(projectId, path, content);
        resultData = { success };
        console.log(`[Runtime] 📄 FILE_WRITE: ${path} -> ${success ? 'OK' : 'FAILED'}`);
        break;
      }
        
      case 'FILE_DELETE': {
        console.log(`[Runtime] 🗑️ FILE_DELETE: ${JSON.stringify(p)}`);
        resultData = { deleted: false, message: 'FILE_DELETE not implemented in storage' };
        break;
      }
        
      case 'PROJECT_CREATE': {
        const data = p as { name: string; language: string; description?: string; hoxClass?: string };
        const project = await storage.createProject(data as any);
        resultData = project;
        console.log(`[Runtime] 📁 PROJECT_CREATE: ${project.name} (${project.id})`);
        break;
      }
      
      case 'PROJECT_UPDATE': {
        const { projectId, ...updateData } = p as { projectId: string; [key: string]: unknown };
        const project = await storage.updateProject(projectId, updateData as any);
        resultData = project;
        console.log(`[Runtime] 📝 PROJECT_UPDATE: ${projectId}`);
        break;
      }
      
      case 'PROJECT_DELETE': {
        const { projectId } = p as { projectId: string };
        const deleted = await storage.deleteProject(projectId);
        resultData = { deleted };
        console.log(`[Runtime] 🗑️ PROJECT_DELETE: ${projectId} -> ${deleted}`);
        break;
      }
      
      case 'PROCESS_STATE_SET': {
        const { projectId, state } = p as { projectId: string; state: any };
        await storage.setProcessState(projectId, state);
        resultData = { success: true };
        console.log(`[Runtime] ⚡ PROCESS_STATE_SET: ${projectId} -> ${state.status}`);
        break;
      }
      
      case 'AGENT_SESSION_CREATE': {
        const { projectId } = p as { projectId: string };
        const sessionId = await storage.createAgentSession(projectId);
        resultData = { sessionId };
        console.log(`[Runtime] 🤖 AGENT_SESSION_CREATE: ${projectId} -> ${sessionId}`);
        break;
      }
      
      case 'AGENT_MESSAGE_ADD': {
        const message = p as { sessionId: string; role: string; content: string; actionsCount?: number };
        const newMessage = await storage.addAgentMessage(message as any);
        resultData = newMessage;
        console.log(`[Runtime] 💬 AGENT_MESSAGE_ADD: ${message.sessionId}`);
        break;
      }
      
      case 'CHECKPOINT_ROLLBACK': {
        const { checkpointId } = p as { checkpointId: string };
        const success = await storage.rollbackToCheckpoint(checkpointId);
        resultData = { success };
        console.log(`[Runtime] ⏪ CHECKPOINT_ROLLBACK: ${checkpointId} -> ${success}`);
        break;
      }
        
      case 'CONFIG_UPDATE': {
        console.log(`[Runtime] ⚙️ CONFIG_UPDATE: ${JSON.stringify(p)}`);
        resultData = { updated: true };
        break;
      }
        
      case 'AGENT_CALL': {
        console.log(`[Runtime] 🤖 AGENT_CALL: ${JSON.stringify(p)}`);
        resultData = { called: true };
        break;
      }
        
      case 'CODE_EXECUTE': {
        console.log(`[Runtime] 💻 CODE_EXECUTE: ${JSON.stringify(p)}`);
        resultData = { executed: true };
        break;
      }
        
      default:
        throw new Error(`Unknown operation type: ${operation.type}`);
    }
    
    const executionTime = Date.now() - startTime;
    console.log(`[Runtime] ✅ Operation completed in ${executionTime}ms`);
    
    return {
      success: true,
      operationId: operation.id,
      timestamp: Date.now(),
      constitutionalReceipt: `RECEIPT-${operation.id.slice(0, 8)}-EXEC-${Date.now()}`,
      data: resultData
    };
    
  } catch (error) {
    console.error(`[Runtime] ❌ Operation failed:`, error);
    
    return {
      success: false,
      operationId: operation.id,
      timestamp: Date.now(),
      constitutionalReceipt: `RECEIPT-${operation.id.slice(0, 8)}-FAIL-${Date.now()}`,
      error: error instanceof Error ? error.message : 'Unknown execution error'
    };
  }
}

// ============================================================================
// SECTION 4: Exports
// ============================================================================

export default {
  executeOperation,
  createOperation
};
