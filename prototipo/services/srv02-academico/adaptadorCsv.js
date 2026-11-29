'use strict';
// Adaptador de archivos (APF3 6.5 "Integrar"): aísla el formato Excel/CSV del resto de la plataforma.
// Si en el futuro hay una interfaz autorizada de Cubicol, solo se reemplaza este adaptador.
// Formato esperado (encabezado obligatorio):
// codigo,dias_clase,inasistencias_injustificadas,tardanzas,areas_c,fecha_corte

const COLUMNAS = ['codigo', 'dias_clase', 'inasistencias_injustificadas', 'tardanzas', 'areas_c', 'fecha_corte'];

function parsear(texto) {
  const lineas = String(texto || '').replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
  if (!lineas.length) return { error: 'El archivo está vacío' };
  const enc = lineas[0].split(/[;,]/).map((c) => c.trim().toLowerCase());
  const faltan = COLUMNAS.filter((c) => !enc.includes(c));
  if (faltan.length) return { error: `Faltan columnas en el encabezado: ${faltan.join(', ')}` };
  const filas = lineas.slice(1).map((l, i) => {
    const v = l.split(/[;,]/).map((c) => c.trim());
    const o = { fila: i + 2 };
    enc.forEach((c, j) => { o[c] = v[j]; });
    return o;
  });
  return { filas };
}

const esEntero = (v) => /^\d+$/.test(String(v ?? ''));
const esFecha = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v ?? '')) && !Number.isNaN(Date.parse(v));

/** Valida una fila. `estudiantes` es un Map codigo -> registro de SRV-01 de la sección. */
function validarFila(f, estudiantes) {
  const errores = [];
  if (!/^E\d{4}-\d{4}$/.test(f.codigo || '')) errores.push('codigo con formato inválido (esperado E2026-0000)');
  else if (!estudiantes.has(f.codigo)) errores.push('codigo no existe en la sección (SRV-01)');
  for (const c of ['dias_clase', 'inasistencias_injustificadas', 'tardanzas', 'areas_c']) {
    if (!esEntero(f[c])) errores.push(`${c} debe ser un entero ≥ 0`);
  }
  if (esEntero(f.dias_clase) && Number(f.dias_clase) === 0) errores.push('dias_clase debe ser mayor que 0');
  if (esEntero(f.dias_clase) && esEntero(f.inasistencias_injustificadas) && Number(f.inasistencias_injustificadas) > Number(f.dias_clase)) {
    errores.push('inasistencias_injustificadas no puede superar dias_clase');
  }
  if (esEntero(f.areas_c) && Number(f.areas_c) > 12) errores.push('areas_c fuera de rango (0 a 12)');
  if (!esFecha(f.fecha_corte)) errores.push('fecha_corte debe tener formato AAAA-MM-DD');
  return errores;
}

module.exports = { parsear, validarFila, COLUMNAS };
