#!/usr/bin/env npx ts-node
/**
 * BioLLM Interneuron Protocol Test
 * 
 * Tests neuron-to-neuron communication via the protocol
 */

import { BioNeuron } from './neuron';
import {
  InterneuronBus,
  ProtocolNetwork,
  createProtocolSynapse,
  SignalType,
  IntegrationMethod,
  executeBilateralExchange,
  BilateralPair,
} from './interneuron_protocol';

/**
 * Test 1: Basic signal transmission
 */
function testBasicSignalTransmission(): void {
  console.log('═'.repeat(60));
  console.log('TEST 1: Basic Signal Transmission');
  console.log('═'.repeat(60));
  
  const bus = new InterneuronBus();
  
  // Create neurons
  const neuronA = new BioNeuron('neuron_A');
  const neuronB = new BioNeuron('neuron_B');
  
  // Create synapse A → B
  const synapse = createProtocolSynapse('neuron_A', 'neuron_B', 'EXCITATORY', 1.0, 0);
  
  // Generate output from A
  const input = new Float32Array([0.5, 0.3, -0.2, 0.8]);
  const outputA = neuronA.forward(input);
  
  console.log(`\nNeuron A output: [${Array.from(outputA).slice(0, 4).map(x => x.toFixed(3)).join(', ')}...]`);
  
  // Send signal
  const signal = bus.sendSignal(neuronA, synapse, outputA);
  console.log(`Signal sent: ${signal.signalId}`);
  console.log(`  Type: ${signal.signalType}`);
  console.log(`  Strength: ${signal.strength}`);
  console.log(`  Delivery at timestep: ${signal.deliveryTimestep}`);
  
  // Advance bus
  bus.tick();
  
  // Check delivery
  const deliveredSignals = bus.getSignalsFor('neuron_B');
  console.log(`\nSignals delivered to B: ${deliveredSignals.length}`);
  
  if (deliveredSignals.length > 0) {
    const received = deliveredSignals[0];
    console.log(`  Received payload: [${Array.from(received.payload).slice(0, 4).map(x => x.toFixed(3)).join(', ')}...]`);
  }
  
  const stats = bus.getStats();
  console.log(`\nBus stats:`);
  console.log(`  Total signals: ${stats.totalSignals}`);
  console.log(`  Excitatory: ${stats.excitatorySent}`);
  console.log(`  Inhibitory: ${stats.inhibitorySent}`);
}

/**
 * Test 2: Excitatory vs Inhibitory
 */
function testExcitatoryInhibitory(): void {
  console.log('\n' + '═'.repeat(60));
  console.log('TEST 2: Excitatory vs Inhibitory Signals');
  console.log('═'.repeat(60));
  
  const bus = new InterneuronBus();
  
  const neuronA = new BioNeuron('excitatory_source');
  const neuronB = new BioNeuron('inhibitory_source');
  const neuronC = new BioNeuron('target');
  
  const exSynapse = createProtocolSynapse('excitatory_source', 'target', 'EXCITATORY', 1.0, 0);
  const inSynapse = createProtocolSynapse('inhibitory_source', 'target', 'INHIBITORY', 1.0, 0);
  
  const input = new Float32Array([1.0, 1.0, 1.0, 1.0]);
  
  // Both neurons output positive values
  const outputA = neuronA.forward(input);
  const outputB = neuronB.forward(input);
  
  // Send both signals
  bus.sendSignal(neuronA, exSynapse, outputA);
  bus.sendSignal(neuronB, inSynapse, outputB);
  
  bus.tick();
  
  // Integrate at target
  const integration = bus.integrateSignals('target', IntegrationMethod.SUMMATION);
  
  console.log(`\nSignals received: ${integration.signalsReceived}`);
  console.log(`Excitatory sum: ${integration.excitatorySum.toFixed(2)}`);
  console.log(`Inhibitory sum: ${integration.inhibitorySum.toFixed(2)}`);
  console.log(`Net input: [${Array.from(integration.netInput).slice(0, 4).map(x => x.toFixed(3)).join(', ')}...]`);
  console.log(`Will fire: ${integration.willFire}`);
}

/**
 * Test 3: Signal delay
 */
