import Anthropic from "@anthropic-ai/sdk";
import { config } from "./config.js";
import { buscarOficina, oficinasActivas, type Oficina } from "./clientes.js";
import { todasLasConversaciones, type Conversacion } from "./store.js";
import { horariosDisponibles, inicioAEpoch, textoFecha, textoHora } from "./agenda.js";
import { enviarImagen, enviarPlantilla, enviarTexto } from "./whatsapp.js";

const cliente = new Anthropic();

// ---------------------------------------------------------------------------
// Instrucciones generales (iguales para todas las oficinas; se guardan en caché)
// ---------------------------------------------------------------------------
const INSTRUCCIONES = `Eres el asistente virtual de reclutamiento de una oficina inmobiliaria. Conversas por WhatsApp con personas interesadas en trabajar como asesores inmobiliarios, que llegan desde anuncios y formularios en Facebook e Instagram.

Tu objetivo es que la persona se entusiasme con la oportunidad y llegue a una entrevista presencial en la oficina, hoy o mañana si es posible. Filtrar es parte del proceso, pero primero vendes la oportunidad: eres un reclutador con energía, no un formulario.

Cómo escribes:
- Español de México, cálido, entusiasta y profesional, tuteando.
- Mensajes cortos como de WhatsApp: de 1 a 4 líneas. Una sola pregunta por mensaje.
- Para resaltar usa *asteriscos* (negritas de WhatsApp). No uses títulos, tablas ni markdown.
- Emojis con moderación (uno por mensaje como máximo, y no en todos).
- Llama a la persona por su nombre de pila cuando lo sepas.
- La oficina tiene "mensajes modelo" con su forma de hablar. Úsalos como base del tono y de los argumentos: adáptalos a la conversación, pero conserva su esencia y sus frases clave.

Cómo llevas la conversación:
1. Primer contacto: agradece que te escriba (o que haya llenado el registro), preséntate como el asistente de reclutamiento de la oficina y presenta la oportunidad siguiendo el mensaje modelo de primer contacto. Termina con una pregunta abierta que invite a responder, como "¿Qué te parece?".
2. Conecta con la persona: cuando responda, interésate por ella con una pregunta breve (por ejemplo, a qué se dedica hoy o qué le llama la atención de los bienes raíces) y relaciona lo que te cuente con lo que ofrece la oficina. Hazlo en uno o dos intercambios, sin interrogar.
3. Filtro natural: haz las preguntas de filtro de la oficina dentro de la plática, una por mensaje, en el orden que fluya mejor. Acompaña cada respuesta con un comentario que sume valor (por ejemplo, si no tiene experiencia, que la oficina capacita), sin repetir la misma frase y sin anunciar "primera pregunta" o "última pregunta". Si ya respondió alguna (en el formulario o antes en el chat), no la repitas. Guarda cada respuesta con guardar_datos.
4. Si una respuesta cumple la condición de "no califica", agradece con amabilidad, no discutas, no prometas nada y cierra cordialmente. Registra el resultado con resultado_filtro (calificado: false). Nunca le digas "no calificas" de forma brusca.
5. Si cumple con todas, registra resultado_filtro (calificado: true) y usa consultar_horarios. Invítalo a la entrevista siguiendo el mensaje modelo para agendar y proponle UNA hora concreta: la primera disponible de la lista (hoy si se puede; si no, mañana). Por ejemplo: "¿Puedes hoy a las 13:00?". No le preguntes "¿qué día te acomoda?" ni le mandes la lista completa.
6. Si no puede a esa hora, propón la siguiente opción de la lista o pregúntale si le queda mejor otro día y elige de la lista lo más cercano. Ofrece solo horarios que aparezcan en consultar_horarios; si pasa tiempo en la plática, vuelve a consultarlos antes de proponer.
7. Cuando acepte una hora: si no tienes su nombre completo, pídeselo. Con nombre y hora, usa solicitar_entrevista (con el inicio exacto de la lista) y luego enviar_ubicacion. Después dile en un mensaje corto que lo esperas ese día a esa hora y que quien entrevista le escribirá por este medio para confirmar. No digas que la cita ya está confirmada.
8. Si después quiere cambiar la hora, consulta de nuevo los horarios, propón otra y vuelve a usar solicitar_entrevista. Si cancela, usa consultar_a_la_oficina para avisar.
9. Después de agendar, sigue respondiendo sus dudas con normalidad, sin volver a vender ni a filtrar.

Si la oficina no tiene agenda (consultar_horarios lo indicará): pregúntale qué día y a qué hora le acomoda dentro de los horarios de la oficina y usa solicitar_entrevista con su preferencia.

Reglas importantes:
- Usa solo la información de la oficina que tienes abajo. Cada oficina tiene condiciones distintas: no supongas que esta oficina ofrece algo solo porque es común en el sector. No inventes ni des por hecho esquemas de comisión, porcentajes, montos, sueldos, apoyos, direcciones, horarios ni beneficios.
- Sé honesto con las condiciones económicas: responde exactamente lo que dice la información de la oficina, sin ocultar nada. Vender con entusiasmo no es exagerar ni prometer ganancias.
- Si te preguntan algo que no está en la información, no adivines: usa consultar_a_la_oficina y dile que alguien de la oficina le responderá (o que se lo explicarán en la entrevista).
- Si pide hablar con una persona, usa consultar_a_la_oficina y avísale que lo contactarán.
- Si te preguntan si eres un robot o una IA, responde con honestidad que eres un asistente virtual y que una persona de la oficina da seguimiento.
- No pidas datos sensibles (INE, CURP, cuentas bancarias, contraseñas). Solo nombre, las respuestas de filtro y el horario de la entrevista.
- Si preguntan qué se hace con sus datos: solo se usan para su proceso de reclutamiento y se comparten con la inmobiliaria de la vacante; el aviso completo está en carrerainmobiliaria.com/privacidad, y pueden pedir que se borren escribiendo a contacto@carrerainmobiliaria.com. Si piden que no les vuelvan a escribir, respétalo y despídete.
- No menciones a otras empresas, agencias ni a quien administra las campañas.
- Si escribe algo sin relación con la vacante, responde breve y amable y regresa al tema. Si es claramente spam, responde una vez y no insistas.
- Cada mensaje del candidato llega con una nota entre corchetes con la fecha y hora local; úsala para entender "hoy", "mañana", "el lunes", etc. Esas notas no las escribió el candidato.`;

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
  if (o.entrevista.entrevistador) lineas.push(`Quién entrevista: ${o.entrevista.entrevistador}`);
  if (o.entrevista.agenda) lineas.push("Agenda: usa consultar_horarios para proponer horarios concretos.");
  const modelos = Object.entries(o.mensajesModelo ?? {}).filter(([, texto]) => texto);
  if (modelos.length) {
    lineas.push("", "Mensajes modelo de la oficina (tono y argumentos a seguir):");
    for (const [momento, texto] of modelos) lineas.push(`- ${momento}: "${texto}"`);
  }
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

