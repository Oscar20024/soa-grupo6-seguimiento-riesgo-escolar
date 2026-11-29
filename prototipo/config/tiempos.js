'use strict';
// Valores de confiabilidad tomados de la Tabla 20 del APF3.
// ESCALA_TIEMPO permite acelerar todo para pruebas automáticas (por defecto 1 = valores reales del diseño).

function escala() {
  return Number(process.env.ESCALA_TIEMPO || 1);
}
const ms = (v) => Math.max(1, Math.round(v * escala()));

module.exports = {
  // Timeouts por contrato (Tabla 20)
  timeout: () => ({ 'C-01': ms(3000), 'C-02': ms(5000), 'C-03': ms(5000), 'C-04': ms(3000), 'C-06': ms(5000), interno: ms(3000) }),
  // Reintentos: espera(n) = base × 2^(n-1) + aleatorio(0..jitter)  → 2 s, 4 s, 8 s
  backoffBaseMs: () => ms(2000),
  backoffJitterMs: () => ms(1000),
  reintentos: () => ({ 'C-01': 3, 'C-02': 3, 'C-03': 2, 'C-04': 3, interno: 2 }),
  // Interruptor de circuito: 5 fallos consecutivos → abierto 60 s
  circuitoFallos: 5,
  circuitoAbiertoMs: () => ms(60000),
  // BUS: reintentos de entrega 1, 5, 15, 30 y 60 "minutos". BUS_MINUTO_MS define cuánto dura un minuto en la demo.
  busMinutoMs: () => Math.max(1, Math.round(Number(process.env.BUS_MINUTO_MS || 400) * escala())),
  busReintentosMin: [1, 5, 15, 30, 60],
  busTimeoutMs: () => ms(3000),
  // ORQ: cada cuánto reintenta instancias "en espera de datos" y compensaciones PENDIENTE_ASIGNACION
  // (APF3: cada hora; en demo 30 s)
  reintentoEsperaMs: () => Math.max(1, Math.round(Number(process.env.REINTENTO_ESPERA_MS || 30000) * escala())),
  // Respuesta perdida simulada (E-06): SRV-04 tarda más que el timeout de C-04
  respuestaPerdidaMs: () => ms(4000),
};
