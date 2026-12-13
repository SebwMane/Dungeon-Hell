# Dungeon Hell para Android (Unity)

Versión nativa del juego para generar un APK de Android. Reemplaza al juego web (Phaser + Three.js, en la raíz del repo), que queda como referencia de reglas y balance.

Estado: **hito 1 y parte del hito 2**. Las reglas del combate están portadas a C# con los mismos números; el combate se juega en un pasillo 3D con figuras de prueba mientras llegan los modelos de Meshy.

## Abrir y compilar

1. Instala [Unity Hub](https://unity.com/download) y, desde Hub, **Unity 6.3 LTS** con el módulo **Android Build Support** (incluye OpenJDK y Android SDK & NDK Tools).
2. En Unity Hub: **Add > Add project from disk** y elige la carpeta `unity/DungeonHell`.
3. Al abrir, espera a que importe. Luego en el menú: **Dungeon Hell > Configurar proyecto**. Deja listos URP, Android, la orientación vertical, la entrada táctil y la escena `Main`. Si Unity pide reiniciar por la entrada, acepta y vuelve a correr el menú.
4. Prueba con **Play**. En la pestaña Game elige una resolución vertical (por ejemplo 1080x1920).
5. **Dungeon Hell > Compilar APK** deja el archivo en `unity/DungeonHell/Builds/DungeonHell.apk`.
6. Instálalo copiándolo al celular, o conecta el celular por USB (depuración USB activada) y usa **File > Build And Run**.

Si algo falla, copia el primer error rojo de la consola de Unity.

## Controles

- Toca y arrastra en el pasillo: el héroe camina hacia tu dedo. Al soltar se detiene y dispara solo; mientras más rato quieto, más rápido.
- Arrastra una carta al pasillo para jugarla, o tócala y luego toca el destino. Soltarla sobre la mano la cancela.
- En el editor: WASD o flechas para mover, 1 a 4 para elegir carta, Esc para pausa.

## Estructura

```
DungeonHell/Assets/DungeonHell/
├── Scripts/
│   ├── Sim/      C# puro, sin Unity (ensamblado DungeonHell.Sim)
│   │   ├── Core/        eventos, paso fijo, matemática
│   │   ├── Data/        cartas, enemigos, jefes, salas, Torre, elementos (balance aquí)
│   │   ├── Simulation/  World, héroe, proyectiles, elixir y mazo, aliados, terreno, oleadas y jefes
│   │   └── Meta/        perfil, recompensas, mejoras, cofre, contratos
│   ├── Game/     Unity (ensamblado DungeonHell.Game)
│   │   ├── App/         arranque, guardado en JSON y navegación
│   │   ├── View/        cámara, pasillo 3D, figuras de unidades
│   │   └── UI/          Gremio provisional, HUD de combate, cartas
│   └── Editor/   menú Dungeon Hell (configurar y compilar)
└── Resources/Units/     prefabs de personajes por id (ver LEEME.md)
```

Coordenadas: la simulación usa las mismas del juego web (pasillo x 40 a 500, y 0 = salida). En Unity, 1 unidad = 100 del juego y el héroe avanza hacia +Z (`View/Coords.cs`).

## Modelos 3D

Cada personaje se busca como `Resources/Units/<id>.prefab` (por ejemplo `heroe`, `rata`, `morak`). Si no existe, se dibuja una figura de prueba con base del color de su elemento. Detalles en `Assets/DungeonHell/Resources/Units/LEEME.md`.

El héroe ya está en `Assets/DungeonHell/Models/heroe/` (Meshy, 12 mil triángulos y arco en la mano izquierda, con idle, caminar, correr, disparar y golpe). El menú **Dungeon Hell > Preparar modelos 3D** lo convierte en prefab. Para traer más modelos de Meshy, primero aligéralos con `tools/blender/meshy_a_unity.py`.

## Probar la simulación sin Unity

`tools/SimCheck` compila la carpeta `Sim/` con .NET 8 y hace jugar a un bot simple en cada nivel:

```
cd unity/tools/SimCheck
dotnet run
```

El bot solo sirve para comprobar que todo corre de punta a punta (gana la Sala 1 con algunas semillas); no apunta las cartas ni rodea muros, así que no mide la dificultad real.

## Pendiente

- Hito 2: probar en celular y ajustar cámara, tamaño de las cartas y sensación del toque.
- Hito 3: Torre con su propia pantalla, recompensas detalladas, mejoras y bendiciones en el Gremio.
- Hito 4: Gremio pintado con Elena, misiones y preparar mazo con el kit de UI.
- Hito 5: modelos de Meshy con animaciones, materiales toon con contorno, efectos y sonido.
- Hito 6: rendimiento, icono, firma y AAB para Google Play.
