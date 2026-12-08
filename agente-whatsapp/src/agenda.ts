// Agenda de entrevistas: lee el Google Calendar de quien entrevista (dirección
// secreta en formato iCal, solo lectura) y calcula los horarios libres.
import IcalExpander from "ical-expander";
import type { Agenda, Oficina } from "./clientes.js";

export interface Horario {
  inicio: string; // fecha y hora local, "2026-12-08T12:00"
  epoch: number; // milisegundos UTC
  etiqueta: string; // "hoy martes 8 de diciembre a las 12:00"
}

interface Bloque {
  inicio: number;
  fin: number;
}

// ---------------------------------------------------------------------------
// Fechas en la zona horaria de la oficina
// ---------------------------------------------------------------------------
interface Partes {
  y: number;
  m: number;
  d: number;
  h: number;
  min: number;
  diaSemana: number; // 1 = lunes … 7 = domingo
}

const DIAS_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function partesLocales(zona: string, fecha: Date): Partes {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: zona,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  });
  const p = Object.fromEntries(f.formatToParts(fecha).map((x) => [x.type, x.value]));
  return {
    y: Number(p.year),
    m: Number(p.month),
    d: Number(p.day),
    h: Number(p.hour),
    min: Number(p.minute),
    diaSemana: DIAS_EN.indexOf(p.weekday) + 1,
  };
}

// Convierte una fecha y hora "de reloj" en la zona de la oficina a milisegundos UTC.
export function localAEpoch(zona: string, y: number, m: number, d: number, h = 0, min = 0): number {
  const supuesto = Date.UTC(y, m - 1, d, h, min);
  const p = partesLocales(zona, new Date(supuesto));
  const desfase = Date.UTC(p.y, p.m - 1, p.d, p.h, p.min) - supuesto;
  return supuesto - desfase;
}

const dos = (n: number) => String(n).padStart(2, "0");

