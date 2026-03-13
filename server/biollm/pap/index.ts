/**
 * BIOLLM Percept-Action Protocol (PAP) - Module Index
 * 
 * The PAP is the ONLY contract between the organism and the UI.
 * 
 * Exports:
 * - papRouter: Express router with the three PAP endpoints
 * - getPerceptEmitter: Returns the singleton percept emitter
 * - getMotorHandler: Returns the singleton motor handler
 * - Types for PerceptPacket, MotorCommand, WORMReceipt, etc.
 */

export { papRouter, broadcastToClients } from './pap-routes';
export { getPerceptEmitter, perceptEmitter } from './percept-emitter';
export { getMotorHandler, motorHandler } from './motor-handler';
export * from './pap-types';
