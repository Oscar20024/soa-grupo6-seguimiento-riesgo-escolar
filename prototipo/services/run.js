'use strict';
// Ningún rechazo no capturado debe detener todos los componentes: se registra y el proceso sigue.
process.on('unhandledRejection', (e) => console.error(JSON.stringify({ ts: new Date().toISOString(), nivel: 'ERROR', servicio: 'proceso', mensaje: 'Rechazo no capturado', error: String(e && e.stack || e) })));
// Ejecuta UN componente en su propio proceso (MODO=separado o ejecución individual).
// Uso: node services/run.js srv04
const registro = require('../config/servicios');

const MODULOS = {
  obs: './obs', srv08: './srv08-identidad', bus: './bus', srv01: './srv01-estudiantes', srv02: './srv02-academico',
  srv03: './srv03-riesgo', srv04: './srv04-casos', srv05: './srv05-intervenciones', srv06: './srv06-notificaciones',
  srv07: './srv07-reportes', orq: './orq',
};

const id = process.argv[2];
if (!MODULOS[id]) { console.error(`Componente desconocido: ${id}`); process.exit(1); }
require(MODULOS[id]).iniciar(registro.puerto(id))
  .then(() => process.send && process.send('listo'))
  .catch((e) => { console.error(e); process.send && process.send(String(e.message)); process.exit(1); });
