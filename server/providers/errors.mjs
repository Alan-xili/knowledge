export class AiError extends Error {
  constructor(code, message, status = 400, retryable = false, upstreamStatus) {
    super(message)
    Object.assign(this, { code, status, retryable, upstreamStatus })
  }
}
