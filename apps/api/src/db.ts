import type { Pool, PoolClient, QueryResultRow } from 'pg'

export type QueryResult<R> = { rows: R[]; rowCount: number }

export type Queryable = {
  query<R extends QueryResultRow = QueryResultRow>(text: string, values?: unknown[]): Promise<QueryResult<R>>
}

export type Db = Queryable & {
  transaction<T>(fn: (tx: Queryable) => Promise<T>, options?: { isolationLevel?: 'repeatable read' }): Promise<T>
}

export function createDb(pool: Pool): Db {
  return {
    query: (text, values) => pool.query(text, values as never) as never,
    async transaction(fn, options) {
      const client = await pool.connect()
      try {
        await client.query(options?.isolationLevel ? `BEGIN ISOLATION LEVEL ${options.isolationLevel.toUpperCase()}` : 'BEGIN')
        const result = await fn(wrap(client))
        await client.query('COMMIT')
        return result
      } catch (error) {
        await client.query('ROLLBACK')
        throw error
      } finally {
        client.release()
      }
    },
  }
}

const wrap = (client: PoolClient): Queryable => ({
  query: (text, values) => client.query(text, values as never) as never,
})
