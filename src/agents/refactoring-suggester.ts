/**
 * Refactoring Suggester Agent
 * Specialized in identifying refactoring opportunities and architectural improvements
 */

import type { AgentDefinition } from '@anthropic-ai/claude-agent-sdk';
import { REFACTORING_SUGGESTER_PROMPT } from '../prompts/index';

export const refactoringSuggester: AgentDefinition = {
  description:
    'Identifies refactoring opportunities in pull request code including extract function, rename, modernize syntax, simplify logic, and apply design patterns. Focuses on improving code maintainability and readability.',
  prompt: REFACTORING_SUGGESTER_PROMPT,
  model: 'inherit',
  tools: ['Read', 'Grep', 'Glob', 'Skill']
};