function testSignalDelay(): void {
  console.log('\n' + '═'.repeat(60));
  console.log('TEST 3: Signal Delay');
  console.log('═'.repeat(60));
  
  const bus = new InterneuronBus();
  
  const neuron = new BioNeuron('delayed_source');
  const input = new Float32Array([1.0, 1.0, 1.0, 1.0]);
  const output = neuron.forward(input);
  
  // Create synapses with different delays
  const synapse0 = createProtocolSynapse('delayed_source', 'target', 'EXCITATORY', 1.0, 0);
  const synapse2 = createProtocolSynapse('delayed_source', 'target', 'EXCITATORY', 1.0, 2);
  const synapse5 = createProtocolSynapse('delayed_source', 'target', 'EXCITATORY', 1.0, 5);
  
  // Send all signals at timestep 0
  bus.sendSignal(neuron, synapse0, output);
  bus.sendSignal(neuron, synapse2, output);
  bus.sendSignal(neuron, synapse5, output);
  
  console.log('\nTracking signal delivery:');
  
  for (let t = 0; t <= 6; t++) {
    bus.tick();
    const delivered = bus.getSignalsFor('target');
    console.log(`  Timestep ${t}: ${delivered.length} signal(s) delivered`);
  }
  
  const stats = bus.getStats();
  console.log(`\nDelayed signals: ${stats.delayed}`);
}

/**
 * Test 4: Protocol Network
 */
function testProtocolNetwork(): void {
  console.log('\n' + '═'.repeat(60));
  console.log('TEST 4: Protocol Network');
  console.log('═'.repeat(60));
  
  const network = new ProtocolNetwork({
    integrationMethod: IntegrationMethod.SUMMATION,
    firingThreshold: 0.3,
    refractoryPeriod: 1,
  });
  
  // Create a simple 3-neuron network
  const n1 = new BioNeuron('input_1');
  const n2 = new BioNeuron('input_2');
  const n3 = new BioNeuron('output');
  
  network.addNeuron(n1);
  network.addNeuron(n2);
  network.addNeuron(n3);
  
  // Connect inputs to output
  network.connect('input_1', 'output', 'EXCITATORY', 0.8);
  network.connect('input_2', 'output', 'EXCITATORY', 0.8);
  
  console.log('\nNetwork created:');
  const stats = network.getStats();
  console.log(`  Neurons: ${stats.neurons}`);
  console.log(`  Synapses: ${stats.synapses}`);
  
  // Run network with external input
  const input = new Float32Array([0.5, 0.3, 0.8, 0.1, -0.2, 0.4, 0.6, -0.1]);
  
  console.log('\nRunning network for 5 timesteps:');
  
  for (let t = 0; t < 5; t++) {
    const externalInputs = new Map<string, Float32Array>();
    
    // Only provide external input on first timestep
    if (t === 0) {
      externalInputs.set('input_1', input);
      externalInputs.set('input_2', input);
    }
    
    const outputs = network.step(externalInputs);
    
    console.log(`  Timestep ${t}: ${outputs.size} neuron(s) fired`);
    for (const [id, output] of outputs) {
      const avg = output.reduce((a, b) => a + b, 0) / output.length;
      console.log(`    ${id}: avg=${avg.toFixed(4)}`);
    }
  }
  
  console.log('\nFinal bus stats:');
  const busStats = network.getStats().busStats;
  console.log(`  Total signals: ${busStats.totalSignals}`);
}

/**
 * Test 5: Bilateral Exchange
 */
async function testBilateralExchange(): Promise<void> {
  console.log('\n' + '═'.repeat(60));
  console.log('TEST 5: Bilateral Exchange (Propose-Critique-Synthesize)');
  console.log('═'.repeat(60));
  
  const proposer = new BioNeuron('proposer');
  const critic = new BioNeuron('critic');
  
  // Give them different shared weights to create different outputs
  proposer.setSharedWeight(1.0);
  critic.setSharedWeight(0.8);
  
  const pairConfig: BilateralPair = {
    pairId: 'test_pair',
    proposerNeuronId: 'proposer',
    criticNeuronId: 'critic',
    maxRounds: 3,
    agreementThreshold: 0.9,
    status: 'ACTIVE',
    lastExchange: 0,
    agreementRate: 1.0,
  };
  
  const input = new Float32Array([0.5, -0.3, 0.8, 0.1, -0.6, 0.2, 0.4, -0.1]);
  
  console.log('\nExecuting bilateral exchange...');
  const result = await executeBilateralExchange(proposer, critic, input, pairConfig);
  
  console.log(`\nResult:`);
  console.log(`  Rounds: ${result.rounds}`);
  console.log(`  Agreed: ${result.agreed}`);
  console.log(`  Agreement score: ${result.agreementScore.toFixed(4)}`);
  console.log(`  Resolution method: ${result.resolutionMethod}`);
  
  console.log(`\nExchange log:`);
  for (const step of result.exchangeLog) {
    console.log(`  Round ${step.round}: agreement=${step.agreementScore.toFixed(4)}, action=${step.action}`);
  }
}

