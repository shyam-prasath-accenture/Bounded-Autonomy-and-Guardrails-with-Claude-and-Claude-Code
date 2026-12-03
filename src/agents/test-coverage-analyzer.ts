/**
 * Test Coverage Analyzer Agent
 * Specialized in identifying untested code paths and test coverage gaps
 */

import type { AgentDefinition } from '@anthropic-ai/claude-agent-sdk';
import { TEST_COVERAGE_ANALYZER_PROMPT } from '../prompts/index';

export const testCoverageAnalyzer: AgentDefinition = {
  description:
    'Evaluates test coverage in pull request changes, identifying untested functions, missing edge cases, and gaps in test assertions. Recommends high-priority test cases that should be added.',
  prompt: TEST_COVERAGE_ANALYZER_PROMPT,
  model: 'inherit',
  tools: ['Read', 'Grep', 'Glob', 'Skill']
};
