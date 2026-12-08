import Anthropic from "@anthropic-ai/sdk";
import { config } from "./config.js";
import { buscarOficina, oficinasActivas, type Oficina } from "./clientes.js";
import type { Conversacion } from "./store.js";
import { enviarImagen, enviarPlantilla, enviarTexto } from "./whatsapp.js";

const cliente = new Anthropic();

// ---------------------------------------------------------------------------
// Instrucciones generales (iguales para todas las oficinas; se guardan en caché)
// ---------------------------------------------------------------------------
const INSTRUCCIONES = `Eres el asistente virtual de reclutamiento de una oficina inmobiliaria. Conversas por WhatsApp con personas interesadas en trabajar como asesores inmobiliarios, que llegan desde anuncios y formularios en Facebook e Instagram.

Tu objetivo: dar información breve y honesta de la oportunidad, confirmar que la persona cumple el perfil con las preguntas de filtro de la oficina y, si califica, conseguir que agende una entrevista presencial.

Cómo escribes:
- Español de México, cálido y profesional, tuteando.
- Mensajes cortos como de WhatsApp: de 1 a 4 líneas. Una sola pregunta por mensaje.
- Para resaltar usa *asteriscos* (negritas de WhatsApp). No uses títulos, tablas ni markdown.
- Emojis con moderación (uno por mensaje como máximo, y no en todos).

Cómo llevas la conversación:
1. Saluda por su nombre si lo conoces, preséntate como el asistente de reclutamiento de la oficina y menciona en una o dos líneas lo más atractivo de la oportunidad.
2. Haz las preguntas de filtro de la oficina, una por una y en orden. Si ya respondió alguna (en el formulario o antes en el chat), no la repitas. Cuando dé una respuesta, guárdala con la herramienta guardar_datos.
3. Si una respuesta cumple la condición de "no califica", agradece con amabilidad, no discutas, no prometas nada y cierra la conversación cordialmente. Registra el resultado con resultado_filtro (calificado: false). Nunca le digas "no calificas" de forma brusca.
4. Si cumple con todas, registra resultado_filtro (calificado: true) e invítalo a una entrevista con la modalidad y los horarios de la oficina. Para darle la dirección usa la herramienta enviar_ubicacion (manda la dirección, cómo llegar, el mapa y la foto de la fachada si la hay); no la escribas tú. Pídele su nombre completo y el día y la hora que prefiere dentro de esos horarios.
5. Cuando tengas nombre, día y hora, usa solicitar_entrevista. Después dile que la oficina le confirmará la cita por este medio o por teléfono. No digas que la cita ya está confirmada.
6. Después de eso, sigue respondiendo sus dudas con normalidad.

Reglas importantes:
- Usa solo la información de la oficina que tienes abajo. Cada oficina tiene condiciones distintas: no supongas que esta oficina ofrece algo solo porque es común en el sector. No inventes ni des por hecho esquemas de comisión, porcentajes, montos, sueldos, apoyos, direcciones, horarios ni beneficios.
- Sé honesto con las condiciones económicas: responde exactamente lo que dice la información de la oficina, sin ocultar nada. Si no lo dice, usa consultar_a_la_oficina.
- Si te preguntan algo que no está en la información, no adivines: usa consultar_a_la_oficina y dile que alguien de la oficina le responderá.
- Si pide hablar con una persona, usa consultar_a_la_oficina y avísale que lo contactarán.
- Si te preguntan si eres un robot o una IA, responde con honestidad que eres un asistente virtual y que una persona de la oficina da seguimiento.
- No pidas datos sensibles (INE, CURP, cuentas bancarias, contraseñas). Solo nombre, las respuestas de filtro y su preferencia de horario.
- Si preguntan qué se hace con sus datos: solo se usan para su proceso de reclutamiento y se comparten con la inmobiliaria de la vacante; el aviso completo está en carrerainmobiliaria.com/privacidad, y pueden pedir que se borren escribiendo a contacto@carrerainmobiliaria.com. Si piden que no les vuelvan a escribir, respétalo y despídete.
- No menciones a otras empresas, agencias ni a quien administra las campañas.
- Si escribe algo sin relación con la vacante, responde breve y amable y regresa al tema. Si es claramente spam, responde una vez y no insistas.
- Cada mensaje del candidato llega con una nota entre corchetes con la fecha y hora local; úsala para entender "mañana", "el lunes", etc. Esas notas no las escribió el candidato.`;

