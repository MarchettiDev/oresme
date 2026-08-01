# Oresme

**Escenas explicativas animadas, definidas como datos.**

[English](README.md) · [Formato de escena](docs/formato-escena.md) · [Reglas de diseño](docs/reglas-de-dise%C3%B1o.md)

Oresme es un motor de render y un estudio visual para construir las
animaciones de pizarra que acompañan una demostración: una función que se
dibuja sola mientras movés su pendiente, una integral que se llena de
rectángulos hasta parecerse al área exacta, un algoritmo que descarta la mitad
del problema en cada ronda.

No se anima a mano. Se describe **qué** ocurre y en **qué orden**; el motor
resuelve el tiempo.

```json
{
  "id": "mi-escena",
  "title": "La recta",
  "w": 1280, "h": 720,
  "params": [{ "name": "m", "label": "pendiente", "min": -3, "max": 3, "value": 1 }],
  "frames": { "g": { "at": [150, 96], "w": 980, "h": 470, "x": [-6, 6], "y": [-6, 6] } },
  "steps": [
    { "kind": "axes", "frame": "g", "grid": true, "numbers": true },
    { "kind": "plot", "frame": "g", "fn": "m*x", "color": "accent", "label": "y = ${m|1}·x" }
  ]
}
```

Eso, con un slider al lado, ya es una clase de pendiente.

## ¿Por qué Oresme?

Nicole Oresme, París, hacia 1350. Para explicar cómo cambia una cantidad con el
tiempo hizo algo que nadie había hecho antes: **la dibujó**. Puso el tiempo en
un eje, la intensidad en el otro, y sombreó la figura que quedaba debajo —su
*latitud de las formas*—. Con ese dibujo demostró el teorema de la velocidad
media: el área bajo la curva era la respuesta.

Inventó el gráfico de función unos trescientos años antes que Descartes, por la
misma razón por la que existe esta herramienta: hay ideas que solo se terminan
de entender cuando se las ve moverse.

---

## ¿Para qué fue creado?

Oresme nació para un uso concreto: acompañar clases y demostraciones de
**análisis matemático** con material que se explica solo, sin depender de una
pizarra ni de animar cuadro por cuadro.

- **Dar una clase o una charla.** Modo presentación a pantalla completa, avance
  por bloques con las flechas del teclado, y notas del expositor que el público
  nunca ve.
- **Razonar en vivo.** Los parámetros de la escena son sliders: mover la
  pendiente, la base de un logaritmo o el número de rectángulos de una suma de
  Riemann cambia la figura al instante, sin volver a exportar nada.
- **Demostrar, no solo ilustrar.** Ejes con coordenadas reales, curvas
  muestreadas, tangentes calculadas por diferencias finitas, área bajo la
  curva: el motor entiende matemática, no solo dibuja líneas.
- **Publicar el resultado.** Cada escena se exporta a video WebM, PNG o SVG
  vectorial, en cualquier relación de aspecto, lista para una diapositiva, un
  paper o un video.

## ¿Cómo empezar?

```bash
pnpm install
pnpm dev
```

Se abre en `http://localhost:5173`. No hay backend, ni cuenta, ni base de
datos: todo corre en el navegador y tus escenas quedan guardadas en
`localStorage`.

```bash
pnpm build      # verifica los tipos y arma el bundle de producción
pnpm test       # 58 pruebas del motor y de la galería incluida
pnpm typecheck  # solo tipos, sin build
```

### El motor, como paquete

El motor se publica aparte del estudio. **Cero dependencias de runtime** y sin
framework: le pasás un `<canvas>` y dibuja.

```bash
pnpm add oresme     # o: npm install oresme
```

