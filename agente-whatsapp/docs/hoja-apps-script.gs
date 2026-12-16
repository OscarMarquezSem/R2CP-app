// Apps Script para que Susy escriba candidatos en la hoja de la oficina.
// Va en la hoja: Extensiones → Apps Script. Pega esto, guarda e implementa
// como "Aplicación web" (Ejecutar como: yo · Quién tiene acceso: cualquier usuario).
// La URL que te da va en Railway como variable (p. ej. HOJA_IAD). Es secreta.

// ID de la hoja (lo que va entre /d/ y /edit en su dirección). Vacío = la hoja donde está el script.
const ID_HOJA = "";
const PESTANA = "Entradas Meta";
const ORDEN = [
  "created_time", "full_name", "whatsapp", "nivel_de_estudios", "campaign_name",
  "resultado_susy", "respuestas_susy", "notas_susy",
];

function doPost(e) {
  const datos = JSON.parse(e.postData.contents);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const hoja = (ID_HOJA ? SpreadsheetApp.openById(ID_HOJA) : SpreadsheetApp.getActive()).getSheetByName(PESTANA);
    let encabezados = hoja.getLastColumn() ? hoja.getRange(1, 1, 1, hoja.getLastColumn()).getValues()[0] : [];
    if (!encabezados.filter(String).length) {
      encabezados = ORDEN.slice();
      hoja.getRange(1, 1, 1, encabezados.length).setValues([encabezados]);
    }
    for (const k of Object.keys(datos)) {
      if (!encabezados.includes(k)) {
        encabezados.push(k);
        hoja.getRange(1, encabezados.length).setValue(k);
      }
    }
    const fila = encabezados.map((h) => (datos[h] === undefined ? "" : String(datos[h])));
    const n = hoja.getLastRow() + 1;
    const rango = hoja.getRange(n, 1, 1, fila.length);
    rango.setNumberFormat("@"); // texto tal cual: que no convierta fechas ni números
    rango.setValues([fila]);
    return ContentService.createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}
