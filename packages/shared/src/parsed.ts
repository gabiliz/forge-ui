/** What reading something from a person gives: a value, or a sentence that says what to change. */
export type Parsed<T> = { value: T; error: null } | { value: null; error: string };

export const parsed = <T>(value: T): Parsed<T> => ({ value, error: null });
export const failed = (error: string): Parsed<never> => ({ value: null, error });
