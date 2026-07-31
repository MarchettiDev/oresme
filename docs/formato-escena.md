# Formato de escena

Referencia completa. Todo lo que sigue es JSON plano: se puede escribir en el
editor de la app, guardar como `.json` o importar desde TypeScript con tipos
(`src/oresme/types.ts`).

## Escena

```jsonc
{
  "id": "mi-escena",          // obligatorio, único
  "title": "Mi escena",       // obligatorio
  "description": "…",         // opcional, se ve en la galería
  "category": "Matemática",   // opcional, agrupa en la lista
  "w": 1280,                  // lienzo lógico; se escala con política "contain"
  "h": 720,
  "theme": "carbon",          // carbon · paper · blueprint · contrast
  "params": [ … ],
  "frames": { … },
  "steps": [ … ]
}
```

El lienzo lógico no es la resolución de salida: la escena se centra y se escala
para entrar en el aspecto elegido. `1280×720` funciona bien para todo.

## Parámetros

```jsonc
{ "name": "m", "label": "pendiente", "min": -3, "max": 3, "step": 0.1, "value": 1, "unit": "°" }
```

`name` tiene que ser un identificador válido: pasa a ser una variable en todas
las expresiones de la escena. `value` es el valor inicial.

## Frames

Un frame es un rectángulo del lienzo con coordenadas matemáticas.

```jsonc
"frames": {
  "g": { "at": [150, 96], "w": 980, "h": 470, "x": [-6, 6], "y": [-6, 6] }
}
```

- `at`, `w`, `h`: posición y tamaño **en píxeles del lienzo**.
- `x`, `y`: dominio y rango. El eje Y apunta **hacia arriba**.

Un paso con `"frame": "g"` recibe sus posiciones en unidades del dominio.

> Ojo: `w` y `h` de `box` y `highlight` son **siempre píxeles**, aunque el paso
> tenga `frame`. Solo la posición se transforma.

## Campos comunes a todos los pasos

| Campo | Tipo | Qué hace |
|-------|------|----------|
| `id` | string | Identificador estable (auditoría, notas) |
| `duration` | número | Segundos de la animación de entrada (0.8 por defecto) |
| `parallel` | bool | Arranca junto al paso anterior |
| `delay` | número | Espera extra antes de arrancar |
| `color` | string | Rol del tema o color CSS |
| `tag` | string | Grupo, para poder borrarlo con `clear` |
| `frame` | string | Sistema de coordenadas del paso |
| `ease` | string | `linear` · `inOut` · `out` · `outBack` |
| `note` | string | Nota del orador: nunca se dibuja |

**Roles de color:** `ink`, `muted`, `accent`, `blue`, `green`, `red`, `violet`,
`bg`. Conviene usar roles y no hex: así la escena funciona en los cuatro temas.

Convención editorial de la galería: azul = datos que llegan · naranja =
decisión o acción · verde = resultado · muted = anotaciones.

## Expresiones

Cualquier campo numérico acepta una cadena. Se evalúa con un parser propio
(sin `eval`), así que una escena que venga por URL o pegada del portapapeles no
puede ejecutar nada.

Variables disponibles: los parámetros de la escena, `x` dentro de `fn`, y `t`
(segundo actual).

```
+ - * / % ^   ( )   < > <= >= == != && ||
sin cos tan asin acos atan sinh cosh tanh
sqrt cbrt abs floor ceil round sign exp
ln log(x) log(x, base) log2 log10
min max pow atan2 mod clamp lerp step smoothstep if(cond, a, b)
pi e tau
```

En los textos:

```
"text": "m vale ${m|2} y su cuadrado ${m^2|1}"
```

El número después de la barra son los decimales; sin barra, formato corto.

## Pasos

### `axes`

```jsonc
{ "kind": "axes", "frame": "g", "grid": true, "numbers": true,
  "xTick": 1, "yTick": 1, "xLabel": "x", "yLabel": "y" }
```

Los ejes se apoyan en el cero si está dentro del rango; si no, en el borde. Sin
`xTick`/`yTick` se calcula una separación redonda automáticamente.

### `plot`

