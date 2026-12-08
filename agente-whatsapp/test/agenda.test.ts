import test from "node:test";
import assert from "node:assert/strict";
import { bloquesOcupados, horariosDisponibles, localAEpoch, textoFecha } from "../src/agenda.js";
import type { Oficina } from "../src/clientes.js";

const ZONA = "America/Cancun"; // UTC-5 todo el año

// Calendario de ejemplo como lo exporta Google (con su VTIMEZONE).
const ICS = [
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "PRODID:-//Google Inc//Google Calendar 70.9054//EN",
  "BEGIN:VTIMEZONE",
  "TZID:America/Cancun",
  "BEGIN:STANDARD",
  "TZOFFSETFROM:-0500",
  "TZOFFSETTO:-0500",
  "TZNAME:EST",
  "DTSTART:19700101T000000",
  "END:STANDARD",
  "END:VTIMEZONE",
  // Martes 8 de diciembre de 2026, 11:00 a 12:30 (ocupado)
  "BEGIN:VEVENT",
  "UID:junta@test",
  "DTSTART;TZID=America/Cancun:20261208T110000",
  "DTEND;TZID=America/Cancun:20261208T123000",
  "SUMMARY:Junta",
  "END:VEVENT",
  // Todos los miércoles de 10:00 a 11:00 desde 2024 (ocupado, se repite)
  "BEGIN:VEVENT",
  "UID:semanal@test",
  "DTSTART;TZID=America/Cancun:20240103T100000",
  "DTEND;TZID=America/Cancun:20240103T110000",
  "RRULE:FREQ=WEEKLY;BYDAY=WE",
  "SUMMARY:Clase semanal",
  "END:VEVENT",
  // Martes 8, 14:00 a 15:00 marcado como "Disponible" (no bloquea)
  "BEGIN:VEVENT",
  "UID:libre@test",
  "DTSTART;TZID=America/Cancun:20261208T140000",
  "DTEND;TZID=America/Cancun:20261208T150000",
  "TRANSP:TRANSPARENT",
  "SUMMARY:Recordatorio",
  "END:VEVENT",
  // Jueves 10 todo el día ocupado (viaje)
  "BEGIN:VEVENT",
  "UID:viaje@test",
  "DTSTART;VALUE=DATE:20261210",
  "DTEND;VALUE=DATE:20261211",
  "TRANSP:OPAQUE",
  "SUMMARY:Viaje",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");

const oficina = {
  id: "prueba",
  zonaHoraria: ZONA,
  entrevista: {
    agenda: {
      variableCalendario: "CALENDARIO_PRUEBA_AGENDA",
      dias: [1, 2, 3, 4, 5],
      horas: ["10:00", "11:00", "12:00", "13:00", "14:00", "15:00"],
      duracionMinutos: 60,
      anticipacionMinimaHoras: 2,
      diasAdelante: 4,
    },
  },
} as unknown as Oficina;

// Sirve el calendario de ejemplo como lo haría Google.
const original = globalThis.fetch;
globalThis.fetch = (async (url: string | URL | Request) =>
  String(url) === "https://calendario.test/basic.ics"
    ? new Response(ICS)
    : original(url)) as typeof fetch;
process.env.CALENDARIO_PRUEBA_AGENDA = "https://calendario.test/basic.ics";

test("convierte horas de Cancún a UTC", () => {
  assert.equal(new Date(localAEpoch(ZONA, 2026, 12, 8, 10)).toISOString(), "2026-12-08T15:00:00.000Z");
});

test("lee eventos, repeticiones semanales y días completos del calendario", () => {
  const desde = localAEpoch(ZONA, 2026, 12, 7);
  const hasta = localAEpoch(ZONA, 2026, 12, 12);
  const bloques = bloquesOcupados(ICS, ZONA, desde, hasta);
  const horas = bloques.map((b) => new Date(b.inicio).toISOString()).sort();
  assert.deepEqual(horas, [
    "2026-12-08T16:00:00.000Z", // martes 11:00 local
    "2026-12-09T15:00:00.000Z", // miércoles 10:00 local (repetición)
    "2026-12-10T05:00:00.000Z", // jueves todo el día (00:00 local)
  ]);
});

test("propone horarios libres respetando calendario, anticipación y apartados", async () => {
  // Martes 8 de diciembre, 9:30 am en Cancún.
  const ahora = localAEpoch(ZONA, 2026, 12, 8, 9, 30);
  // Otro candidato ya apartó el miércoles a las 11:00.
  const apartado = localAEpoch(ZONA, 2026, 12, 9, 11);
  const { horarios, errorCalendario } = await horariosDisponibles(oficina, [apartado], ahora, 20);
  assert.equal(errorCalendario, undefined);
  const inicios = horarios.map((h) => h.inicio);
  assert.deepEqual(inicios.slice(0, 7), [
    // Martes: 10:00 y 11:00 no (menos de 2 h / junta), 12:00 no (junta hasta 12:30)
    "2026-12-08T13:00",
    "2026-12-08T14:00", // el evento "Disponible" no bloquea
    "2026-12-08T15:00",
    // Miércoles: 10:00 clase semanal, 11:00 apartado
    "2026-12-09T12:00",
    "2026-12-09T13:00",
    "2026-12-09T14:00",
    "2026-12-09T15:00",
  ]);
  // Jueves todo el día ocupado; luego viernes. Sábado y domingo nunca.
  assert.ok(!inicios.some((i) => i.startsWith("2026-12-10")));
  assert.ok(inicios.includes("2026-12-11T10:00"));
  assert.ok(!inicios.some((i) => i.startsWith("2026-12-12") || i.startsWith("2026-12-13")));
  assert.equal(horarios[0].etiqueta, "hoy martes, 8 de diciembre a las 13:00");
});

test("describe la fecha como hoy, mañana o el día", () => {
  const ahora = localAEpoch(ZONA, 2026, 12, 8, 9);
  assert.match(textoFecha(ZONA, localAEpoch(ZONA, 2026, 12, 9, 12), ahora), /^mañana miércoles/);
  assert.match(textoFecha(ZONA, localAEpoch(ZONA, 2026, 12, 11, 12), ahora), /^viernes/);
});
