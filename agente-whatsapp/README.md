# Agente de reclutamiento por WhatsApp

Asistente de IA (Claude) que atiende a los candidatos de las campañas de **Quiero Ser Asesor Inmobiliario** en el número de API **+52 998 413 7770**.

## Qué hace

1. **Recibe** a los candidatos que escriben por WhatsApp (anuncios, link de la web) y a los que **llenan un formulario** (Meta o Tally, vía Make). A estos últimos les escribe primero con una plantilla.
2. **Identifica la oficina** (cliente) por el formulario, el anuncio o la ciudad que menciona el candidato.
3. **Vende la oportunidad** con el tono de los `mensajesModelo` de la oficina, se interesa por la persona y no inventa nada.
4. **Filtra** dentro de la plática con las preguntas de la oficina (por ejemplo: ¿aceptas trabajar solo por comisión?).
5. Si el candidato califica, **le propone una hora concreta** para la entrevista (hoy si se puede, si no mañana), leyendo el Google Calendar de quien entrevista. Si no puede, le ofrece la siguiente.
6. Cuando acepta, le manda **la foto de la fachada, la dirección y el mapa**, y **avisa por WhatsApp a quien entrevista** para que confirme.
7. Cuando quien entrevista **agrega la cita a su Google Calendar**, el asistente le manda al candidato un **recordatorio el mismo día a las 8:00** (si agendó ese mismo día, no hace falta).
8. Si el candidato pregunta algo que no sabe, o pide hablar con una persona, **le avisa a la oficina**.
9. Guarda todo, y puedes **descargar un reporte CSV** de candidatos.

## Estructura

| Archivo | Para qué |
|---|---|
| `config/clientes.json` | **Lo que editas tú**: una entrada por oficina (qué ofrece, preguntas de filtro, dudas frecuentes, dirección, horarios, a quién avisar) |
| `src/agente.ts` | Instrucciones del agente y sus herramientas |
| `src/server.ts` | Servidor: webhook de WhatsApp, entrada de leads de Make y reporte |
| `src/agenda.ts` | Lee Google Calendar y calcula los horarios libres |
| `src/recordatorios.ts` | Manda el recordatorio de la entrevista |
| `src/whatsapp.ts` | Envío de mensajes y plantillas por la API de WhatsApp |
| `scripts/simular.ts` | Simulador para platicar con el agente desde la terminal |

## Agregar o cambiar una oficina

Edita `config/clientes.json`. Para un cliente nuevo, copia el bloque de `cancun-01`, cambia el `id` y llena los datos. El agente toma los cambios en un minuto, sin reiniciar.

- `preguntasFiltro`: usa 3 o 4. Si una pregunta descalifica, escribe en `descalificaSi` cuándo ocurre. Si es solo informativa, quita `descalificaSi`.
- `avisos`: WhatsApp del gerente con formato `52` + 10 dígitos (ejemplo: `529981234567`).
- `origen.formularios`: IDs de los formularios de Meta de ese cliente (los manda Make).
- `origen.palabrasClave`: ciudades o palabras que, si aparecen en el primer mensaje, llevan a esa oficina.
- `mensajesModelo`: los mensajes que la oficina ya usa (primer contacto, agendar, ubicación, recordatorio). El agente copia su tono y sus argumentos.
- `entrevista.agenda`: días (1 = lunes … 7 = domingo), horas de inicio, duración, anticipación mínima y cuántos días adelante ofrecer. `variableCalendario` es el **nombre** de la variable de Railway donde va la dirección secreta iCal de Google Calendar (nunca la dirección misma en este archivo). Sin esa variable, el agente ofrece horarios solo con las reglas de la agenda.

### Conectar Google Calendar (solo lectura)

Google Calendar → ⚙️ **Configuración** → en la columna izquierda, bajo *Configuración de mis calendarios*, tu calendario → **Integrar el calendario** → **Dirección secreta en formato iCal** → copiar. En Railway, agrégala como variable con el nombre de `variableCalendario` (por ejemplo `CALENDARIO_CANCUN`). Es secreta: quien la tenga puede ver tu agenda.

El agente no ofrece horarios en los que tengas un evento (los eventos marcados como *Disponible* no bloquean), y aparta por 24 horas los que otro candidato ya aceptó mientras los confirmas.

## Plantillas que hay que crear en WhatsApp Manager

**WhatsApp Manager → Plantillas de mensajes → Crear plantilla**, idioma **Español (MEX)**:

**1. `bienvenida_candidato`** (categoría *Marketing*). Es el primer mensaje a quien llenó un formulario.
```
Hola {{1}} 👋 Soy el asistente de reclutamiento de {{2}}. Recibimos tus datos para la vacante de asesor inmobiliario. ¿Te comparto la información?
```
Encabezado de texto fijo (opcional): `Vacante de asesor inmobiliario`. Botones de respuesta rápida: `Sí, me interesa` y `Ahora no`.

**2. `aviso_nuevo_candidato`** (categoría *Utilidad*). Es el aviso al gerente de la oficina.
```
🔔 Aviso del asistente de reclutamiento: {{1}}

Candidato: {{2}}
WhatsApp: {{3}}
Detalle: {{4}}

Escríbele directamente para confirmar la entrevista. Este aviso lo envía automáticamente el asistente de reclutamiento de Quiero Ser Asesor Inmobiliario.
```
**3. `recordatorio_entrevista`** (categoría *Utilidad*). Recordatorio al candidato el día de la entrevista, a las 8:00.
```
Hola {{1}}, te recuerdo tu cita de {{2}} a las {{3}} en {{4}}. Te comparto de nuevo la ubicación para llegar: {{5}} ¡Te esperamos!
```
Ejemplos: `Ana`, `hoy jueves, 10 de diciembre`, `12:00`, `Top Properties Bienes Raíces`, `https://maps.app.goo.gl/...`.

