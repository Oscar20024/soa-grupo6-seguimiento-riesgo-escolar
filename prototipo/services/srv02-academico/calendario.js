'use strict';
// Calendario escolar (lo administra SRV-02, dueño de la información académica).
// Fechas REFERENCIALES del año escolar 2026: deben validarse con la institución (en producción vendrían de Cubicol).
// Los días no laborables incluyen feriados y suspensiones de clase registradas por la institución.

const PERIODOS = [
  { id: '2026-B3', nombre: 'Tercer bimestre 2026', inicio: '2026-08-10', fin: '2026-10-16', noLaborables: ['2026-10-08'] },
  { id: '2026-B4', nombre: 'Cuarto bimestre 2026', inicio: '2026-10-26', fin: '2026-12-18', noLaborables: ['2026-12-08'] },
];

// Días de clase entre el inicio del periodo y la fecha de corte (lunes a viernes, sin días no laborables)
function diasDeClase(periodo, hasta) {
  const fin = hasta < periodo.fin ? hasta : periodo.fin;
  let n = 0;
  for (let d = new Date(`${periodo.inicio}T12:00:00Z`); d.toISOString().slice(0, 10) <= fin; d.setUTCDate(d.getUTCDate() + 1)) {
    const dow = d.getUTCDay();
    if (dow !== 0 && dow !== 6 && !periodo.noLaborables.includes(d.toISOString().slice(0, 10))) n++;
  }
  return n;
}

// Fecha de corte automática: hoy, sin pasar el fin del periodo
const corteDe = (periodo, hoy) => (hoy > periodo.fin ? periodo.fin : hoy);

module.exports = { PERIODOS, diasDeClase, corteDe };
