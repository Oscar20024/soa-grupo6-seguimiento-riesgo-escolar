'use strict';
// Reglas de riesgo RN-03 a RN-06 (Tabla 6 del APF3). Valores PRELIMINARES y configurables:
// si la institución cambia los umbrales, solo cambia esta configuración; el modelo BPMN no cambia.

const CONFIG = {
  inasistenciaMedioPct: 10, // RN-03: ≥10 % y <20 % → MEDIO
  inasistenciaAltoPct: 20, //  RN-03: ≥20 % → ALTO
  tardanzasBajo: 6, //         RN-04: ≥6 tardanzas → BAJO
  areasCMedio: 2, //           RN-05: 2 áreas con C → MEDIO
  areasCAlto: 3, //            RN-05: ≥3 áreas con C → ALTO
};

const RANGO = { SIN_RIESGO: 0, BAJO: 1, MEDIO: 2, ALTO: 3 };

function evaluar(ind, cfg = CONFIG) {
  const indicadores = [];
  const pct = Number(ind.pctInasistencias);
  if (pct >= cfg.inasistenciaAltoPct) indicadores.push({ regla: 'RN-03', nivel: 'ALTO', detalle: `${pct} % de inasistencias injustificadas` });
  else if (pct >= cfg.inasistenciaMedioPct) indicadores.push({ regla: 'RN-03', nivel: 'MEDIO', detalle: `${pct} % de inasistencias injustificadas` });
  if (Number(ind.tardanzas) >= cfg.tardanzasBajo) indicadores.push({ regla: 'RN-04', nivel: 'BAJO', detalle: `${ind.tardanzas} tardanzas` });
  const c = Number(ind.areasC);
  if (c >= cfg.areasCAlto) indicadores.push({ regla: 'RN-05', nivel: 'ALTO', detalle: `${c} áreas con calificación C` });
  else if (c >= cfg.areasCMedio) indicadores.push({ regla: 'RN-05', nivel: 'MEDIO', detalle: `${c} áreas con calificación C` });

  // RN-06: el nivel final es el del indicador más grave; dos o más MEDIO elevan a ALTO
  let nivel = indicadores.reduce((max, i) => (RANGO[i.nivel] > RANGO[max] ? i.nivel : max), 'SIN_RIESGO');
  const medios = indicadores.filter((i) => i.nivel === 'MEDIO').length;
  const reglas = indicadores.map((i) => i.regla);
  if (medios >= 2) { nivel = 'ALTO'; reglas.push('RN-06'); } else if (indicadores.length) reglas.push('RN-06');
  return { nivel, reglasActivadas: [...new Set(reglas)], indicadores };
}

module.exports = { evaluar, CONFIG, RANGO };
