import express, { type Request, type Response } from "express";
import { config, revisarConfiguracion } from "./config.js";
import { buscarOficina, detectarOficina, oficinasActivas } from "./clientes.js";
import { contactarLeadDeFormulario, responderCandidato } from "./agente.js";
import {
  guardarConversacion,
  normalizarTelefono,
  nuevaConversacion,
  borrarConversacion,
  obtenerConversacion,
  todasLasConversaciones,
  yaProcesado,
} from "./store.js";
import { consultarGraph, enviarTexto, firmaValida, marcarLeido } from "./whatsapp.js";
import { iniciarRecordatorios } from "./recordatorios.js";
import { horariosDisponibles, urlCalendario } from "./agenda.js";

// ---------------------------------------------------------------------------
// Cola por candidato: junta mensajes seguidos y los procesa de uno en uno
// ---------------------------------------------------------------------------
interface Pendiente {
  textos: string[];
  anuncioId?: string;
  nombrePerfil?: string;
  bsuid?: string;
  temporizador?: NodeJS.Timeout;
}
const pendientes = new Map<string, Pendiente>();
// Últimos mensajes recibidos (solo en memoria), para verlos desde el panel;
// útil, por ejemplo, para leer un código de verificación que Meta mande al número.
const recientes: { hora: string; de: string; texto: string }[] = [];
const enCurso = new Map<string, Promise<void>>();

export function recibirMensaje(
  telefono: string,
  texto: string,
  extra: { anuncioId?: string; nombrePerfil?: string; bsuid?: string } = {},
): void {
  const tel = normalizarTelefono(telefono);
  const p = pendientes.get(tel) ?? { textos: [] };
  p.textos.push(texto);
  p.anuncioId ??= extra.anuncioId;
  p.nombrePerfil ??= extra.nombrePerfil;
  p.bsuid ??= extra.bsuid;
  if (p.temporizador) clearTimeout(p.temporizador);
  p.temporizador = setTimeout(() => {
    pendientes.delete(tel);
    const anterior = enCurso.get(tel) ?? Promise.resolve();
    const siguiente = anterior
      .then(() => procesar(tel, p))
      .catch((error) => console.error(`Error con ${tel}:`, error));
    enCurso.set(tel, siguiente);
    siguiente.finally(() => {
      if (enCurso.get(tel) === siguiente) enCurso.delete(tel);
    });
  }, config.esperaMensajesMs);
  pendientes.set(tel, p);
}

// Para el simulador: espera a que termine todo lo que está en cola.
export async function esperarColas(): Promise<void> {
  while (pendientes.size || enCurso.size) {
    await Promise.all(enCurso.values());
    await new Promise((r) => setTimeout(r, 50));
  }
}

async function procesar(telefono: string, p: Pendiente): Promise<void> {
  // Para pruebas: "#reiniciar" borra la conversación de ese número y empieza de cero.
  if (p.textos.some((t) => t.trim().toLowerCase() === "#reiniciar")) {
    borrarConversacion(telefono);
    await enviarTexto(telefono, "Conversación reiniciada. Escribe de nuevo como si fuera la primera vez.");
    return;
  }
  const c = obtenerConversacion(telefono) ?? nuevaConversacion(telefono);
  if (p.nombrePerfil) c.nombrePerfil = p.nombrePerfil;
  if (p.bsuid) c.bsuid = p.bsuid;
  if (p.anuncioId) c.anuncioId ??= p.anuncioId;
  const texto = p.textos.join("\n");
  if (!c.oficinaId) {
    c.oficinaId = detectarOficina({ anuncioId: p.anuncioId, texto })?.id;
  }
  try {
    await responderCandidato(c, texto);
  } finally {
    guardarConversacion(c);
  }
}

// ---------------------------------------------------------------------------
// Traducir los mensajes de WhatsApp a texto para el agente
// ---------------------------------------------------------------------------
interface MensajeWhatsApp {
  id: string;
  from?: string;
  from_user_id?: string;
  type: string;
  text?: { body: string };
  button?: { text: string };
  interactive?: { button_reply?: { title: string }; list_reply?: { title: string } };
  referral?: { source_id?: string; headline?: string; body?: string };
}

function textoDe(m: MensajeWhatsApp): string {
  switch (m.type) {
    case "text":
      return m.text?.body ?? "";
    case "button":
      return m.button?.text ?? "";
    case "interactive":
      return m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? "";
    case "audio":
      return "[El candidato mandó una nota de voz que no puedes escuchar. Pídele amablemente que lo escriba.]";
    default:
      return `[El candidato mandó un mensaje de tipo "${m.type}" que no puedes ver. Pídele que lo escriba.]`;
  }
}

// ---------------------------------------------------------------------------
// Servidor
// ---------------------------------------------------------------------------
type RequestConCuerpo = Request & { cuerpoCrudo?: Buffer };

