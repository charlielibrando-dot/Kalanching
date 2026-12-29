export type Val = string | number | null;
export interface Stmt { sql: string; values?: Val[] }

export interface Db {
  query<T>(sql: string, values?: Val[]): Promise<T[]>;
  /** Runs all statements in one atomic transaction. */
  batch(statements: Stmt[]): Promise<void>;
}
