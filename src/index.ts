/**
 * Library entry point: the same record → synthesize → simulate → verify
 * functions the CLI and the MCP server call. None of them signs or submits
 * anything; installing a rule stays a separate, human-run CLI step.
 */

export {
  pipelineRecord,
  pipelineSimulate,
  pipelineSynthesize,
  pipelineVerifyScenarios,
  recordedTxToJson,
  type RecordPipelineInput,
  type SimulatePipelineInput,
  type SimulatePipelineResult,
  type SynthPipelineInput,
  type SynthPipelineResult,
  type VerifyScenariosResult,
} from './pipeline.js';
export { synthesize, SynthError } from './synthesizer.js';
export { simulateCall, buildScenarios, renderReport } from './simulate.js';
export {
  parseEmittedContextRule,
  parseOnChainSnapshot,
  diffEmittedVsOnChain,
  verifyAgainstSnapshot,
} from './verify/diff.js';
export { fetchOnChainSnapshot } from './verify/fetch.js';
export { RecorderError, type RecorderErrorCode } from './sources/errors.js';
export { DEFAULT_SYNTH_CONFIG } from './types.js';
export type * from './types.js';
