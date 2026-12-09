import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** D1 falsa sobre node:sqlite: lo justo para probar las rutas con SQL real. */
type Valor = string | number | null;

class Sentencia {
  constructor(
    private db: DatabaseSync,
    readonly sql: string,
    private params: Valor[] = [],
  ) {}
  bind(...params: Valor[]) {
    return new Sentencia(this.db, this.sql, params);
  }
  private filas() {
    return (this.db.prepare(this.sql).all(...this.params) as Record<string, unknown>[]).map((f) => ({ ...f }));
  }
  async first<T>(col?: string): Promise<T | null> {
    const f = this.filas()[0];
    if (!f) return null;
    return (col ? f[col] : f) as T;
  }
  async all<T>() {
    return { results: this.filas() as T[], success: true, meta: {} };
  }
  async run() {
    const info = this.db.prepare(this.sql).run(...this.params);
    return { results: [], success: true, meta: { changes: Number(info.changes), last_row_id: Number(info.lastInsertRowid) } };
  }
  ejecutar() {
    return /^\s*select/i.test(this.sql) ? this.all() : this.run();
  }
}

export function crearD1(): D1Database {
  const db = new DatabaseSync(':memory:');
  const dir = join(import.meta.dirname, '..', '..', 'migrations');
  for (const archivo of readdirSync(dir).sort()) db.exec(readFileSync(join(dir, archivo), 'utf8'));

  const d1 = {
    prepare: (sql: string) => new Sentencia(db, sql),
    async batch(sentencias: Sentencia[]) {
      db.exec('BEGIN');
      try {
        const out = [];
        for (const s of sentencias) out.push(await s.ejecutar());
        db.exec('COMMIT');
        return out;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
    async exec(sql: string) {
      db.exec(sql);
      return { count: 1, duration: 0 };
    },
    _sqlite: db,
  };
  return d1 as unknown as D1Database;
}
