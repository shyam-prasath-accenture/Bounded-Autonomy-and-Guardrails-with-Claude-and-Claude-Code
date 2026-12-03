/**
 * Code Quality Analyzer Agent
 * Specialized in identifying code smells, security issues, and best practice violations
 */

import type { AgentDefinition } from '@anthropic-ai/claude-agent-sdk';
import { CODE_QUALITY_ANALYZER_PROMPT } from '../prompts/index';

export const codeQualityAnalyzer: AgentDefinition = {
  description:
    'Analyzes pull request code for quality issues including security vulnerabilities, performance problems, maintainability concerns, and best practice violations. Uses JavaScript best practices skill to identify patterns and anti-patterns.',
  prompt: CODE_QUALITY_ANALYZER_PROMPT,
  model: 'inherit',
  tools: ['Read', 'Grep', 'Glob', 'Skill']
};
