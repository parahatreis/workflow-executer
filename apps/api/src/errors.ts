export class ServiceError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly body?: Record<string, unknown>,
    /** Optional response headers (e.g. Retry-After for 429). */
    public readonly headers?: Record<string, string>
  ) {
    super(message);
    this.name = 'ServiceError';
  }
}