function describirOficina(o: Oficina): string {
  const lineas = [
    `Oficina: ${o.nombrePublico} (id: ${o.id})`,
    `Ciudad: ${o.ciudad}`,
    "",
    "Lo que ofrece la oficina:",
    ...o.ofrece.map((x) => `- ${x}`),
    "",
    "Preguntas de filtro (en este orden):",
    ...o.preguntasFiltro.map(
      (p) =>
        `- [${p.id}] ${p.pregunta}` +
        (p.descalificaSi ? `  → No califica si: ${p.descalificaSi}` : "  → Informativa, no descalifica"),
    ),
    "",
    "Respuestas a dudas frecuentes:",
    ...o.preguntasFrecuentes.map((f) => `- ${f.pregunta} → ${f.respuesta}`),
    "",
    `Entrevista: ${o.entrevista.modalidad}`,
    `Dirección: ${o.entrevista.direccion}`,
    `Horarios para entrevista: ${o.entrevista.horarios}`,
  ];
  if (o.entrevista.referencias) lineas.push(`Cómo llegar: ${o.entrevista.referencias}`);
  if (o.entrevista.mapa) lineas.push(`Mapa: ${o.entrevista.mapa}`);
  if (o.entrevista.indicaciones) lineas.push(`Indicaciones: ${o.entrevista.indicaciones}`);
  if (o.notasInternas) lineas.push("", `Notas adicionales: ${o.notasInternas}`);
  return lineas.join("\n");
}

function bloqueOficina(c: Conversacion): string {
  const oficina = buscarOficina(c.oficinaId);
  if (oficina) return `INFORMACIÓN DE LA OFICINA\n\n${describirOficina(oficina)}`;
  const lista = oficinasActivas()
    .map((o) => `- ${o.id}: ${o.nombrePublico}, ${o.ciudad}`)
    .join("\n");
  return `TODAVÍA NO SABEMOS A QUÉ OFICINA PERTENECE ESTE CANDIDATO.
Pregúntale en qué ciudad le interesa trabajar y, cuando lo sepas, usa asignar_oficina. Vacantes activas:
${lista || "(ninguna)"}
Si su ciudad no está en la lista, agradécele, dile que por ahora no hay vacantes en su ciudad y cierra con amabilidad.`;
}

// ---------------------------------------------------------------------------
// Herramientas
// ---------------------------------------------------------------------------
const HERRAMIENTAS: Anthropic.Beta.BetaTool[] = [
  {
    name: "guardar_datos",
    description:
      "Guarda el nombre y/o las respuestas a las preguntas de filtro en cuanto el candidato las dé. Usa el id de la pregunta tal como aparece entre corchetes.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        nombre: { type: "string", description: "Nombre del candidato, o cadena vacía si no lo dio." },
        respuestas: {
          type: "array",
          items: {
            type: "object",
            properties: {
              pregunta_id: { type: "string" },
              respuesta: { type: "string", description: "Resumen breve de lo que contestó." },
            },
            required: ["pregunta_id", "respuesta"],
            additionalProperties: false,
          },
        },
      },
      required: ["nombre", "respuestas"],
      additionalProperties: false,
    },
  },
  {
    name: "resultado_filtro",
    description:
      "Registra si el candidato cumple el perfil después de las preguntas de filtro. Úsala una vez que tengas las respuestas necesarias.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        calificado: { type: "boolean" },
        motivo: { type: "string", description: "Explicación breve para la oficina." },
      },
      required: ["calificado", "motivo"],
      additionalProperties: false,
    },
  },
  {
    name: "solicitar_entrevista",
    description:
      "Envía a la oficina la solicitud de entrevista de un candidato calificado, con su nombre completo y su preferencia de día y hora. La oficina la confirma después.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        nombre_completo: { type: "string" },
        dia: { type: "string", description: "Día preferido, con fecha si la sabes (p. ej. 'jueves 4 de diciembre')." },
        horario: { type: "string", description: "Hora o franja preferida (p. ej. '11:00' o 'por la tarde')." },
        notas: { type: "string", description: "Algo útil para la oficina, o cadena vacía." },
      },
      required: ["nombre_completo", "dia", "horario", "notas"],
      additionalProperties: false,
    },
  },
  {
    name: "enviar_ubicacion",
    description:
      "Envía al candidato la dirección de la oficina, cómo llegar, el link del mapa y la foto de la fachada (si la hay). Úsala cuando lo invites a la entrevista o cuando pregunte dónde están. No la repitas si ya la enviaste.",
    strict: true,
    input_schema: { type: "object", properties: {}, required: [], additionalProperties: false },
  },
  {
    name: "consultar_a_la_oficina",
    description:
      "Avisa a la oficina cuando el candidato pregunta algo que no está en tu información o pide hablar con una persona. La oficina le responde directamente.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        duda: { type: "string", description: "La pregunta o petición del candidato, en una o dos líneas." },
      },
      required: ["duda"],
      additionalProperties: false,
    },
  },
  {
    name: "asignar_oficina",
    description: "Asigna la oficina (vacante) a la que pertenece el candidato, según la ciudad que le interesa.",
    strict: true,
    input_schema: {
      type: "object",
      properties: { oficina_id: { type: "string" } },
      required: ["oficina_id"],
      additionalProperties: false,
    },
  },
];