```jsonc
{ "kind": "plot", "frame": "g", "fn": "0.4*x^2 + 1",
  "domain": [0, 6], "samples": 240, "width": 3, "dashed": false,
  "label": "f(x)", "labelAt": 4 }
```

La curva se corta donde la función no es finita o se sale del rango, así una
asíntota no dibuja una vertical falsa. `labelAt` ancla la etiqueta en un `x`
concreto: sirve para separar etiquetas de curvas que terminan juntas.

### `area`

```jsonc
{ "kind": "area", "frame": "g", "fn": "0.4*x^2", "from": 0, "to": "b",
  "opacity": 0.22, "label": "área" }
```

### `riemann`

```jsonc
{ "kind": "riemann", "frame": "g", "fn": "0.4*x^2 + 1",
  "from": 0, "to": 4, "n": "n", "mode": "mid",
  "label": "suma ≈ ${suma|3}" }
```

`mode`: `left` · `right` · `mid`. Dentro de `label` hay dos variables extra:
`suma` (el valor de la suma) y `n` (la cantidad de rectángulos).

### `tangent`

```jsonc
{ "kind": "tangent", "frame": "g", "fn": "0.35*x^3 - 1.5*x",
  "at": "x0", "len": 1.2, "showSlope": true, "triangle": true }
```

La pendiente se calcula por diferencias centradas sobre la propia `fn`: no hay
que escribir la derivada a mano.

### `path`

```jsonc
{ "kind": "path", "points": [[0, 0], [2, "b"], [4, 1]],
  "smooth": true, "closed": false, "width": 3, "dashed": false, "fill": "blue" }
```

`smooth` pasa una spline Catmull-Rom por todos los puntos.

### `arrow`

```jsonc
{ "kind": "arrow", "from": [300, 215], "to": [520, 215],
  "ctrl": [400, 150], "label": "GET /precios", "dashed": true, "both": false }
```

Con `ctrl` es una Bézier cuadrática. La etiqueta se ubica en el punto medio
**por longitud** y se aparta perpendicular al trazo, con chip de fondo.

### `text`

```jsonc
{ "kind": "text", "at": [640, 640], "text": "Línea 1\nLínea 2",
  "size": 24, "align": "center", "mono": false, "weight": 600,
  "maxWidth": 420, "chip": true }
```

`maxWidth` corta en varias líneas. `chip` dibuja un fondo del color del lienzo
detrás del texto: es la herramienta anti-colisión cuando algo tiene que ir sobre
un trazo ya dibujado.

### `dot`

```jsonc
{ "kind": "dot", "frame": "g", "at": [0, "b"], "r": 9,
  "label": "b = ${b|1}", "guides": true }
```

`guides` dibuja punteados hasta los ejes del frame.

### `pulse`

```jsonc
{ "kind": "pulse", "at": [640, 350], "r": 20, "duration": 1.6 }
```

Dos ondas expansivas en bucle mientras dura el paso. Con
`prefers-reduced-motion` se dibuja un anillo fijo.

### `box`

```jsonc
{ "kind": "box", "at": [70, 150], "w": 230, "h": 110,
  "label": "Navegador", "fill": "blue", "radius": 14 }
```

El contorno se traza como un camino que rodea la caja.

### `highlight`

```jsonc
{ "kind": "highlight", "at": [505, 130], "w": 270, "h": 150, "label": "acá" }
```

### `bracket`

```jsonc
{ "kind": "bracket", "from": [0, "b"], "to": [2, "b"],
  "label": "avanzo 2", "offset": 22 }
```

`offset` es el desplazamiento perpendicular en píxeles; negativo cambia de lado.

### `wait`

```jsonc
{ "kind": "wait", "duration": 0.8 }
```

Silencio. Va antes de cada giro narrativo: deja leer lo anterior.

### `clear`

```jsonc
{ "kind": "clear", "tags": ["ronda-1"], "duration": 0.4 }
```

Sin `tags`, limpia todo. Es la única forma de sacar tinta del lienzo.

## Bloques y notas

Un **bloque** es un paso secuencial más todos los `parallel` que se le encadenan.
Los bloques son las diapositivas del modo presentación: `→` reproduce hasta el
final del bloque siguiente y pausa ahí.

Las `note` de los pasos de un bloque se juntan y se muestran solo a quien expone.
