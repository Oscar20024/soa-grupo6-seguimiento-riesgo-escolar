'use strict';
// ADAPTADOR SIMULADO (mock) del servidor de correo SMTP institucional.
// No envía correos reales: registra el envío y puede fallar a voluntad para demostrar E-04.
// (Además, Render bloquea los puertos SMTP en el plan gratuito.)
// Para producción se reemplaza por un adaptador SMTP real sin cambiar SRV-06.

function crearAdaptadorCorreo(fallas, log) {
  return {
    tipo: 'MOCK',
    async enviar({ para, asunto, cuerpo, correlationId }) {
      if (fallas.correoCaido) {
        throw new Error('SMTP simulado no disponible (421 Service not available)');
      }
      log.info('Correo enviado (servidor de correo de prueba)', { correlationId, para, asunto, longitud: cuerpo.length });
      return { idMensaje: `mock-${Date.now()}` };
    },
  };
}

module.exports = { crearAdaptadorCorreo };
