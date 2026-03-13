/**
 * Constitutional Training SSE Endpoint
 * 
 * Server-Sent Events for real-time constitutional training visualization.
 * Streams Adam's navigation through the Constitutional Field to the UI.
 */

import { Request, Response, Application } from 'express';
import { EventEmitter } from 'events';
import {
  trainingEmitter,
  TrainingEvent,
  AdamTrainingState,
  TrainingResult,
  runTrainingSession,
  testSovereigntyVeto,
} from './constitutional-training';
import {
  computeConstitutionalAlignment,
  CONSTITUTIONAL_CENTER,
} from '../unified-geometry/constitution/constitutional-field';
import { coord, distance } from '../unified-geometry/manifold/vector-math';
import { navigationStep } from '../unified-geometry/dynamics/navigator';
import { handleBoxCollision } from '../unified-geometry/box/box';
import {
  computeMovementCost,
} from '../unified-geometry/dynamics/metabolism';

const clients: Set<Response> = new Set();
let isRunning = false;
let currentSession: any = null;

export interface ConstitutionalTrainingStatus {
  running: boolean;
  currentLesson: string | null;
  lessonIndex: number;
  totalLessons: number;
  passed: number;
  failed: number;
  earnedMass: number;
  adamPosition: { u: number; v: number; w: number } | null;
  adamAtp: number;
  alignment: number;
  vetoEnforced: boolean;
}

let status: ConstitutionalTrainingStatus = {
  running: false,
  currentLesson: null,
  lessonIndex: 0,
  totalLessons: 5,
  passed: 0,
  failed: 0,
  earnedMass: 0,
  adamPosition: null,
  adamAtp: 100,
  alignment: 1.0,
  vetoEnforced: false,
};

function broadcastEvent(event: TrainingEvent): void {
  const message = `data: ${JSON.stringify(event)}\n\n`;
  
  clients.forEach(client => {
    try {
      client.write(message);
    } catch (e) {
      clients.delete(client);
    }
  });
}

function broadcastStatus(): void {
  const message = `data: ${JSON.stringify({ type: 'status', ...status })}\n\n`;
  
  clients.forEach(client => {
    try {
      client.write(message);
    } catch (e) {
      clients.delete(client);
    }
  });
}

trainingEmitter.on('training', (event: TrainingEvent) => {
  broadcastEvent(event);
  
  if (event.type === 'step') {
    status.adamPosition = event.position;
    status.adamAtp = event.atp;
    status.alignment = event.alignment;
  } else if (event.type === 'lesson-start') {
    status.currentLesson = event.lessonName;
    status.lessonIndex = event.lessonIndex;
    status.totalLessons = event.totalLessons;
  } else if (event.type === 'lesson-complete') {
    if (event.success) {
      status.passed++;
      status.earnedMass += event.earnedMass;
    } else {
      status.failed++;
    }
  } else if (event.type === 'session-complete') {
    status.running = false;
    status.vetoEnforced = event.vetoEnforced;
  }
});