export function crearApp() {
  const app = express();
  // Fotos de las oficinas (WhatsApp las descarga desde aquí).
  app.use("/fotos", express.static("config/fotos"));

  app.use(
    express.json({
      limit: "2mb",
      verify: (req, _res, buf) => {
        (req as RequestConCuerpo).cuerpoCrudo = buf;
      },
    }),
  );

  app.get("/salud", (_req, res) => {
    res.json({ ok: true, faltan: revisarConfiguracion() });
  });

  // Meta llama aquí una vez para comprobar el webhook.
  app.get("/webhook", (req, res) => {
    if (
      req.query["hub.mode"] === "subscribe" &&
      req.query["hub.verify_token"] === config.whatsappVerifyToken
    ) {
      res.status(200).send(String(req.query["hub.challenge"] ?? ""));
    } else {
      res.sendStatus(403);
    }
  });

  // Mensajes entrantes de WhatsApp.
  app.post("/webhook", (req: RequestConCuerpo, res: Response) => {
    if (!firmaValida(req.cuerpoCrudo ?? Buffer.alloc(0), req.get("x-hub-signature-256"))) {
      res.sendStatus(401);
      return;
    }
    res.sendStatus(200); // Meta necesita respuesta rápida; procesamos después.

    for (const entrada of req.body?.entry ?? []) {
      for (const cambio of entrada.changes ?? []) {
        const valor = cambio.value ?? {};
        for (const estado of valor.statuses ?? []) {
          if (estado.status === "failed") {
            console.warn("Mensaje no entregado:", JSON.stringify(estado.errors ?? estado));
          }
        }
        const contactos: { wa_id?: string; user_id?: string; profile?: { name?: string } }[] =
          valor.contacts ?? [];
        for (const m of (valor.messages ?? []) as MensajeWhatsApp[]) {
          if (yaProcesado(m.id)) continue;
          // Si oculta su número (nombre de usuario), solo llega el BSUID.
          const quien = m.from || m.from_user_id;
          if (!quien) continue;
          void marcarLeido(m.id);
          const contacto = contactos.find(
            (x) => (m.from && x.wa_id === m.from) || (m.from_user_id && x.user_id === m.from_user_id),
          );
          const nombrePerfil = contacto?.profile?.name;
          let texto = textoDe(m);
          if (m.referral) {
            texto = `[Llegó desde un anuncio: "${m.referral.headline ?? ""}"]\n${texto}`;
          }
          recientes.unshift({ hora: new Date().toISOString(), de: quien, texto });
          recientes.splice(30);
          recibirMensaje(quien, texto, {
            anuncioId: m.referral?.source_id,
            nombrePerfil,
            bsuid: m.from_user_id ?? contacto?.user_id,
          });
        }
      }
    }
  });

  const autorizado = (req: Request): boolean =>
    Boolean(config.clavePanel) &&
    (req.get("x-clave") === config.clavePanel || req.query.clave === config.clavePanel);

  // Make manda aquí los leads de formularios de Meta o Tally.
  // Cuerpo: { telefono, nombre, formulario_id?, oficina_id?, respuestas?: { pregunta: respuesta } }
  app.post("/leads", async (req, res) => {
    if (!autorizado(req)) {
      res.sendStatus(401);
      return;
    }
    const { telefono, nombre, formulario_id, oficina_id, respuestas } = req.body ?? {};
    if (!telefono) {
      res.status(400).json({ error: "Falta el teléfono" });
      return;
    }
    const tel = normalizarTelefono(String(telefono));
    const existente = obtenerConversacion(tel);
    const c = existente ?? nuevaConversacion(tel);
    c.nombre ||= nombre ? String(nombre) : undefined;
    c.formulario = {
      formularioId: formulario_id ? String(formulario_id) : undefined,
      respuestas: Object.fromEntries(
        Object.entries(respuestas ?? {}).map(([k, v]) => [String(k), String(v)]),
      ),
      recibido: new Date().toISOString(),
    };
    c.oficinaId ||=
      buscarOficina(oficina_id)?.id ?? detectarOficina({ formularioId: c.formulario.formularioId })?.id;

    if (existente && existente.historial.length > 0) {
      // Ya está platicando con el agente: solo agregamos los datos del formulario.
      c.contextoPendiente = `[Nota: esta persona también llenó el formulario. Respuestas: ${JSON.stringify(c.formulario.respuestas)}]`;
      guardarConversacion(c);
      res.json({ ok: true, accion: "datos_agregados" });
      return;
    }
    if (!c.oficinaId) {
      guardarConversacion(c);
      res.status(422).json({ error: "No se pudo identificar la oficina de este formulario" });
      return;
    }
    try {
      await contactarLeadDeFormulario(c);
      guardarConversacion(c);
      res.json({ ok: true, accion: "contactado" });
    } catch (error) {
      guardarConversacion(c);
      console.error("No se pudo contactar al lead:", error);
      res.status(502).json({ error: (error as Error).message });
    }
  });

  // Diagnóstico: estado del número en Meta y apps suscritas a la cuenta.
  // Últimos mensajes que llegaron al número. Uso: /panel/mensajes?clave=...
  app.get("/panel/mensajes", (req, res) => {
    if (!autorizado(req)) {
      res.sendStatus(401);
      return;
    }
    res.json(recientes);
  });

  // Horarios que el agente ofrecería ahora mismo (para revisar que lee el calendario).
  // Uso: /panel/horarios?clave=...&oficina=cancun-01
  app.get("/panel/horarios", async (req, res) => {
    if (!autorizado(req)) {
      res.sendStatus(401);
      return;
    }
    const oficina = buscarOficina(String(req.query.oficina ?? "")) ?? oficinasActivas()[0];
    const agenda = oficina?.entrevista.agenda;
    if (!oficina || !agenda) {
      res.json({ error: "Esa oficina no tiene agenda configurada" });
      return;
    }
    const { horarios, errorCalendario } = await horariosDisponibles(oficina, [], Date.now(), 30);
    res.json({
      oficina: oficina.id,
      calendario: urlCalendario(agenda)
        ? errorCalendario
          ? `No se pudo leer: ${errorCalendario}`
          : "Conectado y leído correctamente"
        : `Falta la variable ${agenda.variableCalendario ?? "(sin variableCalendario)"}`,
      horariosLibres: horarios.map((h) => h.etiqueta),
    });
  });

  // Uso: /panel/estado?clave=...&cuenta=ID_CUENTA_WHATSAPP
  app.get("/panel/estado", async (req, res) => {
    if (!autorizado(req)) {
      res.sendStatus(401);
      return;
    }
    const cuenta = String(req.query.cuenta ?? config.whatsappCuentaId);
    const numero = await consultarGraph(
      "GET",
      `${config.whatsappPhoneNumberId}?fields=display_phone_number,verified_name,name_status,status,platform_type,quality_rating`,
    );
    const suscripciones = cuenta
      ? await consultarGraph("GET", `${cuenta}/subscribed_apps`)
      : { status: 0, respuesta: "Agrega &cuenta=ID_CUENTA_WHATSAPP para revisar las suscripciones" };
    res.json({ numero, suscripciones });
  });

  // Suscribe esta app a la cuenta de WhatsApp para que Meta mande los mensajes al webhook.
  // Uso: /panel/conectar?clave=...&cuenta=ID_CUENTA_WHATSAPP
  app.get("/panel/conectar", async (req, res) => {
    if (!autorizado(req)) {
      res.sendStatus(401);
      return;
    }
    const cuenta = String(req.query.cuenta ?? config.whatsappCuentaId);
    if (!cuenta) {
      res.status(400).json({ error: "Falta &cuenta=ID_CUENTA_WHATSAPP" });
      return;
    }
    res.json(await consultarGraph("POST", `${cuenta}/subscribed_apps`));
  });

  // Reporte de candidatos en CSV (para abrir en Excel o Google Sheets).
  app.get("/panel/candidatos.csv", (req, res) => {
    if (!autorizado(req)) {
      res.sendStatus(401);
      return;
    }
    const celda = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const filas = [
      ["fecha", "oficina", "nombre", "telefono", "estado", "motivo", "cita_dia", "cita_hora", "respuestas"],
      ...todasLasConversaciones()
        .sort((a, b) => a.creado.localeCompare(b.creado))
        .map((c) => [
          c.creado.slice(0, 10),
          c.oficinaId,
          c.nombre || c.nombrePerfil,
          c.telefono,
          c.estado,
          c.motivoResultado,
          c.cita?.dia,
          c.cita?.horario,
          Object.entries(c.respuestas)
            .map(([k, v]) => `${k}: ${v}`)
            .join(" | "),
        ]),
    ];
    res.type("text/csv; charset=utf-8");
    res.send("﻿" + filas.map((f) => f.map(celda).join(",")).join("\n"));
  });

  return app;
}

