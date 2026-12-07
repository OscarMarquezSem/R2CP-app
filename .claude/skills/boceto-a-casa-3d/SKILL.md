---
name: boceto-a-casa-3d
description: Convierte un boceto a mano (foto de servilleta, libreta o croquis de un terreno) en un plano arquitectónico profesional, una casa 3D interactiva que se recorre en primera persona, un modelo editable de SketchUp y un video de recorrido. Úsalo cuando Oscar (o un cliente inmobiliario) comparta un boceto, croquis o plano y pida "hazme un plano", "pásalo a 3D", "quiero recorrer la casa", "modelo SketchUp / SKP", "video de recorrido" o "tour virtual", o cuando quiera mostrar el potencial de un terreno o una remodelación a un comprador.
---

# Del boceto a la casa 3D recorrible

Flujo en 5 pasos, basado en el caso "Mi amigo Diego heredó un terreno" (reel de Maxmaxdata). Cada paso usa el resultado del anterior. Al terminar cada paso, muestra el resultado y pregunta si se ajusta antes de seguir.

## Paso 0: entender el proyecto (preguntas breves)

Antes de dibujar, pregunta solo lo que el boceto no diga:
- Medidas del terreno (frente × fondo) y orientación (hacia dónde sale el sol).
- Número de niveles, recámaras y baños; cochera sí o no.
- Estilo de interiorismo (por defecto: mediterráneo cálido, tipo Maisons du Monde).
- Para qué se usará: venta en preventa, mostrar el potencial de un terreno, remodelación o una demo en un webinar o conferencia.

Si el boceto no trae medidas, propón medidas realistas y márcalas como **supuestas**.

## Paso 1: plano profesional (prompt original: "Hazme un PLANO profesional")

Entrega un plano arquitectónico en planta, de una lámina:
- Muros a escala con grosor (exteriores 20 cm e interiores 12 cm, como referencia), puertas con abatimiento, ventanas, cotas generales y por espacio, y nombre y m² de cada espacio.
- Un cuadro de datos a la derecha con proyecto, escala, superficie construida y útil, tabla de superficies y simbología.
- Formato: SVG dentro de un HTML imprimible, exportado a PDF con el skill `pdf`. Nómbralo `plano-A01-vivienda.pdf`.
- Guarda las medidas en un JSON (`casa.json`: espacios, muros, vanos y niveles). Es la fuente única de verdad para los pasos 2 a 4.

## Paso 2: modelo 3D interactivo (prompt: "Ahora transforma este plano en un MODELO DE 3D interactivo")

Publícalo como artefacto, "Casa 3D recorrible", en un solo HTML con three.js desde CDN:
- Muros extruidos desde `casa.json`, con altura de 2.6 m por nivel, aberturas reales en puertas y ventanas, piso y un terreno de pasto alrededor.
- Mobiliario por habitación con primitivas: cama, sofá, mesa, cocina, baño y plantas, con materiales cálidos.
- Controles: vista de maqueta (órbita) y recorrido en primera persona (WASD o flechas y ratón; joystick táctil en móvil), con colisión con muros.
- Un selector de luz día / atardecer / noche para revisar la iluminación natural.
- Un minimapa del plano con la posición del visitante y botones para saltar a cada habitación.
- Revisa el diseño con el guide de claude-artifacts antes de publicar.

## Paso 3: modelo editable de SketchUp (prompt: "Ahora crea un SKP")

- **Si el conector Trimble SketchUp está activo** (herramientas `build_model`, `save_model` y `get_docs`): primero lee `get_docs`, construye el modelo desde `casa.json` con `build_model` (muros, vanos, losas y techo) y guárdalo con `save_model`. Comparte el enlace al modelo.
- **Si no está activo:** genera un script Ruby de SketchUp (`casa.rb`) que dibuje muros, vanos y losas desde las medidas, con instrucciones para pegarlo en *Extensiones → Consola de Ruby*. Recuerda a Oscar que puede activar el conector en claude.ai → Configuración → Conectores → "Trimble SketchUp".

## Paso 4: video de recorrido (prompt: "Hazme un vídeo de recorrido por la casa")

- Graba el artefacto 3D con Playwright, siguiendo una ruta de cámara predefinida: entrada, sala, cocina, recámaras y baño, de 30 a 60 s a 30 fps. Luego genera un MP4 vertical (1080×1920) y uno horizontal con ffmpeg.
- Opcional: renders fotorrealistas por habitación con Canva (`generate-image`), usando el estilo elegido, para la "visita guiada".
- Opcional: arma el reel final con títulos con el skill `editor-reels-oscar` o con Canva (`create-video`).

## Paso 5: entregable para el negocio

Pregunta cuál necesita y ofrece:
- **Ficha de preventa:** PDF con el plano, 3 renders, superficies y un CTA de contacto.
- **Landing del desarrollo:** un artefacto con el recorrido 3D embebido y un formulario de interés.
- **Demo para conferencia o webinar:** un guion de 60 s que cuente "de una servilleta a un tour 3D en minutos".

## Reglas

- No inventes datos legales ni de costos: uso de suelo, permisos y precio por m² de construcción se piden al usuario o se marcan como estimados.
- Aclara que el plano es **conceptual**: no sustituye un proyecto ejecutivo firmado por un arquitecto.
- Mantén todo consistente con `casa.json`. Si el usuario cambia una medida, actualiza el JSON y regenera lo que dependa de él.
