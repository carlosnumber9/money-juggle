export const BANK_CONNECTION_STATUS_MESSAGES: Record<string, string> = {
  "reconnection-required":
    "El acceso al banco ya no es válido. Vuelve a autorizar la conexión.",
  "account-match-required":
    "El banco ha autorizado el acceso. Revisa la correspondencia de las cuentas para completar la reconexión y conservar el histórico.",
  "account-not-accessible":
    "El banco no permite acceder a la cuenta. Revisa los permisos de la conexión.",
  "reconnection-unavailable":
    "Esta conexión ya no se puede reconectar. Vuelve a Ajustes para comprobar su estado.",
  "connection-busy":
    "La conexión se está procesando. Espera unos instantes y vuelve al panel.",
  linked: "Banco conectado. Ya puedo ver las cuentas autorizadas.",
  "provider-cancelled": "La conexión se canceló antes de autorizar el acceso.",
  "provider-error": "Enable Banking devolvió un error durante la conexión.",
  "redirect-uri-not-allowed":
    "La URL de retorno no está autorizada en Enable Banking.",
  "no-accounts-added":
    "No hay cuentas permitidas para esta aplicación de Enable Banking.",
  "wrong-aspsp": "Enable Banking no aceptó el banco seleccionado.",
  "provider-access-denied":
    "La aplicación no tiene acceso al servicio solicitado en Enable Banking.",
  "wrong-request-parameters":
    "Enable Banking no aceptó los parámetros de la solicitud.",
  "authorization-code-error":
    "El código de autorización no es válido o ha caducado.",
  "psu-header-error":
    "Enable Banking requiere datos adicionales del navegador para esta operación.",
  "aspsp-error": "El banco devolvió un error durante la autorización.",
  "aspsp-rate-limited": "El banco ha limitado temporalmente las solicitudes.",
  "aspsp-timeout": "El banco tardó demasiado en responder.",
  "provider-authentication-error":
    "Enable Banking rechazó la autenticación de la aplicación.",
  "server-config-error": "Falta configuración privada en el servidor.",
  "connection-start-error": "No se pudo iniciar la conexión bancaria.",
  "login-required": "Inicia sesión para gestionar la conexión bancaria.",
  "not-allowed": "No tienes permiso para gestionar la conexión bancaria.",
  "callback-error": "No se pudo completar la conexión bancaria.",
  "invalid-state":
    "La respuesta del banco no coincide con una conexión iniciada.",
  "missing-code":
    "La respuesta del banco no incluyó el código de autorización.",
  "missing-state": "La respuesta del banco no incluyó el estado de seguridad."
};
