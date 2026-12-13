# Modelos de unidades

Cada personaje se carga desde esta carpeta por su id. Si no hay prefab, el juego usa una figura de prueba.

| id | Unidad |
| --- | --- |
| heroe | Héroe (arquero) |
| rata, encapuchado, bruto, ballestero | Criaturas de bruma |
| sabueso, engendro, piromante | Criaturas de fuego |
| morak, forjador | Jefes |
| escudero, ariete, totem, muro, golem, trampa | Unidades de las cartas |

Para agregar un modelo de Meshy:

1. Aligera los FBX con `unity/tools/blender/meshy_a_unity.py` (instrucciones dentro del script).
2. Copia el resultado a `Assets/DungeonHell/Models/<id>/`: `<id>.fbx`, `<id>@idle.fbx`, `@walk`, `@run`,
   `@shoot`, `@attack`, `@hit`, `@die` (las animaciones son opcionales) y las texturas `<id>_color.png`,
   `<id>_normal.png`, `<id>_mask.png`.
3. En Unity corre **Dungeon Hell > Preparar modelos 3D** (también corre dentro de "Configurar proyecto").
   Pone el rig Humanoid, recorta las texturas a 1024, arma el material, el Animator
   (`Speed`, `Shooting`, `Attack`, `Hit`, `Die`) y guarda `heroe.prefab` aquí, escalado a su altura.

La altura de cada id está en `Scripts/Editor/ModelSetup.cs` (`Heights`).
