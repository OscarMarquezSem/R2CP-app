import fs from "node:fs";
import { config } from "./config.js";

// Una "oficina" es un cliente de reclutamiento (una inmobiliaria).
export interface PreguntaFiltro {
  id: string;
  pregunta: string;
  // Cuándo el candidato NO califica por esta pregunta (en lenguaje natural).
  // Vacío = la pregunta es informativa y no descalifica.
  descalificaSi?: string;
  // Casos dudosos que no se descartan ni se agendan: los revisa quien entrevista.
  revisarSi?: string;
}

export interface Agenda {
  // Nombre de la variable de entorno con la "dirección secreta en formato iCal"
  // del Google Calendar de quien entrevista (es secreta: no va en este archivo).
  variableCalendario?: string;
  dias: number[]; // días con entrevistas: 1 = lunes … 7 = domingo
  horas: string[]; // horas de inicio posibles, p. ej. ["10:00", "11:00"]
  duracionMinutos: number; // tiempo que se aparta por entrevista
  anticipacionMinimaHoras: number; // no ofrecer horarios antes de este margen
  diasAdelante: number; // hasta cuántos días adelante buscar
}

export interface Camino {
  enfoque: string; // qué se le vende a este perfil
  argumentos: string[]; // de dónde el agente toma uno o dos por mensaje
  dialogo?: string; // ejemplo aprobado por la oficina
  // Mensajes reales de la oficina para este perfil: con qué abre y cómo invita a la entrevista.
  apertura?: string;
  invitacion?: string;
}

export interface Oficina {
  id: string;
  activa: boolean;
  // Nombre que el agente usa con los candidatos (puede ser genérico si el cliente
  // no quiere que se sepa su nombre antes de la entrevista).
  nombrePublico: string;
  ciudad: string;
  zonaHoraria?: string; // p. ej. "America/Cancun"
  // Qué ofrece la oficina. Cada elemento es una frase.
  ofrece: string[];
  // Respuestas fijas a dudas frecuentes.
  preguntasFrecuentes: { pregunta: string; respuesta: string }[];
  preguntasFiltro: PreguntaFiltro[];
  entrevista: {
    modalidad: string; // p. ej. "presencial"
    direccion: string;
    horarios: string; // p. ej. "lunes a viernes de 10:00 a 13:00"
    indicaciones?: string;
    referencias?: string; // cómo llegar: "casa amarilla con dos pinos enfrente..."
    mapa?: string; // link de Google Maps
    foto?: string; // archivo dentro de config/fotos (jpg o png), p. ej. "cancun-01.jpg"
    entrevistador?: string; // nombre de quien entrevista, p. ej. "Óscar"
    // Agenda: si está, el agente propone horarios concretos (hoy o mañana) en lugar de preguntar.
    agenda?: Agenda;
  };
  // A quién avisar cuando hay un candidato calificado o una duda sin respuesta.
  avisos: { nombre: string; whatsapp: string }[];
  // Cómo reconocer de qué campaña viene el candidato.
  origen: {
    formularios?: string[]; // IDs de formularios de Meta (los manda Make)
    anuncios?: string[]; // IDs de anuncios que abren WhatsApp
    palabrasClave?: string[]; // texto en el primer mensaje, p. ej. "cancún"
    // true = no se le asigna un candidato solo por ser la única oficina activa: tiene que
    // venir de su anuncio o formulario, mencionar una palabra clave o decir su ciudad.
    // Sirve cuando el número también recibe mensajes de una página general.
    requiereOrigen?: boolean;
  };
  // Mensajes que la oficina ya usa con sus candidatos; el agente los toma como base del tono.
  mensajesModelo?: {
    primerContacto?: string;
    agendar?: string;
    ubicacion?: string;
    recordatorio?: string;
  };
  // Conversación completa de ejemplo escrita por la oficina: el agente imita su tono y su ritmo.
  dialogoModelo?: string;
  // Discurso distinto según si el candidato tiene o no experiencia en bienes raíces.
  caminos?: {
    sinExperiencia?: Camino;
    conExperiencia?: Camino;
  };
  // Juntas y capacitaciones obligatorias; sirven para saber si otro trabajo es compatible.
  compromisosDeTiempo?: string;
  // Argumentos que el agente solo usa si el candidato pregunta por el tema.
  soloSiPregunta?: string[];
  notasInternas?: string; // instrucciones extra para el agente
  // Hoja de Google Sheets de la oficina: la URL del Apps Script va en la variable de entorno
  // indicada (es secreta). Se escriben los candidatos calificados o para revisión.
  hoja?: { variable: string; campana?: string };
}

let cache: { cargado: number; oficinas: Oficina[] } | null = null;

export function cargarOficinas(): Oficina[] {
  // Se relee cada minuto para que puedas editar el archivo sin reiniciar.
  if (cache && Date.now() - cache.cargado < 60_000) return cache.oficinas;
  const texto = fs.readFileSync(config.archivoClientes, "utf8");
  const oficinas = (JSON.parse(texto) as { oficinas: Oficina[] }).oficinas;
  cache = { cargado: Date.now(), oficinas };
  return oficinas;
}

// A quién avisar de candidatos de ciudades sin oficina activa, para referirlos
// a otra inmobiliaria (campo "referidos" al inicio de config/clientes.json).
export function contactosReferidos(): { nombre: string; whatsapp: string }[] {
  const texto = fs.readFileSync(config.archivoClientes, "utf8");
  return (JSON.parse(texto) as { referidos?: { nombre: string; whatsapp: string }[] }).referidos ?? [];
}

export function oficinasActivas(): Oficina[] {
  return cargarOficinas().filter((o) => o.activa);
}

export function buscarOficina(id: string | undefined): Oficina | undefined {
  if (!id) return undefined;
  return cargarOficinas().find((o) => o.id === id);
}

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

// Decide a qué oficina pertenece un candidato nuevo.
export function detectarOficina(pistas: {
  formularioId?: string;
  anuncioId?: string;
  texto?: string;
}): Oficina | undefined {
  const activas = oficinasActivas();
  if (pistas.formularioId) {
    const o = activas.find((x) => x.origen.formularios?.includes(pistas.formularioId!));
    if (o) return o;
  }
  if (pistas.anuncioId) {
    const o = activas.find((x) => x.origen.anuncios?.includes(pistas.anuncioId!));
    if (o) return o;
  }
  if (pistas.texto) {
    const t = normalizar(pistas.texto);
    const coinciden = activas.filter((x) =>
      (x.origen.palabrasClave ?? []).some((p) => t.includes(normalizar(p))),
    );
    if (coinciden.length === 1) return coinciden[0];
  }
  // Si solo hay una oficina activa, es esa.
  if (activas.length === 1 && !activas[0].origen.requiereOrigen) return activas[0];
  return undefined;
}