export function textoFecha(zona: string, epoch: number, ahora = Date.now()): string {
  const fecha = new Intl.DateTimeFormat("es-MX", {
    timeZone: zona,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(epoch));
  const a = partesLocales(zona, new Date(ahora));
  const e = partesLocales(zona, new Date(epoch));
  const dias = Math.round(
    (Date.UTC(e.y, e.m - 1, e.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86_400_000,
  );
  if (dias === 0) return `hoy ${fecha}`;
  if (dias === 1) return `mañana ${fecha}`;
  return fecha;
}

export function textoHora(zona: string, epoch: number): string {
  const p = partesLocales(zona, new Date(epoch));
  return `${dos(p.h)}:${dos(p.min)}`;
}

// ---------------------------------------------------------------------------
// Google Calendar (iCal)
// ---------------------------------------------------------------------------
const cacheIcs = new Map<string, { leido: number; texto: string }>();
const VIGENCIA_CACHE = 3 * 60_000;

async function leerIcs(url: string): Promise<string> {
  const guardado = cacheIcs.get(url);
  if (guardado && Date.now() - guardado.leido < VIGENCIA_CACHE) return guardado.texto;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const texto = await res.text();
    if (!texto.includes("BEGIN:VCALENDAR")) throw new Error("La respuesta no es un calendario iCal");
    cacheIcs.set(url, { leido: Date.now(), texto });
    return texto;
  } catch (error) {
    // Si falla, usamos la última copia buena (aunque sea vieja).
    if (guardado) return guardado.texto;
    throw error;
  }
}

// Bloques ocupados del calendario entre dos fechas. Ignora eventos marcados como
// "Disponible" (TRANSP:TRANSPARENT) y los cancelados.
export function bloquesOcupados(ics: string, zona: string, desde: number, hasta: number): Bloque[] {
  const expansor = new IcalExpander({ ics, maxIterations: 0, skipInvalidDates: true });
  const { events, occurrences } = expansor.between(new Date(desde), new Date(hasta));
  const bloques: Bloque[] = [];

  type Tiempo = { isDate: boolean; year: number; month: number; day: number; toJSDate(): Date };
  const aEpoch = (t: Tiempo) =>
    t.isDate ? localAEpoch(zona, t.year, t.month, t.day) : t.toJSDate().getTime();

  const agregar = (
    componente: { getFirstPropertyValue(nombre: string): unknown },
    inicio: Tiempo,
    fin: Tiempo,
  ) => {
    const transp = String(componente.getFirstPropertyValue("transp") ?? "").toUpperCase();
    const estado = String(componente.getFirstPropertyValue("status") ?? "").toUpperCase();
    if (transp === "TRANSPARENT" || estado === "CANCELLED") return;
    bloques.push({ inicio: aEpoch(inicio), fin: aEpoch(fin) });
  };

  for (const e of events) agregar(e.component, e.startDate, e.endDate);
  for (const o of occurrences) agregar(o.item.component, o.startDate, o.endDate);
  return bloques;
}

// ---------------------------------------------------------------------------
// Horarios disponibles
// ---------------------------------------------------------------------------
export interface ResultadoHorarios {
  horarios: Horario[];
  // Si no se pudo leer el calendario, los horarios solo respetan las reglas de la oficina.
  errorCalendario?: string;
}

export function urlCalendario(agenda: Agenda): string | undefined {
  return agenda.variableCalendario ? process.env[agenda.variableCalendario]?.trim() : undefined;
}

async function ocupadosDelCalendario(
  agenda: Agenda,
  zona: string,
  desde: number,
  hasta: number,
): Promise<Bloque[]> {
  const url = urlCalendario(agenda);
  if (!url) return [];
  return bloquesOcupados(await leerIcs(url), zona, desde, hasta);
}

// `apartados`: inicios (epoch) que otros candidatos ya aceptaron y siguen pendientes.
export async function horariosDisponibles(
  oficina: Oficina,
  apartados: number[] = [],
  ahora = Date.now(),
  limite = 8,
): Promise<ResultadoHorarios> {
  const agenda = oficina.entrevista.agenda;
  if (!agenda) return { horarios: [] };
  const zona = oficina.zonaHoraria ?? "America/Mexico_City";
  const duracion = agenda.duracionMinutos * 60_000;
  const minimo = ahora + agenda.anticipacionMinimaHoras * 3_600_000;
  const hasta = ahora + (agenda.diasAdelante + 1) * 86_400_000;

  let ocupados: Bloque[] = [];
  let errorCalendario: string | undefined;
  try {
    ocupados = await ocupadosDelCalendario(agenda, zona, ahora, hasta);
  } catch (error) {
    errorCalendario = (error as Error).message;
    console.error("No se pudo leer el calendario:", errorCalendario);
  }
  for (const inicio of apartados) ocupados.push({ inicio, fin: inicio + duracion });

  const horarios: Horario[] = [];
  const hoy = partesLocales(zona, new Date(ahora));
  for (let i = 0; i <= agenda.diasAdelante && horarios.length < limite; i++) {
    // Mediodía de ese día, para no tropezar con cambios de horario.
    const dia = partesLocales(zona, new Date(localAEpoch(zona, hoy.y, hoy.m, hoy.d, 12) + i * 86_400_000));
    if (!agenda.dias.includes(dia.diaSemana)) continue;
    for (const hora of agenda.horas) {
      const [h, min] = hora.split(":").map(Number);
      const inicio = localAEpoch(zona, dia.y, dia.m, dia.d, h, min);
      const fin = inicio + duracion;
      if (inicio < minimo) continue;
      if (ocupados.some((b) => b.inicio < fin && b.fin > inicio)) continue;
      horarios.push({
        inicio: `${dia.y}-${dos(dia.m)}-${dos(dia.d)}T${dos(h)}:${dos(min)}`,
        epoch: inicio,
        etiqueta: `${textoFecha(zona, inicio, ahora)} a las ${textoHora(zona, inicio)}`,
      });
      if (horarios.length >= limite) break;
    }
  }
  return { horarios, errorCalendario };
}

// "2026-12-08T12:00" en la zona de la oficina → epoch. Devuelve NaN si el formato es inválido.
export function inicioAEpoch(oficina: Oficina, inicio: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(inicio.trim());
  if (!m) return NaN;
  const [, y, mes, d, h, min] = m.map(Number);
  return localAEpoch(oficina.zonaHoraria ?? "America/Mexico_City", y, mes, d, h, min);
}

// ¿Ya está la entrevista en el calendario de quien entrevista? (Así sabemos que la confirmó.)
// Sin calendario configurado se considera confirmada.
export async function estaEnCalendario(oficina: Oficina, epoch: number): Promise<boolean> {
  const agenda = oficina.entrevista.agenda;
  if (!agenda || !urlCalendario(agenda)) return true;
  const zona = oficina.zonaHoraria ?? "America/Mexico_City";
  const fin = epoch + agenda.duracionMinutos * 60_000;
  const ocupados = await ocupadosDelCalendario(agenda, zona, epoch - 86_400_000, fin + 86_400_000);
  return ocupados.some((b) => b.inicio < fin && b.fin > epoch);
}