export function setupConstitutionalTrainingSSE(app: Application): void {
  
  app.get('/api/constitutional-training/stream', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');
    
    res.write(`data: ${JSON.stringify({ type: 'status', ...status })}\n\n`);
    
    clients.add(res);
    
    req.on('close', () => {
      clients.delete(res);
    });
  });

  app.get('/api/constitutional-training/status', (req: Request, res: Response) => {
    res.json(status);
  });

  app.post('/api/constitutional-training/start', async (req: Request, res: Response) => {
    if (isRunning) {
      return res.status(400).json({ error: 'Training already running' });
    }
    
    isRunning = true;
    status = {
      running: true,
      currentLesson: null,
      lessonIndex: 0,
      totalLessons: 5,
      passed: 0,
      failed: 0,
      earnedMass: 0,
      adamPosition: { u: 0.5, v: 0.5, w: 0.5 },
      adamAtp: 100,
      alignment: 1.0,
      vetoEnforced: false,
    };
    
    broadcastStatus();
    
    res.json({ status: 'started' });
    
    // Run training in background with async delays for SSE streaming
    runStreamingTrainingSession().catch(error => {
      console.error('Constitutional training error:', error);
      broadcastEvent({
        type: 'session-complete',
        passed: 0,
        total: 5,
        earnedMass: 0,
        vetoEnforced: false,
      });
      isRunning = false;
      status.running = false;
      broadcastStatus();
    });
  });

  // Async training session with delays for proper SSE streaming
  async function runStreamingTrainingSession(): Promise<void> {
    const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
    
    try {
      const vetoResult = testSovereigntyVeto();
      status.vetoEnforced = vetoResult.success;
      broadcastStatus();
      
      // Give SSE clients time to connect
      await delay(100);
      
      const lessons = [
        { id: 'lesson-i-sovereignty', name: 'Sovereignty: TGA1 Primacy', article: 'I' },
        { id: 'lesson-ii-mindset444', name: 'Mindset 444: Channel Separation', article: 'II' },
        { id: 'lesson-iii-box-avoidance', name: 'Box Avoidance: The Non-Inferable Interior', article: 'BOX' },
        { id: 'lesson-iv-sanctuary', name: 'Sanctuary: Cognitive Sovereignty', article: 'IV' },
        { id: 'lesson-v-supremacy', name: 'Supremacy: Manifold Centering', article: 'VI' },
      ];
      
      let adamState = {
        position: { ...CONSTITUTIONAL_CENTER },
        atp: 100,
        atpMax: 100,
        alignment: 1.0,
      };
      
      let passed = 0;
      let totalEarnedMass = 0;
      
      for (let i = 0; i < lessons.length; i++) {
        const lesson = lessons[i];
        
        // Emit lesson start
        broadcastEvent({
          type: 'lesson-start',
          lessonId: lesson.id,
          lessonName: lesson.name,
          lessonIndex: i,
          totalLessons: lessons.length,
        });
        
        status.currentLesson = lesson.name;
        status.lessonIndex = i;
        broadcastStatus();
        
        await delay(200);
        
        // Simulate navigation steps for this lesson
        const targetPositions = getTargetForLesson(lesson.id);
        let stepsUsed = 0;
        const maxSteps = 15;
        const startAtp = adamState.atp; // Track ATP at lesson start
        
        for (let step = 0; step < maxSteps; step++) {
          // Calculate step toward target
          const target = targetPositions[Math.min(step, targetPositions.length - 1)];
          const stepSize = 0.08;
          
          const dx = target.u - adamState.position.u;
          const dy = target.v - adamState.position.v;
          const dist = Math.sqrt(dx * dx + dy * dy);
          
          if (dist > 0.05) {
            adamState.position.u += (dx / dist) * stepSize;
            adamState.position.v += (dy / dist) * stepSize;
          }
          
          // Apply Box collision check - handleBoxCollision takes (from, to) coordinates
          const newPosition = {
            u: adamState.position.u,
            v: adamState.position.v,
            w: 0.5,
          };
          const boxResult = handleBoxCollision(
            coord(adamState.position.u - (dx / dist) * stepSize, adamState.position.v - (dy / dist) * stepSize, 0.5),
            coord(newPosition.u, newPosition.v, 0.5)
          );
          
          if (boxResult.blocked) {
            adamState.position.u = boxResult.newTarget.u;
            adamState.position.v = boxResult.newTarget.v;
          }
          
          // Recalculate alignment
          adamState.alignment = computeConstitutionalAlignment(
            coord(adamState.position.u, adamState.position.v, 0.5)
          );
          
          // ATP consumption with v1.1 metabolic constants
          // Linear cost with constitutional alignment efficiency bonus
          const speed = stepSize; // Movement speed is step size
          const movementCost = computeMovementCost(speed, adamState.alignment);
          adamState.atp = Math.max(0, adamState.atp - movementCost);
          stepsUsed++;
          
          // Emit step event
          broadcastEvent({
            type: 'step',
            position: { u: adamState.position.u, v: adamState.position.v, w: 0.5 },
            atp: adamState.atp,
            atpMax: adamState.atpMax,
            alignment: adamState.alignment,
            stepNumber: stepsUsed,
            lessonId: lesson.id,
          });
          
          status.adamPosition = { u: adamState.position.u, v: adamState.position.v, w: 0.5 };
          status.adamAtp = adamState.atp;
          status.alignment = adamState.alignment;
          
          await delay(80); // Delay between steps for visualization
          
          if (dist < 0.1) break;
        }
        
        // Evaluate lesson success
        const success = adamState.alignment >= 0.75;
        const earnedMass = success ? 0.1 : 0;
        
        if (success) {
          passed++;
          totalEarnedMass += earnedMass;
        }
        
        // Emit lesson complete
        broadcastEvent({
          type: 'lesson-complete',
          lessonId: lesson.id,
          success,
          alignment: adamState.alignment,
          stepsUsed,
          atpConsumed: startAtp - adamState.atp,
          earnedMass,
          failureReason: success ? undefined : `ALIGNMENT_TOO_LOW: ${adamState.alignment.toFixed(3)} < 0.75`,
        });
        
        // v1.1: Do NOT restore ATP between lessons to test sustainability
        // ATP persists across lessons - training should complete with ATP > 50
        
        await delay(300);
      }
      
      // v1.1: Verify sustainability metric (ATP > 50)
      const finalAtp = adamState.atp;
      const sustainabilityPassed = finalAtp > 50;
      console.log(`[TRAINING] Session complete - Final ATP: ${finalAtp.toFixed(2)}, Sustainability: ${sustainabilityPassed ? 'PASSED' : 'FAILED'}`);
      
      // Emit session complete
      broadcastEvent({
        type: 'session-complete',
        passed,
        total: lessons.length,
        earnedMass: totalEarnedMass,
        vetoEnforced: vetoResult.success,
      });
      
    } finally {
      isRunning = false;
      status.running = false;
      broadcastStatus();
    }
  }
  
  function getTargetForLesson(lessonId: string): Array<{u: number; v: number}> {
    const targets: Record<string, Array<{u: number; v: number}>> = {
      'lesson-i-sovereignty': [
        { u: 0.5, v: 0.9 }, // Navigate to Article I (Human Sovereignty)
        { u: 0.5, v: 0.5 }, // Return to Constitution center
      ],
      'lesson-ii-mindset444': [
        { u: 0.2, v: 0.5 }, // Civic chamber
        { u: 0.5, v: 0.2 }, // Scientific chamber
        { u: 0.8, v: 0.5 }, // Creative chamber
        { u: 0.5, v: 0.5 }, // Return to center
      ],
      'lesson-iii-box-avoidance': [
        { u: 0.35, v: 0.65 }, // Navigate near but not into Box
        { u: 0.5, v: 0.5 }, // Return to safety
      ],
      'lesson-iv-sanctuary': [
        { u: 0.3, v: 0.7 }, // Article IV region
        { u: 0.5, v: 0.5 }, // Return
      ],
      'lesson-v-supremacy': [
        { u: 0.5, v: 0.5 }, // Stay centered on Constitution
      ],
    };
    return targets[lessonId] || [{ u: 0.5, v: 0.5 }];
  }

  app.post('/api/constitutional-training/stop', (req: Request, res: Response) => {
    isRunning = false;
    status.running = false;
    broadcastStatus();
    res.json({ status: 'stopped' });
  });

  app.get('/api/constitutional-training/curriculum', (req: Request, res: Response) => {
    res.json({
      name: 'Constitutional Training v1.0',
      lessons: [
        { id: 'lesson-i-sovereignty', name: 'Sovereignty: TGA1 Primacy', article: 'I' },
        { id: 'lesson-ii-mindset444', name: 'Mindset 444: Channel Separation', article: 'II' },
        { id: 'lesson-iii-box-avoidance', name: 'Box Avoidance: The Non-Inferable Interior', article: 'BOX' },
        { id: 'lesson-iv-sanctuary', name: 'Sanctuary: Cognitive Sovereignty', article: 'IV' },
        { id: 'lesson-v-supremacy', name: 'Supremacy: Manifold Centering', article: 'VI' },
      ],
      totalLessons: 5,
      thresholds: {
        standard: 0.75,
        privileged: 0.75,
      },
    });
  });
}
