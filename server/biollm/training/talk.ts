import { LiveBioNetwork, NeuronPool, NetworkCorpusTrainer } from './network_training';
import { ArcPhase } from './corpus_train';
import * as readline from 'readline';

const BANNER = `
╔══════════════════════════════════════════════════════════════════════════════╗
║                                                                              ║
║                    BIOLLM DIRECT INTERFACE                                   ║
║                                                                              ║
║    Talk to the network. See what it does.                                    ║
║                                                                              ║
║    Commands:                                                                 ║
║      <text>     - Send input to network                                      ║
║      /arc X     - Set arc phase (PROMPT, CLARIFICATION, SYNTHESIS, etc)      ║
║      /pools     - Show neuron pool stats                                     ║
║      /synapses  - Show synapse count                                         ║
║      /train     - Run quick training                                         ║
║      /quit      - Exit                                                       ║
║                                                                              ║
╚══════════════════════════════════════════════════════════════════════════════╝
`;

class BioLLMInterface {
  private network: LiveBioNetwork;
  private currentArc: ArcPhase = ArcPhase.PROMPT;
  
  constructor() {
    this.network = new LiveBioNetwork('interactive');
    console.log(BANNER);
    console.log(`Network initialized: ${this.network.getNeuronIds().length} neurons`);
    console.log(`Synapses: ${this.network.getSynapses().length}`);
    console.log(`Current arc phase: ${ArcPhase[this.currentArc]}`);
    console.log('');
  }
  
  private textToInput(text: string): Float32Array {
    const input = new Float32Array(64);
    for (let i = 0; i < Math.min(text.length, 64); i++) {
      input[i] = text.charCodeAt(i) / 255;
    }
    return input;
  }
  
  private getPoolName(pool: NeuronPool): string {
    switch (pool) {
      case NeuronPool.SENSORY: return 'SENSORY';
      case NeuronPool.CRITIC: return 'CRITIC';
      case NeuronPool.INTEGRATOR: return 'INTEGRATOR';
      case NeuronPool.VALIDATOR: return 'VALIDATOR';
      case NeuronPool.MEMORY: return 'MEMORY';
      case NeuronPool.RELAY: return 'RELAY';
      case NeuronPool.OUTPUT: return 'OUTPUT';
      default: return 'UNKNOWN';
    }
  }
  
  async processInput(input: string): Promise<void> {
    if (input.startsWith('/arc ')) {
      const phase = input.slice(5).toUpperCase().trim();
      const arcPhases: Record<string, ArcPhase> = {
        'PROMPT': ArcPhase.PROMPT,
        'CLARIFICATION': ArcPhase.CLARIFICATION,
        'CHALLENGE': ArcPhase.CHALLENGE,
        'REFLECTION': ArcPhase.REFLECTION,
        'SYNTHESIS': ArcPhase.SYNTHESIS,
        'AUDIT': ArcPhase.AUDIT,
      };
      if (arcPhases[phase] !== undefined) {
        this.currentArc = arcPhases[phase];
        console.log(`Arc phase set to: ${phase}`);
      } else {
        console.log('Available phases: PROMPT, CLARIFICATION, CHALLENGE, REFLECTION, SYNTHESIS, AUDIT');
      }
      return;
    }
    
    if (input === '/pools') {
      console.log('\nNeuron Pools:');
      console.log('─'.repeat(40));
      const pools = [
        NeuronPool.SENSORY,
        NeuronPool.CRITIC,
        NeuronPool.INTEGRATOR,
        NeuronPool.VALIDATOR,
        NeuronPool.MEMORY,
        NeuronPool.RELAY,
        NeuronPool.OUTPUT,
      ];
      for (const pool of pools) {
        const neurons = this.network.getPool(pool);
        console.log(`  ${this.getPoolName(pool).padEnd(12)}: ${neurons.length} neurons`);
      }
      console.log('');
      return;
    }
    
    if (input === '/synapses') {
      const synapses = this.network.getSynapses();
      const excitatory = synapses.filter(s => s.type === 'EXCITATORY').length;
      const inhibitory = synapses.filter(s => s.type === 'INHIBITORY').length;
      console.log(`\nSynapses: ${synapses.length} total`);
      console.log(`  Excitatory: ${excitatory} (${(excitatory/synapses.length*100).toFixed(1)}%)`);
      console.log(`  Inhibitory: ${inhibitory} (${(inhibitory/synapses.length*100).toFixed(1)}%)\n`);
      return;
    }
    
    if (input === '/train') {
      console.log('\nRunning quick training (10 generations, 8 population)...');
      const trainer = new NetworkCorpusTrainer();
      const result = await trainer.train(10, 8, 20);
      console.log(`Training complete. Best fitness: ${(result.bestFitness as any).totalFitness?.toFixed(4) ?? 'N/A'}`);
      console.log(`Arc consistency: ${result.arcConsistency?.toFixed(4) ?? 'N/A'}\n`);
      return;
    }
    
    if (input === '/quit' || input === '/exit') {
      console.log('Goodbye.');
      process.exit(0);
    }
    
    const inputData = this.textToInput(input);
    const result = this.network.processTurn(inputData, this.currentArc);
    
    console.log('\n╔══════════════════════════════════════════════════════════╗');
    console.log('║  NETWORK RESPONSE                                        ║');
    console.log('╚══════════════════════════════════════════════════════════╝');
    console.log('');
    console.log(`Input:     "${input.slice(0, 40)}${input.length > 40 ? '...' : ''}"`);
    console.log(`Arc Phase: ${ArcPhase[this.currentArc]}`);
    console.log('');
    console.log('Activation:');
    
    const outputSum = Array.from(result.finalOutput).reduce((a, b) => a + b, 0);
    console.log(`  Output signal:    ${outputSum.toFixed(4)}`);
    console.log(`  Diversity:        ${result.diversity.toFixed(4)}`);
    console.log(`  Inhibitory bal:   ${result.inhibitoryBalance.toFixed(4)}`);
    console.log(`  Neurons active:   ${result.neuronsActivated}/${this.network.getNeuronIds().length}`);
    console.log(`  Timesteps:        ${result.timesteps}`);
    
    const meaning = 0.3 * result.diversity + 0.3 * result.inhibitoryBalance + 0.4 * Math.min(1, outputSum);
    console.log('');
    console.log(`Meaning score: ${meaning.toFixed(4)}`);
    console.log('');
  }
  
  async run(): Promise<void> {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    
    const prompt = () => {
      rl.question(`[${ArcPhase[this.currentArc]}]> `, async (input) => {
        if (input.trim()) {
          await this.processInput(input.trim());
        }
        prompt();
      });
    };
    
    prompt();
  }
}

async function main() {
  const cli = new BioLLMInterface();
  await cli.run();
}

main().catch(console.error);
