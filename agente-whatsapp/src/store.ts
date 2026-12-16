import fs from "node:fs";
import path from "node:path";
import type Anthropic from "@anthropic-ai/sdk";
import { config } from "./config.js";

export type Estado =
  | "nuevo"
  | "en_conversacion"
  | "calificado"
  | "no_calificado"
  | "en_revision"
  | "cita_solicitada";

export interface Conversacion {
  telefono: string; // formato internacional sin "+", p. ej. 529981234567; o el BSUID si ocultó su número
  bsuid?: string; // identificador de WhatsApp por negocio (llega con los nombres de usuario)
  nombrePerfil?: string; // nombre que trae su perfil de WhatsApp
  nombre?: string; // nombre que dio en la conversación o en el formulario
  oficinaId?: string;
  anuncioId?: string; // anuncio de clic a WhatsApp del que llegó (si Meta lo manda)
  hojaEnviada?: string; // cuándo se escribió en la hoja de la oficina (ISO)
  estado: Estado;
  respuestas: Record<string, string>;
  motivoResultado?: string;
  cita?: {
    dia: string; // texto, p. ej. "martes 8 de diciembre"
    horario: string; // texto, p. ej. "12:00"
    notas?: string;
    inicio?: string; // fecha y hora local exacta, p. ej. "2026-12-08T12:00" (si hay agenda)
    solicitada?: string; // cuándo la aceptó el candidato (ISO)
    recordatorioEnviado?: string; // cuándo se le mandó el recordatorio (ISO)
  };
  // Datos que llegaron del formulario (Meta / Tally vía Make)
  formulario?: { formularioId?: string; respuestas: Record<string, string>; recibido: string };
  // El contexto del formulario se agrega al primer mensaje del candidato
  contextoPendiente?: string;
  historial: Anthropic.Beta.BetaMessageParam[];
  creado: string;
  actualizado: string;
  ultimoMensajeCandidato?: string;
}

const carpetaConversaciones = () => path.join(config.carpetaDatos, "conversaciones");

// WhatsApp a veces reporta los celulares de México como 521XXXXXXXXXX y los
// formularios los traen como 10 dígitos. Todo se guarda como 52 + 10 dígitos.
// Quien escribe con nombre de usuario y oculta su número llega con un BSUID
// (identificador por negocio, p. ej. "MX.1234567890"), que trae letras.
export function esBsuid(id: string): boolean {
  return /[A-Za-z]/.test(id);
}

export function normalizarTelefono(telefono: string): string {
  if (esBsuid(telefono)) return telefono.trim().replace(/[^A-Za-z0-9._-]/g, "");
  let t = telefono.replace(/\D/g, "");
  if (t.length === 10) t = `52${t}`;
  if (t.length === 13 && t.startsWith("521")) t = `52${t.slice(3)}`;
  return t;
}

function archivoDe(telefono: string): string {
  return path.join(carpetaConversaciones(), `${normalizarTelefono(telefono)}.json`);
}

export function obtenerConversacion(telefono: string): Conversacion | undefined {
  const archivo = archivoDe(telefono);
  if (!fs.existsSync(archivo)) return undefined;
  return JSON.parse(fs.readFileSync(archivo, "utf8")) as Conversacion;
}

export function nuevaConversacion(telefono: string): Conversacion {
  const ahora = new Date().toISOString();
  return {
    telefono: normalizarTelefono(telefono),
    estado: "nuevo",
    respuestas: {},
    historial: [],
    creado: ahora,
    actualizado: ahora,
  };
}

export function guardarConversacion(c: Conversacion): void {
  fs.mkdirSync(carpetaConversaciones(), { recursive: true });
  c.actualizado = new Date().toISOString();
  const archivo = archivoDe(c.telefono);
  const temporal = `${archivo}.tmp`;
  fs.writeFileSync(temporal, JSON.stringify(c, null, 2));
  fs.renameSync(temporal, archivo); // escritura atómica
}

export function borrarConversacion(telefono: string): void {
  fs.rmSync(archivoDe(telefono), { force: true });
}

export function todasLasConversaciones(): Conversacion[] {
  const carpeta = carpetaConversaciones();
  if (!fs.existsSync(carpeta)) return [];
  return fs
    .readdirSync(carpeta)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(fs.readFileSync(path.join(carpeta, f), "utf8")) as Conversacion);
}

// Meta a veces reenvía el mismo mensaje; guardamos los IDs ya procesados.
const procesados = new Set<string>();
export function yaProcesado(idMensaje: string): boolean {
  if (procesados.has(idMensaje)) return true;
  procesados.add(idMensaje);
  if (procesados.size > 5000) {
    const primero = procesados.values().next().value;
    if (primero) procesados.delete(primero);
  }
  return false;
}
