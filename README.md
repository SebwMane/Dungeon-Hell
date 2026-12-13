# Dungeon-Hell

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
- Lobby del Gremio (inicio) pintado en capas con las ilustraciones de Gemini: sala de fondo, Elena detrás del mostrador (respira, parpadea y salta al hablar), el arquero en primer plano, fuego de antorchas y polvo animados, e interfaz con el kit pintado (panel de diálogo, pergamino de misión, botones dorado y de piedra, pastillas, rango, engranaje). Toca a Elena o su diálogo para oír consejos. Tarjeta de misión con objetivo y premios (‹ › cambia de misión), Iniciar misión y Preparar mazo, cofre gratis cada 4 horas, Alquimista y Contratos en la ventana del Héroe. Gemas, energía, rango, ofertas y pase son solo visuales. Ajustes (engranaje) tiene un modo calco que muestra la maqueta encima para comparar. La Torre del Caos y la Tienda son solo vista previa.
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

### Balance con simulador (v0.11)

- `tools/simular.ts` juega 200 partidas por nivel, mazo y perfil de jugador (hábil y novato, en `tests/bot.ts`) con la simulación real del juego: `npx vite-node tools/simular.ts 200 resultados.json`.
- Resultados antes y después en `docs/balance/`. Con el mazo inicial, el jugador hábil pasó de ganar 5 % a 66 % del Umbral, y el novato de 0 % a 16 %.
- Corregido: la línea de tiro se calculaba en 9 puntos y un pilar delgado podía dejar una zona trabada para siempre.
- Ajustes: mazo inicial con fuego, más vida y curación del héroe, primeras oleadas espaciadas, jefes con menos vida, avisos más largos y aviso de ráfaga, resistencia de los jefes a lo que no es su debilidad, agua más débil y fuego más fuerte. Elena aconseja el mazo en Preparar incursión.

### Controles y tutorial (v0.10)

- Al arrastrar en el campo aparece un pad que muestra hacia dónde mueves al héroe.
- Al arrastrar una carta: gris y "Suéltala aquí para cancelar" sobre la mano; rojo con el motivo si no se puede lanzar ahí (muy lejos o falta elixir). Una carta elegida con un toque se suelta sola a los 6 segundos.
- Pausa con Continuar, Reiniciar, Al Gremio, sonido y música.
- Tutorial de 3 pasos con Elena en la primera partida del Umbral (`src/ui/combat/Tutorial.ts`); se puede saltar y repetir desde Ajustes.

Las imágenes de `public/assets` son recortes de las maquetas en `mockups/`. Para regenerarlas: `npm run assets` (requiere Python 3 con Pillow). Las figuras sin fondo de la vista 2.5D (`cut_*.png`) salen de `python3 tools/make_cutouts.py mockups public/assets` (requiere `pip install "rembg[cpu]"`). Las capas del Gremio salen de `python3 tools/make_gremio.py mockups public/assets` (requiere numpy, scipy y opencv-python-headless), a partir de `mockups/gen2_*.jpg`.

La vista 2.5D está en `src/ui/combat/three/`: el escenario es 3D con luces y sombras, y los personajes son figuras 2D de pie.

## Pasar a APK (más adelante)

El juego es una web estática (carpeta `dist/` tras `npm run build`), así que se puede empaquetar
como app Android con Capacitor: `npm i @capacitor/core @capacitor/cli @capacitor/android`,
`npx cap init`, `npx cap add android`, `npm run build && npx cap copy`, y compilar en Android Studio.

## Nitidez

El lienzo se dibuja a la densidad real de la pantalla (hasta 2x) con `src/ui/shared/hidpi.ts`;
el diseño sigue en 540 x 960 unidades.
