# Dungeon-Hell

## Umbral de Piedra (demo)

Demo jugable del juego vertical de carriles y empuje. Menús y HUD en Phaser 3, niveles 2.5D en Three.js, todo en TypeScript (Vite). La batalla necesita WebGL.

Versión 0.4: la Torre del Caos ya se juega (4 pisos), el juego tiene sonido, perder deja botín, y la simulación tiene tests automáticos y un informe de balance.

Versión 0.3: niveles recorribles (Sala 1 El Umbral de Piedra y Sala 2 El Abismo de Lava), zonas con portones, trampas del terreno, elementos (Agua > Fuego > Bruma > Piedra > Agua), 12 cartas y pantalla para elegir nivel y mazo.

## Cómo correrlo en tu PC

Necesitas Node.js 18 o más nuevo.

```
npm install
npm run dev
```

Abre la dirección que muestra la consola (normalmente http://localhost:5173). Con `--host` ya activado, también puedes abrirla desde tu celular si está en la misma red wifi (usa la dirección "Network").

Para generar la versión final: `npm run build` (queda en `dist/`).

## Tests y balance

```
npm test          # tests de la simulación y la progresión (sin navegador)
npm run balance   # informe: % de partidas que gana un bot en cada nivel
```

La simulación no depende de Phaser ni de Three, así que se prueba en Node. `tests/bot.ts` es un jugador
automático sencillo (avanza, se detiene a disparar, rodea obstáculos, juega cartas sobre el enemigo más
cercano). Sirve para comprobar que cada nivel se puede ganar y para medir la dificultad después de tocar
números en `src/data/`. Con el mazo inicial y cartas nivel 1, la referencia actual es:

| Nivel | Gana el bot |
|---|---|
| Sala 1 · El Umbral de Piedra | ~75 % |
| Sala 2 · El Abismo de Lava | ~95 % |
| Torre, piso 1 | ~95 % |
| Torre, piso 2 | ~65 % |
| Torre, piso 3 | ~15–30 % |
| Torre, piso 4 | ~25 % |

El bot juega peor que una persona en algunas cosas (no apunta las cartas con intención) y mejor en otras
(no se distrae), así que es una guía para comparar cambios, no la dificultad real.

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
- Lobby del Gremio (inicio) en 3D con Three.js: sala de piedra con tablón de misiones, estandarte, antorchas y mostrador; Elena y la arquera modeladas en 3D estilo cómic. Toca a Elena para oír consejos. Elena con diálogo según tu progreso, tarjeta de misión con objetivo y premios (‹ › cambia de misión), botones Iniciar misión y Preparar mazo, cofre gratis cada 4 horas, Alquimista, Contratos y barra Mazo / Héroe / Gremio / Torre / Tienda. La Torre del Caos y la Tienda son solo vista previa.
- Torre del Caos (botón TORRE o el ícono EVENTO del Gremio): 4 pisos con criaturas de bruma y fuego mezcladas, 3 oleadas y un guardián por piso. Cada piso sube la vida y el daño de los enemigos, se abre al superar el anterior y da su propio premio. Los pisos se definen en `src/data/tower.ts`.
- Sonido sintetizado con WebAudio (no usa archivos): flechas, golpes, golpes x2, muertes, cartas, impactos contra muros, portones, jefes, victoria y derrota, más un fondo grave en batalla. Botón ♪ en la batalla para silenciar (se recuerda).
- Al perder recibes oro y experiencia según los enemigos que derrotaste.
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
    └── shared/audio.ts   efectos de sonido sintetizados
tests/           tests de Vitest y el bot que juega partidas
```

Las imágenes de `public/assets` son recortes de las maquetas en `mockups/`. Para regenerarlas: `npm run assets` (requiere Python 3 con Pillow). Las figuras sin fondo de la vista 2.5D (`cut_*.png`) salen de `python3 tools/make_cutouts.py mockups public/assets` (requiere `pip install "rembg[cpu]"`).

La vista 2.5D está en `src/ui/combat/three/`: el escenario es 3D con luces y sombras, y los personajes son figuras 2D de pie.

## Pasar a APK (más adelante)

El juego es una web estática (carpeta `dist/` tras `npm run build`), así que se puede empaquetar
como app Android con Capacitor: `npm i @capacitor/core @capacitor/cli @capacitor/android`,
`npx cap init`, `npx cap add android`, `npm run build && npx cap copy`, y compilar en Android Studio.

## Nitidez

El lienzo se dibuja a la densidad real de la pantalla (hasta 2x) con `src/ui/shared/hidpi.ts`;
el diseño sigue en 540 x 960 unidades.

## Pendiente (siguientes pasos)

- Tienda: sigue siendo solo un aviso.
- Más salas: en `mockups/` hay arte de conceptos para la sala inundada, la cripta, la forja y la de hielo; faltan sus datos, sus criaturas y el tema visual en la vista 3D (hoy solo existen los temas piedra y lava).
- Dificultad: el piso 3 de la Torre es el más difícil de los cuatro (Morak en terreno de lava, sin rebote de flechas). En la Sala 2, la mayoría de las derrotas son en la primera zona (sabuesos rápidos). Conviene probarlo con personas antes de mover números.
- Personajes: siguen siendo figuras 2D de pie, sin animación de pasos ni de ataque.

