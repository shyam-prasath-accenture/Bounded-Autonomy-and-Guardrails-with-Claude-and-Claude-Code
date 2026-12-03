/**
 * Custom error class for review operations
 */
export class ReviewError extends Error {
  constructor(
    message: string,
    public code: string,
    public metadata?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ReviewError';
    Error.captureStackTrace(this, ReviewError);
  }
}

/**
 * Error codes for the review system
 */
export const ErrorCodes = {
  // Configuration errors
  MISSING_API_KEY: 'MISSING_API_KEY',
  MISSING_GITHUB_TOKEN: 'MISSING_GITHUB_TOKEN',
  INVALID_CONFIG: 'INVALID_CONFIG',

  // GitHub errors
  PR_NOT_FOUND: 'PR_NOT_FOUND',
  FILE_NOT_FOUND: 'FILE_NOT_FOUND',
  GITHUB_API_ERROR: 'GITHUB_API_ERROR',
  RATE_LIMITED: 'RATE_LIMITED',

  // Agent errors
  AGENT_TIMEOUT: 'AGENT_TIMEOUT',
  AGENT_FAILED: 'AGENT_FAILED',
  STRUCTURED_OUTPUT_FAILED: 'STRUCTURED_OUTPUT_FAILED',

  // General errors
  RETRY_EXHAUSTED: 'RETRY_EXHAUSTED',
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  UNKNOWN_ERROR: 'UNKNOWN_ERROR'
} as const;

export type ErrorCode = typeof ErrorCodes[keyof typeof ErrorCodes];

/**
 * Determine if an error is retryable
 *
 * Permanent errors should never be retried:
 * - Configuration errors (missing API key, invalid config)
 * - Validation errors (invalid report structure, bad schema)
 * - Invalid tool names or authentication failures
 *
 * Transient errors that MAY be retried:
 * - Timeout (query took too long, may succeed on retry with same/increased timeout)
 * - Rate limiting (temporary API quota exhaustion)
 * - GitHub API errors (temporary network/server issues)
 *
 * @param error - The error to check
 * @returns true if the error might be transient and worth retrying
 */
export function isRetryableError(error: unknown): boolean {
  if (!isReviewError(error)) {
    return false;
  }

  // Permanent errors - never retry
  const permanentCodes = [
    'MISSING_API_KEY',
    'MISSING_GITHUB_TOKEN',
    'INVALID_CONFIG',
    'VALIDATION_FAILED',
    'STRUCTURED_OUTPUT_FAILED'
  ] as const;

  if (permanentCodes.includes(error.code as never)) {
    return false;
  }

  // Transient errors - may retry
  const retryableCodes = [
    'AGENT_TIMEOUT',
    'RATE_LIMITED',
    'GITHUB_API_ERROR',
    'AGENT_FAILED'
  ] as const;

  return retryableCodes.includes(error.code as never);
}

/**
 * Retry utility with exponential backoff
 *
 * This function implements the retry pattern with exponential backoff and jitter.
 * Only retries errors marked as retryable.
 *
 * Algorithm:
 * 1. Try to execute the function
 * 2. If it succeeds, return the result
 * 3. If it fails with a non-retryable error, throw immediately
 * 4. If it fails with a retryable error and retries remain:
 *    - Calculate backoff delay: delayMs * 2^(attempt - 1)
 *    - Add jitter (random 0-100ms) to prevent thundering herd
 *    - Wait for the calculated duration
 *    - Retry
 * 5. If all retries exhausted, throw ReviewError with RETRY_EXHAUSTED code
 *
 * @param fn - Async function to retry
 * @param maxRetries - Maximum number of retries (default: 3)
 * @param delayMs - Base delay in milliseconds (default: 1000)
 * @returns The result of the successful function execution
 * @throws Original error if not retryable
 * @throws ReviewError with RETRY_EXHAUSTED code if retryable errors exhaust retries
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  delayMs: number = 1000
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      // If error is not retryable, throw immediately
      if (!isRetryableError(error)) {
        throw error;
      }

      // If this was the last attempt, throw RETRY_EXHAUSTED
      if (attempt >= maxRetries) {
        throw new ReviewError(
          `Operation failed after ${maxRetries} retries`,
          ErrorCodes.RETRY_EXHAUSTED,
          { lastError, maxRetries }
        );
      }

      // Calculate exponential backoff with jitter
      const backoffMs = delayMs * Math.pow(2, attempt - 1);
      const jitterMs = Math.random() * 100;
      const totalDelayMs = backoffMs + jitterMs;

      // Sleep before retrying
      await new Promise(resolve => setTimeout(resolve, totalDelayMs));
    }
  }

  // Should never reach here, but just in case
  throw new ReviewError(
    `Operation failed after ${maxRetries} retries`,
    ErrorCodes.RETRY_EXHAUSTED,
    { lastError, maxRetries }
  );
}

/**
 * Wrap an async function with timeout and AbortController support
 *
 * This function races the provided function against a timeout.
 * When timeout fires, it signals the AbortController to cancel the SDK operation.
 * Whichever completes first wins. Properly clears timeout timers using finally.
 *
 * @param fn - Async function to wrap
 * @param timeoutMs - Timeout in milliseconds
 * @param errorMessage - Custom error message
 * @param abortController - Optional AbortController to signal cancellation to SDK
 * @returns The result of the function if it completes before timeout
 * @throws ReviewError with AGENT_TIMEOUT code if timeout is reached
 */
export async function withTimeout<T>(
  fn: () => Promise<T>,
  timeoutMs: number,
  errorMessage: string = 'Operation timed out',
  abortController?: AbortController
): Promise<T> {
  let timeoutHandle: NodeJS.Timeout | null = null;

  try {
    const timeoutPromise = new Promise<T>((_resolve, reject) => {
      timeoutHandle = setTimeout(() => {
        // Signal abort to SDK before rejecting, ensuring query cleanup
        if (abortController) {
          abortController.abort();
        }

        reject(
          new ReviewError(
            errorMessage,
            ErrorCodes.AGENT_TIMEOUT,
            { timeoutMs }
          )
        );
      }, timeoutMs);
    });

    return await Promise.race([fn(), timeoutPromise]);
  } finally {
    // Clear the timeout if it hasn't fired yet
    if (timeoutHandle !== null) {
      clearTimeout(timeoutHandle);
    }
  }
}

/**
 * Check if an error is a ReviewError
 */
export function isReviewError(error: unknown): error is ReviewError {
  return error instanceof ReviewError;
}

/**
 * Format error for logging/display
 */
export function formatError(error: unknown): string {
  if (isReviewError(error)) {
    return `[${error.code}] ${error.message}`;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}