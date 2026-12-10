// Configuración leída de variables de entorno (ver .env.example).

function opcional(nombre: string, porDefecto = ""): string {
  return process.env[nombre]?.trim() || porDefecto;
}

export const config = {
  puerto: Number(opcional("PORT", "3000")),

  // WhatsApp Cloud API (Meta)
  whatsappToken: opcional("WHATSAPP_TOKEN"),
  whatsappPhoneNumberId: opcional("WHATSAPP_PHONE_NUMBER_ID"),
  whatsappVerifyToken: opcional("WHATSAPP_VERIFY_TOKEN"),
  metaAppSecret: opcional("META_APP_SECRET"),
  whatsappCuentaId: opcional("WHATSAPP_CUENTA_ID"),
  graphApiVersion: opcional("GRAPH_API_VERSION", "v25.0"),

  // Plantillas aprobadas en WhatsApp Manager
  plantillaBienvenida: opcional("PLANTILLA_BIENVENIDA", "bienvenida_candidato"),
  plantillaAvisoOficina: opcional("PLANTILLA_AVISO_OFICINA", "aviso_nuevo_candidato"),
  plantillaRecordatorio: opcional("PLANTILLA_RECORDATORIO", "recordatorio_entrevista"),
  // Nombre con el que se presenta el agente.
  nombreAsistente: opcional("NOMBRE_ASISTENTE", "Susy"),
  idiomaPlantillas: opcional("IDIOMA_PLANTILLAS", "es_MX"),

  // Claude
  modelo: opcional("CLAUDE_MODEL", "claude-opus-5-5"),
  esfuerzo: opcional("CLAUDE_EFFORT", "medium") as "low" | "medium" | "high",

  // Seguridad del endpoint que usa Make para mandar leads de formularios
  clavePanel: opcional("CLAVE_PANEL"),

  // Archivos
  carpetaDatos: opcional("DATA_DIR", "./data"),
  archivoClientes: opcional("CLIENTES_FILE", "./config/clientes.json"),

  // Esperar unos segundos por si el candidato manda varios mensajes seguidos
  esperaMensajesMs: Number(opcional("DEBOUNCE_MS", "2500")),

  // Modo prueba: no manda nada a WhatsApp, solo lo imprime en consola
  modoPrueba: opcional("MODO_PRUEBA", "false") === "true",

  // Dirección pública del servidor (para que WhatsApp descargue las fotos).
  // En Railway se toma sola de RAILWAY_PUBLIC_DOMAIN.
  urlPublica:
    opcional("URL_PUBLICA") ||
    (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : ""),
};

export function revisarConfiguracion(): string[] {
  const faltan: string[] = [];
  if (!config.modoPrueba) {
    if (!config.whatsappToken) faltan.push("WHATSAPP_TOKEN");
    if (!config.whatsappPhoneNumberId) faltan.push("WHATSAPP_PHONE_NUMBER_ID");
    if (!config.whatsappVerifyToken) faltan.push("WHATSAPP_VERIFY_TOKEN");
    if (!config.metaAppSecret) faltan.push("META_APP_SECRET");
  }
  if (!process.env.ANTHROPIC_API_KEY) faltan.push("ANTHROPIC_API_KEY");
  if (!config.clavePanel) faltan.push("CLAVE_PANEL");
  return faltan;
}