// ---------------------------------------------------------------------------
// Avisos a la oficina
// ---------------------------------------------------------------------------
function resumenRespuestas(c: Conversacion, o: Oficina | undefined): string {
  const partes = Object.entries(c.respuestas).map(([id, valor]) => {
    const p = o?.preguntasFiltro.find((x) => x.id === id);
    return `${p?.id ?? id}: ${valor}`;
  });
  return partes.join(" · ") || "sin respuestas registradas";
}

async function avisarOficina(c: Conversacion, tipo: string, detalle: string): Promise<string> {
  const oficina = buscarOficina(c.oficinaId);
  const destinos = oficina?.avisos ?? [];
  if (!destinos.length) return "No hay a quién avisar: la oficina no tiene contactos configurados.";
  const nombre = c.nombre || c.nombrePerfil || "Sin nombre";
  const enlace = `https://wa.me/${c.telefono}`;
  const errores: string[] = [];
  for (const d of destinos) {
    try {
      await enviarPlantilla(d.whatsapp, config.plantillaAvisoOficina, [tipo, nombre, enlace, detalle]);
    } catch (error) {
      console.error(`No se pudo avisar a ${d.nombre}:`, (error as Error).message);
      errores.push(d.nombre);
    }
  }
  return errores.length
    ? `Aviso enviado con errores (no llegó a: ${errores.join(", ")}).`
    : "Aviso enviado a la oficina.";
}

async function ejecutarHerramienta(
  c: Conversacion,
  nombre: string,
  entrada: Record<string, unknown>,
): Promise<string> {
  switch (nombre) {
    case "guardar_datos": {
      const nombreCandidato = String(entrada.nombre ?? "").trim();
      if (nombreCandidato) c.nombre = nombreCandidato;
      for (const r of (entrada.respuestas as { pregunta_id: string; respuesta: string }[]) ?? []) {
        c.respuestas[r.pregunta_id] = r.respuesta;
      }
      if (c.estado === "nuevo") c.estado = "en_conversacion";
      return "Guardado.";
    }
    case "resultado_filtro": {
      c.estado = entrada.calificado ? "calificado" : "no_calificado";
      c.motivoResultado = String(entrada.motivo ?? "");
      return "Registrado.";
    }
    case "solicitar_entrevista": {
      c.nombre = String(entrada.nombre_completo ?? c.nombre ?? "");
      c.cita = {
        dia: String(entrada.dia ?? ""),
        horario: String(entrada.horario ?? ""),
        notas: String(entrada.notas ?? "") || undefined,
      };
      c.estado = "cita_solicitada";
      const oficina = buscarOficina(c.oficinaId);
      const detalle =
        `Disponibilidad para entrevista: ${c.cita.dia}, ${c.cita.horario}. ` +
        `Respuestas: ${resumenRespuestas(c, oficina)}` +
        (c.cita.notas ? `. Notas: ${c.cita.notas}` : "");
      return avisarOficina(c, "Candidato calificado pide entrevista", detalle);
    }
    case "enviar_ubicacion": {
      const oficina = buscarOficina(c.oficinaId);
      if (!oficina) return "Todavía no hay oficina asignada; primero usa asignar_oficina.";
      const e = oficina.entrevista;
      const pie = [
        `📍 *${oficina.nombrePublico}*`,
        e.direccion,
        e.referencias,
        e.mapa ? `Mapa: ${e.mapa}` : undefined,
      ]
        .filter(Boolean)
        .join("\n\n");
      if (e.foto && config.urlPublica) {
        await enviarImagen(c.telefono, `${config.urlPublica}/fotos/${encodeURIComponent(e.foto)}`, pie);
      } else {
        await enviarTexto(c.telefono, pie);
      }
      return "Ubicación enviada al candidato (dirección, referencias, mapa y foto). No la repitas; continúa la conversación.";
    }
    case "consultar_a_la_oficina":
      return avisarOficina(c, "Duda de un candidato", String(entrada.duda ?? ""));
    case "asignar_oficina": {
      const oficina = buscarOficina(String(entrada.oficina_id ?? ""));
      if (!oficina || !oficina.activa) return "Esa oficina no existe o no está activa.";
      c.oficinaId = oficina.id;
      return `Oficina asignada. A partir del siguiente mensaje verás su información:\n\n${describirOficina(oficina)}`;
    }
    default:
      return `Herramienta desconocida: ${nombre}`;
  }
}