Meta rechaza plantillas que empiezan o terminan con una variable, o que tienen pocas palabras para sus variables.

## Probar en tu computadora (sin WhatsApp)

```bash
npm install
cp .env.example .env      # pon tu ANTHROPIC_API_KEY
npm run simular
```
Escribe como si fueras un candidato. `/lead` simula un lead de formulario, `/nuevo` empieza otra conversación y `/salir` termina.

Pruebas automáticas (no usan Claude ni WhatsApp): `npm test`

## Publicarlo (Railway, recomendado)

1. En **railway.app**: *New Project* → *Deploy from GitHub repo* → elige este repositorio.
2. En *Settings*: **Root Directory** `agente-whatsapp`, **Build Command** `npm install && npm run build`, **Start Command** `npm start`.
3. Agrega un **Volume** montado en `/data` y la variable `DATA_DIR=/data`. Así no se pierden las conversaciones al reiniciar.
4. En *Variables*, captura todas las de `.env.example` con sus valores reales.
5. En *Networking* → **Generate Domain**. Te da una URL como `https://agente-xxxx.up.railway.app`.
6. Comprueba que `https://TU-URL/salud` responda `{"ok":true,"faltan":[]}`.

## Conectar el número de WhatsApp (una sola vez)

1. **Token permanente:** en el portafolio *Quiero Ser Asesor Inmobiliario* → *Usuarios del sistema* → crea un usuario administrador, asígnale la cuenta de WhatsApp y tu app, y genera un token con los permisos `whatsapp_business_messaging` y `whatsapp_business_management`. Ese token va en `WHATSAPP_TOKEN`.
2. **Registrar el número con tu PIN de 6 dígitos:**
   ```bash
   curl -X POST "https://graph.facebook.com/v25.0/1474334779094919/register" \
     -H "Authorization: Bearer $WHATSAPP_TOKEN" -H "Content-Type: application/json" \
     -d '{"messaging_product":"whatsapp","pin":"TU_PIN"}'
   ```
3. **Webhook:** developers.facebook.com → tu app → WhatsApp → *Configuración*:
   - URL de devolución de llamada: `https://TU-URL/webhook`
   - Token de verificación: el mismo de `WHATSAPP_VERIFY_TOKEN`
   - Suscríbete al campo **messages**.
4. **Suscribir la cuenta de WhatsApp a la app** (el ID de la cuenta está en WhatsApp Manager):
   ```bash
   curl -X POST "https://graph.facebook.com/v25.0/1480595577587489/subscribed_apps" \
     -H "Authorization: Bearer $WHATSAPP_TOKEN"
   ```

## Conectar Make (leads de formularios)

Al final de tu escenario de Make (después del formulario de Meta o Tally), agrega un módulo **HTTP → Make a request**:
- **URL:** `https://TU-URL/leads`
- **Método:** POST
- **Encabezado:** `x-clave` = el valor de `CLAVE_PANEL`
- **Body (JSON):**
  ```json
  {
    "telefono": "{{teléfono del formulario}}",
    "nombre": "{{nombre}}",
    "formulario_id": "{{ID del formulario}}",
    "oficina_id": "cancun-01",
    "respuestas": { "¿Trabajarías solo por comisión?": "{{respuesta}}" }
  }
  ```
  `oficina_id` es opcional si el ID del formulario ya está en `origen.formularios` de la oficina.

Tu flujo actual a MailerLite no cambia: este paso se agrega aparte.

## Diagnóstico desde el navegador

Con la `CLAVE_PANEL` puedes revisar y conectar el número sin usar comandos:

- `/salud`: muestra qué variables faltan (`"faltan":[]` = todo listo).
- `/panel/estado?clave=TU_CLAVE&cuenta=ID_CUENTA_WHATSAPP`: estado del número en Meta (`platform_type: CLOUD_API` = registrado) y apps suscritas a la cuenta.
- `/panel/conectar?clave=TU_CLAVE&cuenta=ID_CUENTA_WHATSAPP`: suscribe la app a la cuenta para que Meta mande los mensajes al webhook (equivale al `curl` de `subscribed_apps`).

`cuenta` se puede omitir si defines la variable `WHATSAPP_CUENTA_ID`.

## Reporte de candidatos

`https://TU-URL/panel/candidatos.csv?clave=TU_CLAVE_PANEL` descarga un CSV con fecha, oficina, nombre, teléfono, estado (calificado, no calificado, cita solicitada), respuestas y la cita pedida. Se abre en Excel o Google Sheets.

## Hoja de Google Sheets de la oficina (opcional)

Susy puede escribir en la hoja de la oficina a cada candidato que califica (al apartar su entrevista) o que queda para revisión.

1. En la hoja: **Extensiones → Apps Script**, pega `docs/hoja-apps-script.gs`, guarda.
2. **Implementar → Nueva implementación → Aplicación web**. Ejecutar como: *yo*. Acceso: *cualquier usuario*. Autoriza.
3. Copia la URL y ponla en Railway como variable (por ejemplo `HOJA_IAD`). Es secreta.
4. En la oficina: `"hoja": { "variable": "HOJA_IAD", "campana": "WhatsApp – Susy" }`.

Escribe en la pestaña `Entradas Meta` con encabezados estilo Meta (`created_time`, `full_name`, `whatsapp`, `nivel_de_estudios`, `campaign_name`) más `resultado_susy`, `respuestas_susy` y `notas_susy`.