// Arranque (no se ejecuta cuando el simulador o las pruebas importan este archivo)
if (process.argv[1] && /server\.(ts|js)$/.test(process.argv[1])) {
  const faltan = revisarConfiguracion();
  if (faltan.length) console.warn(`⚠️  Faltan variables de entorno: ${faltan.join(", ")}`);
  for (const o of oficinasActivas()) {
    if (JSON.stringify(o).includes("[PENDIENTE")) {
      console.warn(`⚠️  La oficina "${o.id}" tiene datos [PENDIENTE] en ${config.archivoClientes}`);
    }
  }
  const servidor = crearApp().listen(config.puerto, () => {
    console.log(`Agente de reclutamiento escuchando en el puerto ${config.puerto}`);
  });
  iniciarRecordatorios();

  // Un error suelto se registra en los logs, pero no tumba al agente.
  process.on("unhandledRejection", (error) => console.error("Error no controlado (promesa):", error));
  process.on("uncaughtException", (error) => console.error("Error no controlado:", error));

  // Railway manda SIGTERM al publicar una versión nueva: terminamos de contestar
  // lo que esté en curso y salimos limpio (código 0) para que no cuente como caída.
  let apagando = false;
  const apagar = async (senal: string) => {
    if (apagando) return;
    apagando = true;
    console.log(`${senal} recibido: terminando lo pendiente antes de apagar…`);
    servidor.close();
    await Promise.race([esperarColas(), new Promise((r) => setTimeout(r, 20_000))]);
    process.exit(0);
  };
  process.on("SIGTERM", () => void apagar("SIGTERM"));
  process.on("SIGINT", () => void apagar("SIGINT"));
}
