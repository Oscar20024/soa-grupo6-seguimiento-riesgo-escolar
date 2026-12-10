'use strict';
// ADAPTADOR SIMULADO (mock) de la mesa de ayuda (Jira Service Management).
// No se conecta a Jira: guarda el ticket en la base de SRV-08 y devuelve una clave con el formato de Jira
// (proyecto SOP, p. ej. SOP-1001) y los estados de su flujo por defecto (Por hacer → En curso → Resuelto).
// Para producción se reemplaza por un adaptador que llame a la API REST de Jira (POST /rest/api/3/issue)
// sin cambiar las rutas de SRV-08 ni el portal (mismo patrón que el adaptador de correo de SRV-06).

const ESTADOS = ['POR_HACER', 'EN_CURSO', 'RESUELTO'];
const CATEGORIAS = {
  ACCESO: 'Acceso y contraseña',
  CUENTA: 'Cuentas y permisos',
  DATOS: 'Datos de estudiantes o secciones',
  ERROR: 'Error del sistema',
  MEJORA: 'Sugerencia de mejora',
  OTRO: 'Otro',
};
const PRIORIDADES = ['BAJA', 'MEDIA', 'ALTA'];

function crearAdaptadorJira(db, log) {
  db.exec(`CREATE TABLE IF NOT EXISTS tickets (clave TEXT PRIMARY KEY, numero INTEGER UNIQUE, creadoEn TEXT, actualizadoEn TEXT,
    solicitante TEXT, contacto TEXT, categoria TEXT, prioridad TEXT, asunto TEXT, descripcion TEXT, estado TEXT,
    responsable TEXT, comentario TEXT, correlationId TEXT)`);
  return {
    tipo: 'MOCK',
    crear({ solicitante, contacto, categoria, prioridad, asunto, descripcion, correlationId }) {
      const n = (db.prepare('SELECT MAX(numero) AS n FROM tickets').get().n || 1000) + 1;
      const clave = `SOP-${n}`;
      const ahora = new Date().toISOString();
      db.prepare(`INSERT INTO tickets (clave,numero,creadoEn,actualizadoEn,solicitante,contacto,categoria,prioridad,asunto,descripcion,estado,correlationId)
        VALUES (?,?,?,?,?,?,?,?,?,?,'POR_HACER',?)`).run(clave, n, ahora, ahora, solicitante, contacto, categoria, prioridad, asunto, descripcion, correlationId);
      log.info('Ticket creado en la mesa de ayuda (Jira de prueba)', { correlationId, objeto: clave, categoria, prioridad });
      return this.obtener(clave);
    },
    obtener: (clave) => db.prepare('SELECT * FROM tickets WHERE clave = ?').get(String(clave || '').toUpperCase()),
    listar: () => db.prepare('SELECT * FROM tickets ORDER BY numero DESC LIMIT 200').all(),
    transicion(clave, estado, { responsable, comentario, correlationId }) {
      const ahora = new Date().toISOString();
      db.prepare('UPDATE tickets SET estado = ?, responsable = COALESCE(?, responsable), comentario = COALESCE(?, comentario), actualizadoEn = ? WHERE clave = ?')
        .run(estado, responsable || null, comentario || null, ahora, clave);
      log.info('Ticket actualizado en la mesa de ayuda (Jira de prueba)', { correlationId, objeto: clave, estado });
      return this.obtener(clave);
    },
  };
}

module.exports = { crearAdaptadorJira, ESTADOS, CATEGORIAS, PRIORIDADES };
