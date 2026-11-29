'use strict';
// Registro de servicios (simula el "Registro de servicios" de la capa 2 del APF3).
// Cada componente es un servidor HTTP independiente con su propio puerto y su propia base de datos.
// Las URL se calculan en tiempo de ejecución a partir de INTERNAL_PORT_BASE.

const SERVICIOS = [
  { id: 'srv01', nombre: 'SRV-01 Estudiantes', offset: 1, version: '1.0.0', tipo: 'Aplicación', contratos: ['C-01'] },
  { id: 'srv02', nombre: 'SRV-02 Académico', offset: 2, version: '1.0.0', tipo: 'Aplicación', contratos: ['C-02'] },
  { id: 'srv03', nombre: 'SRV-03 Riesgo y Alertas', offset: 3, version: '1.0.0', tipo: 'Negocio', contratos: ['C-03'] },
  { id: 'srv04', nombre: 'SRV-04 Gestión de Casos', offset: 4, version: '1.0.0', tipo: 'Negocio', contratos: ['C-04', 'C-05'] },
  { id: 'srv05', nombre: 'SRV-05 Intervenciones y Seguimiento', offset: 5, version: '1.0.0', tipo: 'Negocio', contratos: ['C-06'] },
  { id: 'srv06', nombre: 'SRV-06 Notificaciones', offset: 6, version: '1.0.0', tipo: 'Infraestructura', contratos: [] },
  { id: 'srv07', nombre: 'SRV-07 Reportes', offset: 7, version: '1.0.0', tipo: 'Aplicación', contratos: [] },
  { id: 'srv08', nombre: 'SRV-08 Identidad y Auditoría', offset: 8, version: '1.0.0', tipo: 'Infraestructura', contratos: [] },
  { id: 'orq', nombre: 'ORQ Orquestador P-01', offset: 9, version: '1.0.0', tipo: 'Coordinación', contratos: [] },
  { id: 'bus', nombre: 'BUS Broker de mensajes', offset: 10, version: '1.0.0', tipo: 'Mensajería', contratos: [] },
  { id: 'obs', nombre: 'OBS Colector de logs y métricas', offset: 11, version: '1.0.0', tipo: 'Transversal', contratos: [] },
];

function base() {
  return Number(process.env.INTERNAL_PORT_BASE || 4100);
}

function puerto(id) {
  const s = SERVICIOS.find((x) => x.id === id);
  if (!s) throw new Error(`Servicio desconocido: ${id}`);
  return base() + s.offset;
}

function url(id) {
  return `http://127.0.0.1:${puerto(id)}`;
}

module.exports = { SERVICIOS, puerto, url };