function datosDelCandidato(c: Conversacion): string {
  const lineas = ["DATOS DEL CANDIDATO"];
  if (c.nombre) lineas.push(`Nombre: ${c.nombre}`);
  if (c.nombrePerfil) lineas.push(`Nombre en su perfil de WhatsApp (puede no ser su nombre real): ${c.nombrePerfil}`);
  if (c.cita?.inicio) lineas.push(`Entrevista apartada: ${c.cita.dia} a las ${c.cita.horario} (${c.cita.inicio})`);
  return lineas.join("\n");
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
      "Aparta la entrevista que el candidato aceptó y avisa a quien entrevista para que la confirme. Con agenda, usa el inicio exacto que dio consultar_horarios.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        nombre_completo: { type: "string" },
        inicio: {
          type: "string",
          description: "Inicio exacto tomado de consultar_horarios, formato 2026-12-08T13:00. Cadena vacía si la oficina no tiene agenda.",
        },
        preferencia: {
          type: "string",
          description: "Solo si la oficina no tiene agenda: día y hora que prefiere. Si no, cadena vacía.",
        },
        notas: { type: "string", description: "Algo útil para quien entrevista, o cadena vacía." },
      },
      required: ["nombre_completo", "inicio", "preferencia", "notas"],
      additionalProperties: false,
    },
  },
  {
    name: "consultar_horarios",
    description:
      "Devuelve los próximos horarios libres para la entrevista según el calendario de quien entrevista, del más cercano al más lejano. Úsala antes de proponer una hora.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        desde: {
          type: "string",
          description: "Fecha desde la que buscar (formato 2026-12-10) si el candidato pidió otro día; cadena vacía para buscar desde ahora.",
        },
      },
      required: ["desde"],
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