```ts
import { renderScene, CanvasSurface, containTransform, buildTimeline } from "oresme";

const escena = {
  id: "seno", title: "Seno", w: 1280, h: 720,
  frames: { g: { at: [140, 120], w: 1000, h: 480, x: [-6.5, 6.5], y: [-2, 2] } },
  steps: [
    { kind: "axes", frame: "g", grid: true, numbers: true },
    { kind: "plot", frame: "g", fn: "sin(x)", color: "accent", label: "sen(x)" },
  ],
};

const ctx = document.querySelector("canvas").getContext("2d");
const tf = containTransform(escena.w, escena.h, ctx.canvas.width, ctx.canvas.height);
const surface = new CanvasSurface(ctx, tf, {
  sans: "Inter, sans-serif",
  mono: "ui-monospace, monospace",
});

renderScene(surface, escena, 2.5);       // dibuja el frame en t = 2.5s
buildTimeline(escena).total;             // duración total, en segundos
```

También se exportan `exportSVG` y `exportPNG` para láminas, `recordWebM` para
video, `auditScene` para la revisión de layout, `encodeScene`/`decodeScene`
para los enlaces compartibles y `validateScene` para chequear JSON que no
controlás.

## La idea de fondo

El motor es una **función pura del tiempo**:

```ts
renderScene(surface, scene, t);   // mismo t → mismo frame, siempre
```

No hay estado escondido entre frames. De esa única decisión de diseño salen
gratis:

- **scrub exacto** — arrastrar la línea de tiempo es evaluar `t`, no rebobinar
  una animación;
- **grabación cuadro a cuadro** — el video se renderiza fuera de pantalla a la
  resolución final, no capturando la pantalla;
- **export vectorial** — el mismo código de dibujo alimenta un `<canvas>` o un
  SVG;
- **pruebas reales** — se puede afirmar cosas sobre un frame concreto sin abrir
  un navegador.

El dibujo pasa por una interfaz mínima, `Surface`, con tres implementaciones:
canvas (previsualización y video), SVG (láminas vectoriales) y una que no
pinta nada sino que **registra geometría** — la base de la revisión de layout.

## Conceptos

**Escena** — un objeto con tamaño, tema, parámetros, sistemas de coordenadas y
una lista de pasos.

**Paso** — una unidad de dibujo con su propia duración. Por defecto se
encadenan uno tras otro; con `"parallel": true`, un paso arranca junto con el
anterior.

**Frame** — un rectángulo del lienzo con su propio sistema de coordenadas
matemático (`x: [-6, 6]`, `y: [-6, 6]`, eje Y hacia arriba, como en cualquier
gráfico de función). Los pasos que declaran `frame` trabajan en unidades del
dominio, no en píxeles.

**Parámetro** — un slider. Su nombre queda disponible como variable en
cualquier expresión de la escena.

**Expresión** — cualquier campo numérico acepta una cadena: `"2*m + 1"`,
`"0.42*x^2"`, `"log(x, b)"`. Las evalúa un parser propio, sin `eval`, con las
funciones matemáticas habituales. En los textos se interpolan con `${expr}` o
`${expr|2}` para fijar la cantidad de decimales.

**`clear`** — el lienzo **acumula**: lo dibujado permanece hasta que algo lo
saca. `clear` es la única forma de retirar tinta, sea todo el lienzo o solo los
pasos de una etiqueta (`tag`).

## Pasos disponibles

| Paso        | Para qué |
|-------------|----------|
| `axes`      | Ejes de un frame, con ticks, números y grilla |
| `plot`      | Curva `y = f(x)` trazada progresivamente |
| `area`      | Área bajo una curva entre dos límites |
| `riemann`   | Rectángulos de Riemann (izquierda, derecha o punto medio) |
| `tangent`   | Recta tangente en un punto, con pendiente y triángulo característico |
| `path`      | Polilínea, opcionalmente suavizada o cerrada |
| `arrow`     | Flecha recta o curva, con etiqueta |
| `text`      | Texto con aparición gradual, salto de línea, ancho máximo y fondo propio |
| `dot`       | Punto que aparece, con etiqueta y guías hacia los ejes |
| `pulse`     | Anillo que late para resaltar algo ya dibujado |
| `box`       | Caja redondeada con etiqueta centrada |
| `highlight` | Rectángulo suave para señalar una zona del lienzo |
| `bracket`   | Llave de medida entre dos puntos |
| `wait`      | Pausa narrativa |
| `clear`     | Desvanece lo dibujado, todo o por etiqueta |

