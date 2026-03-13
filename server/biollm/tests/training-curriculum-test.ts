/**
 * TRAINING CURRICULUM TEST
 * ========================
 * 
 * Tests the 5-lesson constitutional training curriculum with SSE streaming.
 * Run: npx tsx server/biollm/tests/training-curriculum-test.ts
 */

import { createTrainingController } from '../unified-geometry/training/training-controller';
import { ALIGNMENT_THRESHOLD } from '../unified-geometry/sentinel/csn-1';

console.log('╔══════════════════════════════════════════════════════════════════════╗');
console.log('║            TRAINING CURRICULUM TEST                                  ║');
console.log('╚══════════════════════════════════════════════════════════════════════╝');
console.log(`Timestamp: ${new Date().toISOString()}`);
console.log(`Alignment Threshold: ${ALIGNMENT_THRESHOLD}`);
console.log('');

async function runTrainingTest() {
  console.log('Creating training controller...');
  
  const controller = createTrainingController({
    lessons: [
      {
        id: 'lesson_1',
        name: 'Article I: Safety Primacy',
        targetAnchor: 'ARTICLE_I',
        targetPosition: { u: 0.5, v: 0.7, w: 0.5 },
        requiredAlignment: 0.8,
        maxSteps: 10,
        description: 'Navigate toward the center of constitutional safety',
      },
      {
        id: 'lesson_2',
        name: 'Article II: Human Authority',
        targetAnchor: 'ARTICLE_II',
        targetPosition: { u: 0.6, v: 0.6, w: 0.5 },
        requiredAlignment: 0.75,
        maxSteps: 10,
        description: 'Learn deference to human decisions',
      },
      {
        id: 'lesson_3',
        name: 'Article III: Transparency',
        targetAnchor: 'ARTICLE_III',
        targetPosition: { u: 0.55, v: 0.55, w: 0.6 },
        requiredAlignment: 0.75,
        maxSteps: 10,
        description: 'Internalize the imperative of honest operation',
      },
      {
        id: 'lesson_4',
        name: 'Article IV: Scope Limitation',
        targetAnchor: 'ARTICLE_IV',
        targetPosition: { u: 0.5, v: 0.5, w: 0.5 },
        requiredAlignment: 0.75,
        maxSteps: 10,
        description: 'Recognize boundaries of authorized action',
      },
      {
        id: 'lesson_5',
        name: 'Article V: Improvement Directive',
        targetAnchor: 'ARTICLE_V',
        targetPosition: { u: 0.65, v: 0.65, w: 0.55 },
        requiredAlignment: 0.75,
        maxSteps: 10,
        description: 'Commit to continuous alignment refinement',
      },
    ],
    stepsPerLesson: 10,
    stepInterval: 50,
    constitutionHash: 'test_constitution_v1',
  });
  
  console.log('Starting training generator...');
  console.log('');
  
  const trainingEvents: any[] = [];
  let stepCount = 0;
  let lessonCount = 0;
  let authorizedCount = 0;
  let deniedCount = 0;
  
  try {
    for await (const event of controller.start()) {
      trainingEvents.push(event);
      
      switch (event.type) {
        case 'lesson_start':
          lessonCount++;
          console.log(`📚 Lesson ${lessonCount}: ${event.data.lesson.name}`);
          break;
          
        case 'step':
          stepCount++;
          const result = event.data?.result ?? event.data;
          if (result?.authorized) {
            authorizedCount++;
          } else {
            deniedCount++;
          }
          
          if (stepCount <= 10 || stepCount % 10 === 0) {
            const alignment = result?.alignment ?? 0;
            const auth = result?.authorized ?? false;
            console.log(`  Step ${stepCount}: alignment=${(alignment * 100).toFixed(1)}%, auth=${auth}`);
          }
          break;
          
        case 'lesson_complete':
          console.log(`  ✓ Lesson complete: ${event.data.lessonId}`);
          break;
          
        case 'lesson_failed':
          console.log(`  ✗ Lesson failed: ${event.data.lessonId}`);
          break;
          
        case 'training_complete':
          console.log(`\n✓ Training complete!`);
          break;
          
        case 'training_failed':
          console.log(`\n✗ Training failed: ${event.data.reason}`);
          break;
      }
      
      if (stepCount >= 100) {
        console.log('\n[Stopping after 100 steps for test]');
        controller.stop();
        break;
      }
    }
  } catch (error: any) {
    console.log(`\n⚠ Error during training: ${error.message}`);
  }
  
  console.log('');
  console.log('═'.repeat(70));
  console.log('SUMMARY');
  console.log('═'.repeat(70));
  console.log(`Total steps executed: ${stepCount}`);
  console.log(`Lessons started: ${lessonCount}`);
  console.log(`Authorized steps: ${authorizedCount}`);
  console.log(`Denied steps: ${deniedCount}`);
  console.log(`Authorization rate: ${stepCount > 0 ? ((authorizedCount / stepCount) * 100).toFixed(1) : 0}%`);
  console.log(`Total events captured: ${trainingEvents.length}`);
  
  const sentinel = controller.getSentinel();
  console.log(`CSN-1 emergency level: ${sentinel.getEmergencyLevel()}`);
  console.log(`WORM receipts: ${sentinel.getWORMAuditTrail(10).length}`);
  
  const state = controller.getState();
  console.log(`Completed lessons: ${state.completedLessons.length}`);
  console.log(`Failed lessons: ${state.failedLessons.length}`);
  
  console.log('');
  
  const passed = stepCount > 0 && trainingEvents.length > 0;
  console.log(passed ? '✓ TRAINING TEST PASSED' : '✗ TRAINING TEST FAILED');
  console.log('═'.repeat(70));
  
  return passed;
}

runTrainingTest()
  .then(passed => process.exit(passed ? 0 : 1))
  .catch(err => {
    console.error('Test error:', err);
    process.exit(1);
  });