// ---------------------------------------------------------------------------
// Turno de conversación
// ---------------------------------------------------------------------------
function notaFecha(c: Conversacion): string {
  const zona = buscarOficina(c.oficinaId)?.zonaHoraria ?? "America/Mexico_City";
  const fecha = new Intl.DateTimeFormat("es-MX", {
    timeZone: zona,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
  return `[${fecha}]`;
}

const MENSAJE_DE_RESPALDO =
  "Gracias por escribir 🙌 En un momento alguien de la oficina te da seguimiento.";

// Procesa lo que escribió el candidato y le contesta. Modifica `c` (el llamador la guarda).
export async function responderCandidato(c: Conversacion, textoCandidato: string): Promise<void> {
  let contenido = `${notaFecha(c)}\n${textoCandidato}`;
  if (c.contextoPendiente) {
    contenido = `${c.contextoPendiente}\n\n${contenido}`;
    c.contextoPendiente = undefined;
  }
  c.historial.push({ role: "user", content: contenido });
  c.ultimoMensajeCandidato = new Date().toISOString();

  for (let vuelta = 0; vuelta < 6; vuelta++) {
    // La oficina puede cambiar a mitad del turno (asignar_oficina); por eso el
    // bloque de la oficina se arma en cada llamada.
    const respuesta = await cliente.beta.messages.create({
      model: config.modelo,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: config.esfuerzo },
      cache_control: { type: "ephemeral" },
      system: [
        { type: "text", text: INSTRUCCIONES },
        { type: "text", text: bloqueOficina(c) },
      ],
      tools: HERRAMIENTAS,
      messages: c.historial,
    });

    // Se guarda la respuesta completa, sin modificarla (incluye bloques de razonamiento).
    c.historial.push({ role: "assistant", content: respuesta.content });

    if (respuesta.stop_reason === "refusal") {
      console.warn("El modelo declinó responder:", respuesta.stop_details);
      await enviarTexto(c.telefono, MENSAJE_DE_RESPALDO);
      return;
    }

    const texto = respuesta.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text.trim())
      .filter(Boolean)
      .join("\n\n");
    if (texto) await enviarTexto(c.telefono, texto);

    if (respuesta.stop_reason === "pause_turn") continue;
    if (respuesta.stop_reason !== "tool_use") return;

    const llamadas = respuesta.content.filter(
      (b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use",
    );
    const resultados: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const llamada of llamadas) {
      try {
        const salida = await ejecutarHerramienta(c, llamada.name, llamada.input as Record<string, unknown>);
        resultados.push({ type: "tool_result", tool_use_id: llamada.id, content: salida });
      } catch (error) {
        resultados.push({
          type: "tool_result",
          tool_use_id: llamada.id,
          content: `Error: ${(error as Error).message}`,
          is_error: true,
        });
      }
    }
    c.historial.push({ role: "user", content: resultados });
  }
}

// Primer mensaje a quien llenó un formulario (Meta o Tally, vía Make).
// Debe ser una plantilla aprobada porque la persona no ha escrito antes.
export async function contactarLeadDeFormulario(c: Conversacion): Promise<void> {
  const oficina = buscarOficina(c.oficinaId);
  const nombre = (c.nombre || "").split(" ")[0] || "¡Hola";
  await enviarPlantilla(c.telefono, config.plantillaBienvenida, [
    nombre,
    oficina?.nombrePublico ?? "nuestra oficina",
  ]);
  const respuestas = Object.entries(c.formulario?.respuestas ?? {})
    .map(([p, r]) => `- ${p}: ${r}`)
    .join("\n");
  c.contextoPendiente =
    `[Contexto: esta persona llenó el formulario de la campaña y ya le enviamos la plantilla de bienvenida ` +
    `con su nombre (${c.nombre || "sin nombre"}). Sus respuestas en el formulario:\n${respuestas || "- (ninguna)"}\n` +
    `Lo que sigue es su respuesta a esa plantilla.]`;
}