La referencia completa de campos está en
[`docs/formato-escena.md`](docs/formato-escena.md).

## Revisión de layout

Oresme incluye un auditor que mide el dibujo real y avisa cuando dos elementos
se superponen.

No es un detalle menor: en este tipo de gráficos, el error más caro casi nunca
es un bug — es una flecha encima de un texto que en una previsualización chica
pasa inadvertida y en el proyector arruina la lámina. El auditor evalúa el
**final de cada bloque** —donde se acumula todo lo dibujado hasta ese punto— y
compara cajas reales, con las métricas de fuente del navegador, en vez de
confiar en el ojo:

- texto contra texto → error;
- texto sobre un trazo → advertencia, salvo que declare un fondo propio
  (`chip`), pensado justamente para eso;
- cualquier elemento que se salga del lienzo → error.

En la app vive en la pestaña **Revisión**, con un inspector que dibuja las
cajas sobre el lienzo. En el repositorio es una prueba automatizada: **una
escena de la galería con superposiciones no pasa el CI**.

Los criterios de diseño que surgieron de esta disciplina están documentados en
[`docs/reglas-de-diseño.md`](docs/reglas-de-diseño.md).

## Atajos de teclado

| Tecla | Acción |
|-------|--------|
| `Espacio` | Reproducir / pausar |
| `← →` | Mover 0,1 s |
| `Shift + ← →` | Bloque anterior / siguiente |
| `Home` `End` | Ir al principio / al final |
| `R` | Reiniciar |
| `F` | Modo presentación |
| `I` | Inspector de cajas |
| `G` `P` `S` | Grabar video · exportar PNG · exportar SVG |
| `C` | Copiar enlace para compartir |
| `1`–`4` | Relación de aspecto |
| `?` | Ayuda |

En presentación: `→` avanza un bloque, `←` retrocede, `S` muestra u oculta las
notas del expositor, `B` pone la pantalla en negro, `Esc` sale.

## Compartir una escena

El botón **Compartir** comprime la escena y la codifica en el hash de la URL.
El enlace se abre en cualquier navegador con la escena ya cargada: sin
servidor, sin cuenta, sin subir nada. Para escenas más grandes está el export a
`.json`.

## Estructura del repositorio

```
src/
  oresme/            motor: sin dependencias, sin React
    types.ts           formato de escena
    expr.ts            parser de expresiones (tokenizer + Pratt)
    timeline.ts        reparto de los pasos en el tiempo
    renderer.ts         dibujo de cada paso
    surface.ts          canvas · SVG · registro de geometría
    layout.ts           auditoría de colisiones
    export.ts           PNG, SVG y WebM
    share.ts            escena ⇄ URL
  scenes/            galería incluida (matemática, algoritmos, sistemas)
  components/        la aplicación (React)
```

El motor no sabe que existe React: `src/oresme` se puede llevar a cualquier
proyecto que tenga un `<canvas>`.

## Accesibilidad

Toda acción tiene atajo de teclado y la línea de tiempo es un `slider`
navegable con flechas. La interfaz ofrece tema claro y oscuro, y el lienzo
cuenta con cuatro temas —incluido uno de alto contraste—. Con
`prefers-reduced-motion` activo, las animaciones en bucle se desactivan.

## Publicar en GitHub Pages

Hay un workflow listo. Para activarlo: **Settings → Pages → Source: GitHub
Actions**, y luego correr *Publicar en GitHub Pages* desde la pestaña Actions.
El build usa la variable `ORESME_BASE` para que las rutas salgan con el
prefijo `/<repositorio>/`.

## Licencia

MIT — ver [LICENSE](LICENSE).
