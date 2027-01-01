/** Lo que usa server/db.mjs de `node:sqlite`, sobre SQLite compilado para el navegador */
import initSqlJs from "sql.js";
import wasm from "sql.js/dist/sql-wasm-browser.wasm?url";

const { Database } = await initSqlJs({ locateFile: () => wasm });

export class DatabaseSync {
  #db;
  #copias = 0;
  constructor(datos) {
    this.#db = new Database(datos === ":memory:" ? null : datos);
  }
  exec(sql) {
    this.#db.exec(sql);
  }
  /** Al copiarla se cierra y se vuelve a abrir, por eso las consultas se preparan de nuevo */
  copia() {
    const datos = this.#db.export();
    this.#db.exec("PRAGMA foreign_keys=ON");
    this.#copias++;
    return datos;
  }
  prepare(sql) {
    let consulta, copias;
    const lista = () => {
      if (copias !== this.#copias) {
        consulta = this.#db.prepare(sql);
        copias = this.#copias;
      }
      return consulta;
    };
    const filas = (valores, tope = Infinity) => {
      const q = lista();
      const todas = [];
      q.bind(valores);
      while (todas.length < tope && q.step()) todas.push(q.getAsObject());
      q.reset();
      return todas;
    };
    return {
      run: (...valores) => {
        lista().run(valores);
        const changes = this.#db.getRowsModified();
        const [[lastInsertRowid]] = this.#db.exec(
          "SELECT last_insert_rowid()",
        )[0].values;
        return { changes, lastInsertRowid };
      },
      get: (...valores) => filas(valores, 1)[0],
      all: (...valores) => filas(valores),
    };
  }
}
