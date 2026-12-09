import crypto from "node:crypto";
import { config } from "./config.js";
import { esBsuid } from "./store.js";

// A un teléfono se le escribe con "to"; a quien solo tiene BSUID, con "recipient".
export function destinatario(id: string): Record<string, string> {
  return esBsuid(id) ? { recipient: id } : { to: id };
}

// Salida del modo prueba (el simulador la reemplaza para mostrarla bonita).
export let salidaPrueba: (destino: string, texto: string) => void = (destino, texto) =>
  console.log(`\n[WhatsApp → ${destino}]\n${texto}\n`);
export function usarSalidaPrueba(fn: typeof salidaPrueba): void {
  salidaPrueba = fn;
}

async function llamarGraph(cuerpo: Record<string, unknown>): Promise<void> {
  const url = `https://graph.facebook.com/${config.graphApiVersion}/${config.whatsappPhoneNumberId}/messages`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.whatsappToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ messaging_product: "whatsapp", ...cuerpo }),
  });
  if (!res.ok) {
    const detalle = await res.text();
    throw new Error(`WhatsApp API ${res.status}: ${detalle}`);
  }
}

// Llamada general a la Graph API para el panel de diagnóstico. Devuelve la
// respuesta de Meta tal cual (incluidos sus errores), sin lanzar excepción.
export async function consultarGraph(
  metodo: "GET" | "POST",
  ruta: string,
  cuerpo?: Record<string, unknown>,
): Promise<{ status: number; respuesta: unknown }> {
  const url = `https://graph.facebook.com/${config.graphApiVersion}/${ruta}`;
  const res = await fetch(url, {
    method: metodo,
    headers: {
      Authorization: `Bearer ${config.whatsappToken}`,
      ...(cuerpo ? { "Content-Type": "application/json" } : {}),
    },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const texto = await res.text();
  let respuesta: unknown = texto;
  try {
    respuesta = JSON.parse(texto);
  } catch {
    // Meta devolvió algo que no es JSON: se muestra como texto.
  }
  return { status: res.status, respuesta };
}

// WhatsApp acepta hasta 4096 caracteres por mensaje.
function partirTexto(texto: string, max = 4000): string[] {
  const partes: string[] = [];
  let resto = texto.trim();
  while (resto.length > max) {
    let corte = resto.lastIndexOf("\n", max);
    if (corte < max / 2) corte = resto.lastIndexOf(" ", max);
    if (corte < max / 2) corte = max;
    partes.push(resto.slice(0, corte).trim());
    resto = resto.slice(corte).trim();
  }
  if (resto) partes.push(resto);
  return partes;
}

export async function enviarTexto(telefono: string, texto: string): Promise<void> {
  for (const parte of partirTexto(texto)) {
    if (config.modoPrueba) {
      salidaPrueba(telefono, parte);
      continue;
    }
    await llamarGraph({
      ...destinatario(telefono),
      type: "text",
      text: { body: parte, preview_url: true },
    });
  }
}

// Imagen por URL pública (jpg o png), con texto al pie.
export async function enviarImagen(telefono: string, url: string, pie: string): Promise<void> {
  if (config.modoPrueba) {
    salidaPrueba(telefono, `(imagen ${url})\n${pie}`);
    return;
  }
  await llamarGraph({
    ...destinatario(telefono),
    type: "image",
    image: { link: url, caption: pie.slice(0, 1024) },
  });
}

// Las variables de plantilla no aceptan saltos de línea, tabuladores
// ni más de 4 espacios seguidos.
function limpiarVariable(valor: string): string {
  const limpio = valor.replace(/[\n\r\t]+/g, " · ").replace(/ {4,}/g, "   ").trim();
  return (limpio || "-").slice(0, 1000);
}

export async function enviarPlantilla(
  telefono: string,
  plantilla: string,
  variables: string[],
): Promise<void> {
  const parametros = variables.map((v) => ({ type: "text", text: limpiarVariable(v) }));
  if (config.modoPrueba) {
    salidaPrueba(telefono, `(plantilla "${plantilla}") ${parametros.map((p) => p.text).join(" | ")}`);
    return;
  }
  await llamarGraph({
    ...destinatario(telefono),
    type: "template",
    template: {
      name: plantilla,
      language: { code: config.idiomaPlantillas },
      components: parametros.length ? [{ type: "body", parameters: parametros }] : [],
    },
  });
}

// Marca el mensaje como leído y muestra "escribiendo..." mientras el agente piensa.
export async function marcarLeido(idMensaje: string): Promise<void> {
  if (config.modoPrueba) return;
  try {
    await llamarGraph({
      status: "read",
      message_id: idMensaje,
      typing_indicator: { type: "text" },
    });
  } catch (error) {
    console.warn("No se pudo marcar como leído:", (error as Error).message);
  }
}

// Comprueba que el aviso realmente venga de Meta (firma X-Hub-Signature-256).
export function firmaValida(cuerpoCrudo: Buffer, firma: string | undefined): boolean {
  if (!config.metaAppSecret) return config.modoPrueba;
  if (!firma?.startsWith("sha256=")) return false;
  const esperada = crypto
    .createHmac("sha256", config.metaAppSecret)
    .update(cuerpoCrudo)
    .digest("hex");
  const recibida = Buffer.from(firma.slice("sha256=".length), "hex");
  const esperadaBuf = Buffer.from(esperada, "hex");
  if (recibida.length !== esperadaBuf.length) return false;
  return crypto.timingSafeEqual(recibida, esperadaBuf);
}
