// Load environment variables FIRST, before any other imports that use environment variables
import 'dotenv/config';

import * as fs from 'fs';
import * as path from 'path';
import { CodeReviewOrchestrator } from './orchestrator';
import { ReportGenerator } from './utils/report-generator';
import { logger } from './utils/logger';
import { formatError } from './utils/error-handler';

/**
 * Main entry point for the Claude Multi-Agent Code Review System
 * Usage: npm run dev <owner> <repo> <pr-number>
 */
async function main() {
  const [owner, repo, prStr] = process.argv.slice(2);

  try {
    // Validate command line arguments
    if (!owner || !repo || !prStr) {
      console.error('Usage: npm run dev <owner> <repo> <pr-number>');
      console.error('Example: npm run dev facebook react 12345');
      process.exit(1);
    }

    // Validate PR number is a positive integer
    const prNumber = parseInt(prStr, 10);
    if (isNaN(prNumber) || prNumber <= 0) {
      console.error(`Error: PR number must be a positive integer, got "${prStr}"`);
      process.exit(1);
    }

    // Validate authentication
    const hasApiKey = !!process.env.ANTHROPIC_API_KEY;
    const hasAwsAuth =
      !!process.env.AWS_ACCESS_KEY_ID &&
      !!process.env.AWS_SECRET_ACCESS_KEY;

    if (!hasApiKey && !hasAwsAuth) {
      console.error('Error: No authentication method configured');
      console.error('');
      console.error('Please configure ONE of the following:');
      console.error('');
      console.error('Option 1: Anthropic API');
      console.error('  ANTHROPIC_API_KEY=sk-ant-your-key-here');
      console.error('');
      console.error('Option 2: AWS Bedrock');
      console.error('  AWS_ACCESS_KEY_ID=your-access-key');
      console.error('  AWS_SECRET_ACCESS_KEY=your-secret-key');
      console.error('  AWS_REGION=us-east-1');
      process.exit(1);
    }

    // Log which authentication method is being used
    if (hasAwsAuth) {
      if (!process.env.AWS_REGION) {
        console.error('Error: AWS_REGION is required when using AWS authentication');
        process.exit(1);
      }
      logger.info('🔐 Using AWS Bedrock authentication');
    } else {
      logger.info('🔐 Using Anthropic API authentication');
    }

    // Validate ANTHROPIC_MODEL environment variable
    const model = process.env.ANTHROPIC_MODEL;
    if (!model) {
      console.error('Error: ANTHROPIC_MODEL environment variable is required');
      console.error('');
      console.error('Examples:');
      console.error('  Anthropic API: ANTHROPIC_MODEL=claude-sonnet-4-5-20250929');
      console.error('  AWS Bedrock: ANTHROPIC_MODEL=us.anthropic.claude-sonnet-4-5-20250929-v1:0');
      process.exit(1);
    }

    logger.info(`📋 Reviewing ${owner}/${repo}#${prNumber}`);
    logger.info(`🤖 Using model: ${model}`);

    // Create orchestrator instance
    // 10 minute timeout is safe with AbortController cancellation
    // Large PRs (190+ changes) need this time to analyze with 3 parallel agents
    const orchestrator = new CodeReviewOrchestrator({
      timeoutMs: 600000, // 10 minutes
      maxRetries: 2
    });

    // Review the pull request
    logger.info('🔍 Starting code review analysis...');
    const report = await orchestrator.reviewPullRequest(owner, repo, prNumber);

    // Create reports directory if it doesn't exist
    const reportsDir = path.join(process.cwd(), 'reports');
    if (!fs.existsSync(reportsDir)) {
      fs.mkdirSync(reportsDir, { recursive: true });
      logger.info(`📁 Created reports directory: ${reportsDir}`);
    }

    // Generate and save reports in all formats
    const reportGenerator = new ReportGenerator();

    // Create PR-specific directory to preserve multiple PR analyses
    const prReportsDir = path.join(reportsDir, `pr-${prNumber}`);
    if (!fs.existsSync(prReportsDir)) {
      fs.mkdirSync(prReportsDir, { recursive: true });
      logger.info(`📁 Created PR reports directory: ${prReportsDir}`);
    }

    // Generate Markdown report
    const mdReport = reportGenerator.generateMarkdownReport(report);
    const mdPath = path.join(prReportsDir, 'review-report.md');
    fs.writeFileSync(mdPath, mdReport, 'utf-8');
    logger.info(`✅ Generated Markdown report: ${mdPath}`);

    // Generate HTML report
    const htmlReport = reportGenerator.generateHTMLReport(report);
    const htmlPath = path.join(prReportsDir, 'review-report.html');
    fs.writeFileSync(htmlPath, htmlReport, 'utf-8');
    logger.info(`✅ Generated HTML report: ${htmlPath}`);

    // Generate JSON report
    const jsonReport = reportGenerator.generateJSONReport(report);
    const jsonPath = path.join(prReportsDir, 'review-report.json');
    fs.writeFileSync(jsonPath, jsonReport, 'utf-8');
    logger.info(`✅ Generated JSON report: ${jsonPath}`);

    logger.info('');
    logger.info('✨ Code review complete!');
    logger.info('');
    logger.info('📊 Reports generated:');
    logger.info(`  - JSON: ${jsonPath}`);
    logger.info(`  - Markdown: ${mdPath}`);
    logger.info(`  - HTML: ${htmlPath}`);
  } catch (error) {
    logger.error('Fatal error:', error);
    console.error('Error:', formatError(error));
    if (process.env.DEBUG) {
      if (error instanceof Error) {
        console.error('Stack:', error.stack);
      }
    }
    process.exit(1);
  }
}

main();
