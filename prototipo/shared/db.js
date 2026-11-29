'use strict';
// Base de datos por servicio (APF3: "un esquema por servicio").
// Prototipo: un archivo SQLite por servicio usando node:sqlite (incluido en Node 22).
// Diseño objetivo: un esquema PostgreSQL por servicio con usuario propio.

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

function abrir(nombre) {
  const dir = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
  fs.mkdirSync(dir, { recursive: true });
  const archivo = path.join(dir, `${nombre}.db`);
  if (process.env.RESET_ON_START !== '0') {
    for (const ext of ['', '-wal', '-shm']) fs.rmSync(archivo + ext, { force: true });
  }
  const db = new DatabaseSync(archivo);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  // Transacción: o se guardan todos los cambios o ninguno (usado por el patrón outbox).
  db.tx = (fn) => {
    db.exec('BEGIN IMMEDIATE');
    try {
      const r = fn();
      db.exec('COMMIT');
      return r;
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  };
  return db;
}

module.exports = { abrir };
