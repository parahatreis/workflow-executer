export class ServiceError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly body?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ServiceError';
  }
}
