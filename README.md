# Dungeon-Hell

> **Nueva versión para Android en Unity:** está en [`unity/`](unity/README.md). Este juego web queda como referencia de reglas y balance.

## Umbral de Piedra (demo)

Demo jugable del juego vertical de carriles y empuje. Menús y HUD en Phaser 3, niveles 2.5D en Three.js, todo en TypeScript (Vite). La batalla necesita WebGL.

Versión 0.3: niveles recorribles (Sala 1 El Umbral de Piedra y Sala 2 El Abismo de Lava), zonas con portones, trampas del terreno, elementos (Agua > Fuego > Bruma > Piedra > Agua), 12 cartas y pantalla para elegir nivel y mazo.

## Cómo correrlo en tu PC

Necesitas Node.js 18 o más nuevo.

```
npm install
npm run dev
```

Abre la dirección que muestra la consola (normalmente http://localhost:5173). Con `--host` ya activado, también puedes abrirla desde tu celular si está en la misma red wifi (usa la dirección "Network").

Para generar la versión final: `npm run build` (queda en `dist/`).

## Controles

- Arrastra en el pasillo para mover al héroe. Al soltar, se detiene y dispara solo; mientras más rato quieto, más rápido dispara.
- Arrastra una carta al pasillo para jugarla, o tócala y luego toca el destino.
- En PC: WASD o flechas para mover, 1 a 4 para elegir carta, Esc para pausa.

## Qué hay

- Sala 1 "El Umbral de Piedra" y Sala 2 "El Abismo de Lava": cada una con 3 zonas que se cierran con un portón hasta vencer sus oleadas, y un jefe al final (Morak y el Forjador Infernal).
- Lava, rejillas incandescentes y pinchos cíclicos. Las criaturas de fuego cruzan la lava; las demás arden si las empujas ahí.
- Elementos: cada carta y criatura tiene uno; el que vence hace x2 y el vencido x0,5. En la lava las cartas de fuego cuestan 1 menos.
- Carril izquierdo de tiro limpio (las flechas rebotan una vez) y carril derecho con pinchos cíclicos y pilares que tapan el tiro.
- Muro central por tramos: los huecos permiten cambiar de carril y empujar enemigos de un lado a otro. Empujar a un enemigo contra un muro le hace daño de impacto.
- Mazo de 5 cartas con elixir (máximo 10): Escudero de Basalto, Ariete Errante, Ráfaga Repulsora, Empellón Lateral y Tótem Imán de Bruma.
- Mejora "Flechas perforantes" al cerrar la oleada 2.
- Lobby del Gremio (inicio) pintado en capas con las ilustraciones de Gemini: sala de fondo, Elena detrás del mostrador (respira, parpadea y salta al hablar), el arquero en primer plano, fuego de antorchas y polvo animados, e interfaz con el kit pintado (panel de diálogo, pergamino de misión, botones dorado y de piedra, pastillas, rango, engranaje). Toca a Elena o su diálogo para oír consejos. Tarjeta de misión con objetivo y premios (‹ › cambia de misión), Iniciar misión y Preparar mazo, cofre gratis cada 4 horas, Alquimista y Contratos en la ventana del Héroe. Gemas, energía, rango, ofertas y pase son solo visuales. Ajustes (engranaje) tiene un modo calco que muestra la maqueta encima para comparar. La Tienda es solo vista previa.
- Pantalla de victoria con recompensas y mejora de cartas.
- El progreso se guarda en el navegador (localStorage).

## Estructura

```
src/
├── core/        bus de eventos, paso fijo, utilidades
├── data/        cartas, enemigos, salas y oleadas, recompensas, gremio (balance aquí)
├── simulation/  combate sin dependencia de Phaser
│   ├── hero/    HeroController y proyectiles
│   ├── cards/   ElixirAndDeckSystem y esbirros
│   ├── lanes/   KnockbackAndLaneSystem (muros, pinchos, empuje)
│   └── enemies/ WaveAndBossAI
├── meta/        progresión, guardado y LobbyAndModeRouter
└── ui/          escenas de Phaser (gremio, preparar incursión, combate, victoria) y componentes
```

### Medición y sensación de combate (v0.9)

- Ajustes (engranaje del Gremio): sonido, música, vibración (solo Android), medidor de FPS, registro de partidas con resumen y botón para exportarlo, y modo calco.
- El registro guarda las últimas 100 partidas en el navegador: nivel, resultado, duración, mazo, cartas jugadas, daño recibido, zona alcanzada y FPS promedio.
- Combate: pausa breve al impactar, sacudida al recibir daño, números de daño con el color del elemento (x2 grande, x½ gris), anillo, polvo y estela al chocar contra muros.
- Sonido hecho por código con Web Audio (`src/ui/shared/Sound.ts`): efectos y dos músicas, sin archivos ni licencias.
- Pruebas de la simulación con Vitest: `npm test` (también corren en `npm run build`). `tests/bot.ts` es un jugador automático simple para pruebas y, más adelante, para el simulador de balance.

### Controles y tutorial (v0.10)

- Al arrastrar en el campo aparece un pad que muestra hacia dónde mueves al héroe.
- Al arrastrar una carta: gris y "Suéltala aquí para cancelar" sobre la mano; rojo con el motivo si no se puede lanzar ahí (muy lejos o falta elixir). Una carta elegida con un toque se suelta sola a los 6 segundos.
- Pausa con Continuar, Reiniciar, Al Gremio, sonido y música.
- Tutorial de 3 pasos con Elena en la primera partida del Umbral (`src/ui/combat/Tutorial.ts`); se puede saltar y repetir desde Ajustes.

### Torre Oscura, botín al perder y balance (v0.11)

- Torre Oscura jugable (medallón EVENTO o botón TORRE): 4 pisos con criaturas de bruma y fuego mezcladas, 3 oleadas y un guardián por piso. Cada piso sube la vida y el daño de los enemigos, se abre al superar el anterior y da su propio premio. Se define en `src/data/tower.ts` y usa el mismo motor que las salas.
- Al perder recibes oro y experiencia según los enemigos que derrotaste (con tope).
- Phaser y Three van en archivos aparte para que el navegador los guarde entre versiones.
- Tests de niveles (`tests/niveles.test.ts`): datos válidos, reglas de la Torre y un bot más hábil que comprueba que cada sala se puede ganar.
- `npm run balance`: porcentaje de partidas que gana el bot en cada nivel con el mazo inicial. Referencia actual:

| Nivel | Gana el bot |
|---|---|
| Sala 1 · El Umbral de Piedra | ~80 % |
| Sala 2 · El Abismo de Lava | ~95 % |
| Torre, piso 1 | ~100 % |
| Torre, piso 2 | ~70 % |
| Torre, piso 3 | ~15 % |
| Torre, piso 4 | ~5–25 % |

El bot es una guía para comparar cambios, no la dificultad real: no apunta las cartas con intención.

Las imágenes de `public/assets` son recortes de las maquetas en `mockups/`. Para regenerarlas: `npm run assets` (requiere Python 3 con Pillow). Las figuras sin fondo de la vista 2.5D (`cut_*.png`) salen de `python3 tools/make_cutouts.py mockups public/assets` (requiere `pip install "rembg[cpu]"`). Las capas del Gremio salen de `python3 tools/make_gremio.py mockups public/assets` (requiere numpy, scipy y opencv-python-headless), a partir de `mockups/gen2_*.jpg`.

La vista 2.5D está en `src/ui/combat/three/`: el escenario es 3D con luces y sombras, y los personajes son figuras 2D de pie.

## Pasar a APK (más adelante)

El juego es una web estática (carpeta `dist/` tras `npm run build`), así que se puede empaquetar
como app Android con Capacitor: `npm i @capacitor/core @capacitor/cli @capacitor/android`,
`npx cap init`, `npx cap add android`, `npm run build && npx cap copy`, y compilar en Android Studio.

## Nitidez

El lienzo se dibuja a la densidad real de la pantalla (hasta 2x) con `src/ui/shared/hidpi.ts`;
el diseño sigue en 540 x 960 unidades.

### Modelos 3D opcionales (Meshy)

Personajes de combate y objetos del lobby pueden usar modelos 3D animados (GLB) listados en `public/models/manifest.json`; sin modelo se usa la figura 2D. Guía, formato y lista de prompts en [`docs/meshy-modelos.md`](docs/meshy-modelos.md).

## Pendiente

- Tienda: sigue siendo solo vista previa.
- Más salas: en `mockups/` hay arte de la sala inundada, la cripta, la forja y la de hielo; faltan sus datos, sus criaturas y el tema visual en la vista 3D (hoy solo existen piedra y lava).
- Dificultad: los pisos 3 y 4 de la Torre son mucho más duros que el 2. En la Sala 2, la mayoría de las derrotas son en la primera zona (sabuesos rápidos). Conviene probarlo con personas antes de mover números.
- Las ventanas del Gremio (Torre, Ajustes, Alquimista, Contratos, Héroe) todavía usan el estilo genérico, no el kit pintado.
- Personajes: siguen siendo figuras 2D de pie, sin animación de pasos ni de ataque.

