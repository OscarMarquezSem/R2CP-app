// Simulador: platica con el agente desde la terminal, sin WhatsApp.
//   npm run simular
// Comandos:  /lead  → simula que llegó un lead de formulario
//            /nuevo → empieza otra conversación   /salir → termina
process.env.MODO_PRUEBA = "true";
process.env.DEBOUNCE_MS = "10";
process.env.DATA_DIR ??= "./data-simulador";

import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";

const { usarSalidaPrueba } = await import("../src/whatsapp.js");
const { recibirMensaje, esperarColas } = await import("../src/server.js");
const { contactarLeadDeFormulario } = await import("../src/agente.js");
const { nuevaConversacion, guardarConversacion } = await import("../src/store.js");
const { oficinasActivas } = await import("../src/clientes.js");

let telefono = `52998${Date.now().toString().slice(-7)}`;
usarSalidaPrueba((destino, texto) => {
  const quien = destino === telefono ? "🤖 Agente" : `📣 Aviso a la oficina (${destino})`;
  console.log(`\n${quien}:\n${texto}\n`);
});

const rl = readline.createInterface({ input: stdin, output: stdout });
console.log("Simulador del agente de reclutamiento. Escribe como si fueras un candidato.");
console.log("Comandos: /lead  /nuevo  /salir\n");

while (true) {
  const linea = (await rl.question("👤 Tú: ")).trim();
  if (!linea) continue;
  if (linea === "/salir") break;
  if (linea === "/nuevo") {
    telefono = `52998${Date.now().toString().slice(-7)}`;
    console.log("(nueva conversación)\n");
    continue;
  }
  if (linea === "/lead") {
    const c = nuevaConversacion(telefono);
    c.nombre = "Ana López";
    c.oficinaId = oficinasActivas()[0]?.id;
    c.formulario = {
      respuestas: { "¿Estás dispuesto a trabajar solo por comisión?": "Sí", "¿Tienes auto?": "Sí" },
      recibido: new Date().toISOString(),
    };
    await contactarLeadDeFormulario(c);
    guardarConversacion(c);
    continue;
  }
  recibirMensaje(telefono, linea, { nombrePerfil: "Candidato de prueba" });
  await esperarColas();
}
rl.close();
