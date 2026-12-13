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
- Lobby del Gremio (inicio) en 3D con Three.js: sala de piedra con tablón de misiones, estandarte, antorchas y mostrador; Elena y la arquera modeladas en 3D estilo cómic. Toca a Elena para oír consejos. Elena con diálogo según tu progreso, tarjeta de misión con objetivo y premios (‹ › cambia de misión), botones Iniciar misión y Preparar mazo, cofre gratis cada 4 horas, Alquimista, Contratos y barra Mazo / Héroe / Gremio / Torre / Tienda. La Torre del Caos y la Tienda son solo vista previa.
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

Las imágenes de `public/assets` son recortes de las maquetas en `mockups/`. Para regenerarlas: `npm run assets` (requiere Python 3 con Pillow). Las figuras sin fondo de la vista 2.5D (`cut_*.png`) salen de `python3 tools/make_cutouts.py mockups public/assets` (requiere `pip install "rembg[cpu]"`).

La vista 2.5D está en `src/ui/combat/three/`: el escenario es 3D con luces y sombras, y los personajes son figuras 2D de pie.

## Pasar a APK (más adelante)

El juego es una web estática (carpeta `dist/` tras `npm run build`), así que se puede empaquetar
como app Android con Capacitor: `npm i @capacitor/core @capacitor/cli @capacitor/android`,
`npx cap init`, `npx cap add android`, `npm run build && npx cap copy`, y compilar en Android Studio.

## Nitidez

El lienzo se dibuja a la densidad real de la pantalla (hasta 2x) con `src/ui/shared/hidpi.ts`;
el diseño sigue en 540 x 960 unidades.