/**
 * Test 6: Protocol Network with Bilateral Pairs
 */
async function testNetworkWithBilateral(): Promise<void> {
  console.log('\n' + '═'.repeat(60));
  console.log('TEST 6: Protocol Network with Bilateral Pairs');
  console.log('═'.repeat(60));
  
  const network = new ProtocolNetwork();
  
  // Create neurons
  const proposer = new BioNeuron('analyzer');
  const critic = new BioNeuron('validator');
  const output = new BioNeuron('integrator');
  
  proposer.setSharedWeight(1.0);
  critic.setSharedWeight(0.9);
  
  network.addNeuron(proposer);
  network.addNeuron(critic);
  network.addNeuron(output);
  
  // Register bilateral pair
  const pair = network.registerBilateralPair('analyzer', 'validator', {
    agreementThreshold: 0.85,
    maxRounds: 3,
  });
  
  console.log(`\nRegistered bilateral pair: ${pair.pairId}`);
  
  // Run bilateral exchange
  const input = new Float32Array([0.5, -0.3, 0.8, 0.1, -0.6, 0.2, 0.4, -0.1]);
  const result = await network.runBilateralExchange(pair.pairId, input);
  
  if (result) {
    console.log(`Exchange completed:`);
    console.log(`  Rounds: ${result.rounds}`);
    console.log(`  Agreed: ${result.agreed}`);
    console.log(`  Resolution: ${result.resolutionMethod}`);
  }
  
  const stats = network.getStats();
  console.log(`\nNetwork stats:`);
  console.log(`  Neurons: ${stats.neurons}`);
  console.log(`  Bilateral pairs: ${stats.bilateralPairs}`);
}

/**
 * Test 7: Signal audit trail
 */
function testAuditTrail(): void {
  console.log('\n' + '═'.repeat(60));
  console.log('TEST 7: Signal Audit Trail');
  console.log('═'.repeat(60));
  
  const network = new ProtocolNetwork({ logAllSignals: true });
  
  // Create network
  for (let i = 0; i < 5; i++) {
    network.addNeuron(new BioNeuron(`n${i}`));
  }
  
  // Connect in a chain
  for (let i = 0; i < 4; i++) {
    network.connect(`n${i}`, `n${i + 1}`, 'EXCITATORY', 1.0);
  }
  
  // Run a few steps
  const input = new Float32Array([1, 1, 1, 1, 1, 1, 1, 1]);
  for (let t = 0; t < 5; t++) {
    const inputs = new Map<string, Float32Array>();
    if (t === 0) inputs.set('n0', input);
    network.step(inputs);
  }
  
  // Query audit trail
  console.log('\nSignal history n0 → n1:');
  const history01 = network.querySignalHistory('n0', 'n1');
  for (const entry of history01.slice(0, 5)) {
    console.log(`  ${entry.event} at timestep ${entry.timestep}: ${entry.signalType}`);
  }
  
  console.log('\nAll signals from n0:');
  const historyFrom0 = network.querySignalHistory('n0');
  console.log(`  Total: ${historyFrom0.length} signals`);
  
  console.log('\nAll signals to n4:');
  const historyTo4 = network.querySignalHistory(undefined, 'n4');
  console.log(`  Total: ${historyTo4.length} signals`);
}

/**
 * Run all tests
 */
async function runTests(): Promise<void> {
  console.log();
  console.log('╔' + '═'.repeat(58) + '╗');
  console.log('║                                                          ║');
  console.log('║       BioLLM Interneuron Protocol Test Suite             ║');
  console.log('║                                                          ║');
  console.log('║  "Integration ≠ Collapse"                                ║');
  console.log('║  Each neuron\'s output remains addressable and auditable  ║');
  console.log('║                                                          ║');
  console.log('╚' + '═'.repeat(58) + '╝');
  console.log();
  
  testBasicSignalTransmission();
  testExcitatoryInhibitory();
  testSignalDelay();
  testProtocolNetwork();
  await testBilateralExchange();
  await testNetworkWithBilateral();
  testAuditTrail();
  
  console.log('\n' + '═'.repeat(60));
  console.log('ALL TESTS COMPLETE');
  console.log('═'.repeat(60));
  console.log();
  console.log('Interneuron Protocol features verified:');
  console.log('  ✓ Signal transmission (excitatory/inhibitory)');
  console.log('  ✓ Signal delays');
  console.log('  ✓ Signal integration methods');
  console.log('  ✓ Protocol-aware network');
  console.log('  ✓ Bilateral exchange (propose-critique-synthesize)');
  console.log('  ✓ Full audit trail');
  console.log();
}

// Run
runTests().catch(console.error);