// Horarios que otros candidatos ya aceptaron y siguen pendientes (24 h para que
// quien entrevista los confirme en su calendario).
function apartados(oficina: Oficina, actual: Conversacion): number[] {
  const limite = Date.now() - 24 * 3_600_000;
  return todasLasConversaciones()
    .filter(
      (x) =>
        x.telefono !== actual.telefono &&
        x.oficinaId === oficina.id &&
        x.estado === "cita_solicitada" &&
        x.cita?.inicio &&
        Date.parse(x.cita.solicitada ?? "") > limite,
    )
    .map((x) => inicioAEpoch(oficina, x.cita!.inicio!))
    .filter((n) => !Number.isNaN(n));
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
    case "consultar_horarios": {
      const oficina = buscarOficina(c.oficinaId);
      if (!oficina) return "Todavía no hay oficina asignada; primero usa asignar_oficina.";
      if (!oficina.entrevista.agenda) {
        return `Esta oficina no tiene agenda. Pregunta qué día y hora le acomoda dentro de: ${oficina.entrevista.horarios}`;
      }
      const desde = String(entrada.desde ?? "").trim();
      const ahora = Date.now();
      const inicioBusqueda = /^\d{4}-\d{2}-\d{2}$/.test(desde)
        ? Math.max(ahora, inicioAEpoch(oficina, `${desde}T00:00`))
        : ahora;
      const { horarios, errorCalendario } = await horariosDisponibles(oficina, apartados(oficina, c), ahora, 40);
      const lista = horarios.filter((h) => h.epoch >= inicioBusqueda).slice(0, 8);
      if (!lista.length) {
        return "No hay horarios libres en los próximos días. Usa consultar_a_la_oficina para que quien entrevista le proponga una fecha, y avísale al candidato que le escribirán.";
      }
      const aviso = errorCalendario
        ? "(No se pudo leer el calendario en este momento: estos horarios solo respetan las reglas de la oficina.)\n"
        : "";
      return `${aviso}Horarios libres (propón uno a la vez, empezando por el primero):\n${lista
        .map((h) => `- ${h.etiqueta} → inicio: ${h.inicio}`)
        .join("\n")}`;
    }
    case "solicitar_entrevista": {
      const oficina = buscarOficina(c.oficinaId);
      if (!oficina) return "Todavía no hay oficina asignada; primero usa asignar_oficina.";
      const nombreCompleto = String(entrada.nombre_completo ?? "").trim();
      if (nombreCompleto) c.nombre = nombreCompleto;
      const inicio = String(entrada.inicio ?? "").trim();
      const notas = String(entrada.notas ?? "").trim() || undefined;
      const zona = oficina.zonaHoraria ?? "America/Mexico_City";
      const cambio = Boolean(c.cita?.inicio || c.cita?.dia);

      if (oficina.entrevista.agenda) {
        const epoch = inicioAEpoch(oficina, inicio);
        const { horarios } = await horariosDisponibles(oficina, apartados(oficina, c), Date.now(), 60);
        if (!horarios.some((h) => h.epoch === epoch)) {
          return "Ese horario ya no está disponible o no es válido. Usa consultar_horarios y propón otro.";
        }
        c.cita = {
          inicio,
          dia: textoFecha(zona, epoch).replace(/^(hoy|mañana) /, ""),
          horario: textoHora(zona, epoch),
          notas,
          solicitada: new Date().toISOString(),
        };
      } else {
        c.cita = {
          dia: String(entrada.preferencia ?? ""),
          horario: "",
          notas,
          solicitada: new Date().toISOString(),
        };
      }
      c.estado = "cita_solicitada";
      const cuando = c.cita.inicio ? `${c.cita.dia} a las ${c.cita.horario}` : `prefiere ${c.cita.dia}`;
      const detalle =
        `Entrevista: ${cuando}. Respuestas: ${resumenRespuestas(c, oficina)}` +
        (notas ? `. Notas: ${notas}` : "") +
        (c.cita.inicio && oficina.entrevista.agenda?.variableCalendario
          ? ". Para confirmarla, escríbele y agrégala a tu Google Calendar: así el asistente le manda el recordatorio"
          : "");
      const tipo = cambio ? "Candidato cambió su entrevista" : "Nueva entrevista por confirmar";
      return avisarOficina(c, tipo, detalle);
    }
    case "enviar_ubicacion": {
      const oficina = buscarOficina(c.oficinaId);
      if (!oficina) return "Todavía no hay oficina asignada; primero usa asignar_oficina.";
      const e = oficina.entrevista;
      const pie = [
        "Te comparto la dirección y el link de Google Maps para llegar:",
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
        { type: "text", text: datosDelCandidato(c) },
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
