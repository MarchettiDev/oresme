# Reglas de diseño

Criterios para que una escena se entienda proyectada, no solo en el preview.
Salieron de romper láminas de verdad; el auditor de layout es su versión
automática.

## Regla 0 — la UX primero

Una escena bonita que no se lee no sirve. Ante cualquier duda entre "queda
lindo" y "se entiende", gana lo segundo.

## El lienzo acumula

No hay borrado implícito. Lo que dibujaste en el segundo 2 sigue ahí en el 20.
Consecuencias:

1. **El frame que hay que juzgar es el último**, no el del medio. Ahí se
   concentran todos los choques.
2. Si algo ya cumplió su función, sacalo con un `clear` etiquetado en vez de
   dibujar encima.
3. Verificalo a tamaño real. Una captura reducida disimula solapamientos de
   10–20 px que en pantalla completa rompen la lámina — ese fue exactamente el
   error que originó este documento.

## Diseño por carriles

Repartí el lienzo en bandas y asigná cada cosa a la suya:

- una fila por acto (arriba lo que pasa primero, abajo lo que sigue);
- una banda central reservada al **razonamiento** (los textos que explican);
- los datos entran por un borde y las respuestas salen por el otro.

Concretamente, en las escenas de sistemas de la galería: las flechas de entrada
terminan en el borde izquierdo del bloque central y las de salida arrancan del
derecho, así el centro queda libre para el texto que explica la decisión.

## Dato y decisión, separados

La **etiqueta de la flecha** lleva el dato (`28.3°`, `GET /precios`). El **texto
del centro** lleva el razonamiento (`¿supera 27°? → SÍ`). Mezclarlos obliga a
leer dos cosas en el mismo lugar.

## Cuando algo tiene que ir sobre un trazo

Usá `"chip": true`. Dibuja un fondo del color del lienzo detrás del texto y
garantiza la legibilidad. Es una decisión explícita, no un parche: el auditor
deja de reportar ese texto contra trazos justamente porque declaraste que tapa
lo que tiene detrás.

Lo que el chip **no** arregla es texto sobre texto. Eso siempre es un error.

## Respiro narrativo

Un `wait` antes de cada giro ("pero…", "salvo que…"). El público necesita
terminar de leer lo anterior antes de que aparezca lo siguiente. Sin pausas, la
escena se siente apurada aunque cada paso dure lo mismo.

## Color con significado

- azul → datos que llegan
- naranja → decisión o acción
- verde → resultado
- muted → anotaciones y grilla

Usá los roles del tema, no hex sueltos: una escena escrita con roles funciona
igual en oscuro, en papel y en alto contraste.

## Checklist antes de dar una escena por lista

1. ¿La pestaña **Revisión** está en cero errores?
2. ¿Miraste el **frame final** de cada bloque, a tamaño real, no la animación?
3. ¿Cada texto que va sobre algo tiene `chip`?
4. ¿Hay un `wait` antes de cada giro?
5. ¿Se entiende con el sonido apagado?
6. ¿Sigue leyéndose en el tema de alto contraste?
