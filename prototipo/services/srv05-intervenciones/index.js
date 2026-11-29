'use strict';
// SRV-05 Intervenciones y Seguimiento (Negocio): entrevistas, llamadas, tutorías, acuerdos y evolución.
// Límite: guarda intervenciones, pero NO cambia el estado del caso; lo comunica con el evento intervencion.registrada.
// Seguridad: descripción y acuerdos cifrados en reposo con AES-256-GCM (sección 11.4).

const crypto = require('node:crypto');
const { crearApp, HttpError, requerirRol } = require('../../shared/app');
const { abrir } = require('../../shared/db');
const { crearOutbox } = require('../../shared/outbox');
const { llamar, FalloTransitorio } = require('../../shared/cliente');

const TIPOS = ['ENTREVISTA', 'LLAMADA', 'TUTORIA', 'REUNION_FAMILIA', 'DERIVACION'];

function clave() {
  if (!process.env.DATA_KEY) throw new Error('DATA_KEY no configurado');
  return crypto.createHash('sha256').update(process.env.DATA_KEY).digest(); // 32 bytes
}
function cifrar(txt) {
  if (txt === null || txt === undefined || txt === '') return null;
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', clave(), iv);
  const enc = Buffer.concat([c.update(String(txt), 'utf8'), c.final()]);
  return `${iv.toString('base64')}.${c.getAuthTag().toString('base64')}.${enc.toString('base64')}`;
}
function descifrar(v) {
  if (!v) return null;
  const [iv, tag, enc] = v.split('.').map((x) => Buffer.from(x, 'base64'));
  const d = crypto.createDecipheriv('aes-256-gcm', clave(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
}

async function iniciar(puerto) {
  const app = crearApp('srv05-intervenciones');
  const db = abrir('srv05');
  db.exec(`
    CREATE TABLE intervenciones (intervencionId TEXT PRIMARY KEY, casoId TEXT, codigoEstudiante TEXT, tipo TEXT, fecha TEXT,
      descripcionCifrada TEXT, acuerdosCifrados TEXT, proximaRevision TEXT, registradoPor TEXT, rolRegistro TEXT,
      estado TEXT, creadoEn TEXT, correlationId TEXT);
    CREATE TABLE idempotencia (clave TEXT PRIMARY KEY, status INTEGER, respuesta TEXT, creadoEn TEXT);
  `);
  const outbox = crearOutbox(db, { publicador: 'srv05-intervenciones', log: app.log });
  let secuencia = 5520;

  // Verifica el caso en SRV-04 reenviando el token del usuario: SRV-04 aplica la autorización por objeto.
  async function obtenerCaso(ctx) {
    try {
      const r = await llamar({
        origen: 'srv05', servicio: 'srv04', metodo: 'GET', ruta: `/casos/${encodeURIComponent(ctx.params.id)}`,
        correlationId: ctx.correlationId, token: ctx.headers.authorization.slice(7), log: app.log, reintentos: 0, // cabe dentro de los 5 s de C-06
      });
      if (r.status === 404) throw new HttpError(404, 'Caso no encontrado', ctx.params.id);
      if (r.status === 403) throw new HttpError(403, 'Sin permiso', 'No tiene relación con este caso');
      if (r.status !== 200) throw new HttpError(502, 'Dependencia fallida', `SRV-04 respondió ${r.status}`);
      return r.body;
    } catch (e) {
      if (e instanceof FalloTransitorio) throw new HttpError(503, 'Servicio de casos no disponible', 'Intente nuevamente; su formulario se conserva');
      throw e;
    }
  }

  // C-06: POST /casos/{id}/intervenciones
  app.ruta('POST', '/casos/:id/intervenciones', async (ctx) => {
    requerirRol(ctx, 'TUTOR', 'ORIENTACION');
    const clave = ctx.headers['idempotency-key'];
    if (!clave) throw new HttpError(400, 'Falta Idempotency-Key', 'El portal genera la clave al abrir el formulario');
    const previa = db.prepare('SELECT * FROM idempotencia WHERE clave = ?').get(clave);
    if (previa) {
      app.log.warn('Intervención repetida con la misma Idempotency-Key: no se duplica', { correlationId: ctx.correlationId, idempotencyKey: clave });
      return { status: previa.status, body: JSON.parse(previa.respuesta), headers: { 'idempotent-replayed': 'true' } };
    }

    const b = ctx.body || {};
    const errores = [];
    if (!TIPOS.includes(b.tipo)) errores.push(`tipo debe ser uno de: ${TIPOS.join(', ')}`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b.fecha || '')) errores.push('fecha debe tener formato AAAA-MM-DD');
    if (!b.descripcion || String(b.descripcion).trim().length < 10) errores.push('descripcion es obligatoria (mínimo 10 caracteres)');
    if (b.proximaRevision && !/^\d{4}-\d{2}-\d{2}$/.test(b.proximaRevision)) errores.push('proximaRevision debe tener formato AAAA-MM-DD');
    if (errores.length) throw new HttpError(400, 'Datos de intervención inválidos', errores.join('; '), { errores });

    const caso = await obtenerCaso(ctx);
    if (['CERRADO'].includes(caso.estado)) throw new HttpError(409, 'Caso cerrado', `El caso ${caso.casoId} está CERRADO`);

    const intervencionId = `IN-${++secuencia}`;
    const ahora = new Date().toISOString();
    const respuesta = { intervencionId, casoId: caso.casoId, estadoCasoAlRegistrar: caso.estado };
    db.tx(() => {
      db.prepare('INSERT INTO intervenciones VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').run(intervencionId, caso.casoId, caso.codigo, b.tipo, b.fecha,
        cifrar(b.descripcion), cifrar(b.acuerdos), b.proximaRevision || null, ctx.user.sub, ctx.user.rol, 'VIGENTE', ahora, ctx.correlationId);
      outbox.agregar('intervencion.registrada', { intervencionId, casoId: caso.casoId, codigoEstudiante: caso.codigo, tipo: b.tipo, registradoPor: ctx.user.sub }, ctx.correlationId);
      db.prepare('INSERT INTO idempotencia VALUES (?,?,?,?)').run(clave, 201, JSON.stringify(respuesta), ahora);
    });
    return { status: 201, body: respuesta };
  });

  app.ruta('GET', '/casos/:id/intervenciones', async (ctx) => {
    requerirRol(ctx, 'TUTOR', 'ORIENTACION', 'DIRECTIVO');
    const caso = await obtenerCaso(ctx);
    const filas = db.prepare('SELECT * FROM intervenciones WHERE casoId = ? ORDER BY creadoEn').all(caso.casoId);
    return {
      body: filas.map((f) => {
        // Matriz de permisos (Tabla 24): el detalle de entrevistas de orientación solo lo ve orientación
        const ocultar = f.rolRegistro === 'ORIENTACION' && ctx.user.rol !== 'ORIENTACION';
        return {
          intervencionId: f.intervencionId, tipo: f.tipo, fecha: f.fecha, registradoPor: f.registradoPor, estado: f.estado,
          descripcion: ocultar ? '(reservado a orientación)' : descifrar(f.descripcionCifrada),
          acuerdos: descifrar(f.acuerdosCifrados), proximaRevision: f.proximaRevision,
        };
      }),
    };
  });

  // Solo para evidencia: muestra cómo queda el dato en la base (cifrado)
  app.ruta('GET', '/_evidencia/cifrado/:id', (ctx) => {
    const f = db.prepare('SELECT intervencionId, descripcionCifrada, acuerdosCifrados FROM intervenciones WHERE intervencionId = ?').get(ctx.params.id);
    if (!f) throw new HttpError(404, 'No encontrado');
    return { body: f };
  }, { auth: false });

  await app.escuchar(puerto);
  app.detenerExtra = () => outbox.detener();
  return app;
}

module.exports = { iniciar };
