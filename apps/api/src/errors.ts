/** An expected failure, sent to the client as `{ error, message, details }`. */
export class HttpError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details: string[] | undefined;

  constructor(statusCode: number, code: string, message: string, details?: string[]) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export const notFound = (what: string) => new HttpError(404, 'not_found', `${what} not found.`);
