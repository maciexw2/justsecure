export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export class RedirectError extends Error {
  constructor() {
    super("Your session has expired. Sign in again.");
  }
}
