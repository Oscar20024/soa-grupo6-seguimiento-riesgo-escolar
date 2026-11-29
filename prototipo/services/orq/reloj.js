'use strict';
// Reloj simulado del ORQ: permite "adelantar días" en la demo para mostrar plazos (RN-08),
// recordatorios y escalamiento (RN-10) y revisiones quincenales (RN-09) sin esperar semanas.

const DIA = 86_400_000;
const LIMA = -5 * 3_600_000; // America/Lima, sin horario de verano

let offsetMs = 0;
const ahora = () => Date.now() + offsetMs;
const avanzar = (dias) => { offsetMs += dias * DIA; return ahora(); };
const offsetDias = () => Math.round((offsetMs / DIA) * 100) / 100;

function fechaLima(ms) {
  return new Date(ms + LIMA).toISOString().slice(0, 10);
}

// RN-08: plazo en días hábiles (lunes a viernes), vence a las 23:59 hora de Lima
function sumarDiasHabiles(ms, n) {
  let d = ms;
  let contados = 0;
  while (contados < n) {
    d += DIA;
    const dow = new Date(d + LIMA).getUTCDay();
    if (dow !== 0 && dow !== 6) contados++;
  }
  return `${fechaLima(d)}T23:59:00-05:00`;
}

module.exports = { ahora, avanzar, offsetDias, fechaLima, sumarDiasHabiles, DIA, reiniciar: () => { offsetMs = 0; } };
