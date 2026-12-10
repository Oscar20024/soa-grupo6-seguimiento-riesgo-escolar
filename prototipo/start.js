'use strict';
// Ningún rechazo no capturado debe detener todos los componentes: se registra y el proceso sigue.
process.on('unhandledRejection', (e) => console.error(JSON.stringify({ ts: new Date().toISOString(), nivel: 'ERROR', servicio: 'proceso', mensaje: 'Rechazo no capturado', error: String(e && e.stack || e) })));
// Arranque del prototipo.
//  MODO=unico   (por defecto; el que se usa con el túnel y en el VPS): todos los componentes en un mismo proceso Node,
//               pero CADA UNO con su propio servidor HTTP, puerto y base de datos; se comunican por HTTP.
//               Motivo: el plan gratuito de Render tiene 512 MB y no permite red privada entre servicios gratuitos.
//  MODO=separado: cada componente en su propio proceso del sistema operativo (más cercano a producción).

const crypto = require('node:crypto');
const path = require('node:path');
const { fork } = require('node:child_process');
const registro = require('./config/servicios');

const ORDEN = ['obs', 'srv08', 'bus', 'srv01', 'srv02', 'srv03', 'srv04', 'srv05', 'srv06', 'srv07', 'orq'];
const MODULOS = {
  obs: './services/obs', srv08: './services/srv08-identidad', bus: './services/bus',
  srv01: './services/srv01-estudiantes', srv02: './services/srv02-academico', srv03: './services/srv03-riesgo',
  srv04: './services/srv04-casos', srv05: './services/srv05-intervenciones', srv06: './services/srv06-notificaciones',
  srv07: './services/srv07-reportes', orq: './services/orq',
};

function prepararEntorno() {
  // Secretos: se leen de variables de entorno; si faltan (desarrollo local) se generan al azar en memoria.
  for (const k of ['JWT_SECRET', 'SERVICE_CLIENT_SECRET', 'DATA_KEY']) {
    if (!process.env[k]) process.env[k] = crypto.randomBytes(32).toString('hex');
  }
  if (!process.env.DEMO_PASSWORD && process.env.RENDER) {
    // En la URL pública no se permite la contraseña por defecto
    throw new Error('Defina DEMO_PASSWORD en las variables de entorno de Render antes de desplegar');
  }
  if (!process.env.DEMO_PASSWORD) {
    process.env.DEMO_PASSWORD = 'demo2026'; // contraseña FICTICIA solo para usuarios de prueba
    process.env.DEMO_PASSWORD_DEFECTO = '1'; // solo en local: el portal puede mostrarla como ayuda
    console.warn('[start] DEMO_PASSWORD no definido: se usa la contraseña de demostración por defecto');
  }
}

async function levantarServicios(modo) {
  const instancias = [];
  if (modo === 'separado') {
    for (const id of ORDEN) {
      const hijo = fork(path.join(__dirname, 'services', 'run.js'), [id], { env: process.env, stdio: 'inherit' });
      await new Promise((ok, mal) => { hijo.once('message', (m) => (m === 'listo' ? ok() : mal(new Error(m)))); hijo.once('exit', (c) => mal(new Error(`${id} terminó con código ${c}`))); });
      instancias.push({ servicio: id, detener: async () => { hijo.kill(); await new Promise((ok) => (hijo.exitCode !== null ? ok() : hijo.once('exit', ok))); } });
    }
  } else {
    for (const id of ORDEN) instancias.push(await require(MODULOS[id]).iniciar(registro.puerto(id)));
  }
  return instancias;
}

async function detenerServicios(instancias) {
  for (const i of [...instancias].reverse()) { i.detenerExtra && i.detenerExtra(); await i.detener(); }
  require('./shared/db').cerrarTodas();
  require('./shared/cliente').reiniciarCircuitos();
}

async function iniciarSistema({ modo = process.argv.includes('--separado') ? 'separado' : (process.env.MODO || 'unico'), puerto = Number(process.env.PORT || 3000) } = {}) {
  prepararEntorno();
  let servicios = await levantarServicios(modo);
  let reiniciando = null;
  const sembrar = () => (process.env.SEMILLA !== '0' ? require('./semilla').sembrar(puerto) : Promise.resolve());

  // Reinicio de la demostración: detiene los componentes internos, recrea sus bases con los datos
  // iniciales y vuelve a sembrar por el flujo real. El gateway sigue atendiendo (las sesiones no se pierden).
  async function reiniciarDatos() {
    if (reiniciando) return reiniciando;
    reiniciando = (async () => {
      console.log('[start] Reiniciando datos de demostración…');
      await detenerServicios(servicios);
      servicios = await levantarServicios(modo);
      await sembrar();
      console.log('[start] Datos de demostración restablecidos');
    })().finally(() => { reiniciando = null; });
    return reiniciando;
  }

  const gw = await require('./services/gateway').iniciar(puerto, process.env.HOST || '0.0.0.0', { reiniciarDatos }); // HOST=127.0.0.1 con túnel
  sembrar().catch((e) => console.error('[semilla] No se pudieron cargar los datos iniciales:', e.message));
  console.log(`[start] Prototipo SOA P-01 listo en http://localhost:${puerto} (modo ${modo}; servicios internos en puertos ${registro.puerto('srv01')}-${registro.puerto('obs')})`);
  return {
    puerto,
    reiniciarDatos,
    detener: async () => { await gw.detener(); await detenerServicios(servicios); },
  };
}

if (require.main === module) {
  iniciarSistema().catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { iniciarSistema };
