import { convertToDialogicArcs, analyzeTagDistribution, ArcTag } from './semantic-arc-converter';

const testText = `
How can we build systems that learn through dialogue rather than just pattern matching?
This is an important question for modern AI research.

Consider how human learning works - we don't just absorb information passively.
Instead, we actively engage with ideas, question assumptions, and refine understanding.
Research shows that dialogic learning leads to deeper comprehension.

However, there are significant challenges to this approach.
Critics argue that pure dialogue lacks the scale of traditional training methods.
What about the computational costs? The infrastructure requirements are substantial.

Let me clarify what we mean by "dialogic learning" in this context.
Specifically, we refer to a structured exchange where each turn builds on the previous.
The key distinction is that learning emerges from the interaction itself.

In conclusion, dialogic systems represent a promising direction for AI development.
By combining evolutionary search with structured conversation, we achieve both adaptability and coherence.
This synthesis of biological principles with language understanding creates a new paradigm.

Looking back at our approach, we should note several methodological considerations.
The choice of arc structure affects training outcomes significantly.
`;

const testAcademic = `
Abstract: This paper investigates novel approaches to neural architecture search.
ISBN: 978-0-123456-78-9. Published by Academic Press.

The methodology employs evolutionary algorithms for topology optimization.
Crossover and mutation operators enable exploration of the solution space.
Results demonstrate improved convergence compared to gradient-based methods.

Nevertheless, the approach has limitations regarding computational complexity.
Large-scale experiments require significant hardware resources.

The term "fitness landscape" refers to the relationship between genotype and performance.
We specifically define fitness as task accuracy across held-out validation sets.

Our findings suggest that biological metaphors provide useful inductive biases.
The combination of diploid genetics with neural computation shows promise.
`;

console.log('=== Semantic Arc Converter Test ===\n');

console.log('--- Test 1: Mixed rhetorical text ---');
const result1 = convertToDialogicArcs(testText, { validateArcs: true, verbose: true });
console.log(`Arcs generated: ${result1.arcs.length}`);
console.log(`Total units: ${result1.stats.totalUnits}`);
console.log(`Document type: ${result1.stats.documentType}`);
console.log(`Warnings: ${result1.warnings.length}`);

const dist1 = analyzeTagDistribution(result1);
console.log('\nTag distribution:');
Object.entries(dist1).forEach(([tag, data]) => {
  console.log(`  ${tag}: ${data.count} units (avg confidence: ${data.avgConfidence.toFixed(2)})`);
});

console.log('\nSample units:');
result1.arcs.slice(0, 2).forEach((arc, i) => {
  console.log(`\nArc ${i + 1}:`);
  arc.units.forEach((unit, j) => {
    console.log(`  [${unit.tag}] (conf: ${unit.confidence.toFixed(2)}) "${unit.text.slice(0, 60)}..."`);
    if (unit.markers.length > 0) {
      console.log(`    Markers: ${unit.markers.join(', ')}`);
    }
  });
});

console.log('\n--- Test 2: Academic text with metadata ---');
const result2 = convertToDialogicArcs(testAcademic, { validateArcs: true, verbose: true });
console.log(`Arcs generated: ${result2.arcs.length}`);
console.log(`Total units: ${result2.stats.totalUnits}`);
console.log(`Document type: ${result2.stats.documentType}`);
console.log(`Warnings: ${result2.warnings.length}`);

const dist2 = analyzeTagDistribution(result2);
console.log('\nTag distribution:');
Object.entries(dist2).forEach(([tag, data]) => {
  console.log(`  ${tag}: ${data.count} units (avg confidence: ${data.avgConfidence.toFixed(2)})`);
});

if (result2.warnings.length > 0) {
  console.log('\nWarnings:');
  result2.warnings.forEach(w => console.log(`  - ${w}`));
}

console.log('\n=== Tests Complete ===');
