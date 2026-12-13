# Modelos de unidades

Cada personaje se carga desde esta carpeta por su id. Si no hay prefab, el juego usa una figura de prueba.

| id | Unidad |
| --- | --- |
| heroe | Héroe (arquero) |
| rata, encapuchado, bruto, ballestero | Criaturas de bruma |
| sabueso, engendro, piromante | Criaturas de fuego |
| morak, forjador | Jefes |
| escudero, ariete, totem, muro, golem, trampa | Unidades de las cartas |

Para agregar un modelo:

1. Importa el FBX (con rig) en `Assets/DungeonHell/Models/<id>/`. En la pestaña Rig elige Humanoid.
2. Arrastra el modelo a la escena, ajusta la escala para que un humanoide mida unos 1,6 m y que mire hacia +Z.
3. Si tiene animaciones, ponle un Animator Controller con un parámetro float `Speed` (Idle/Walk)
   y triggers `Attack`, `Hit` y `Die`. Todos son opcionales.
4. Arrástralo a esta carpeta como prefab con el nombre exacto del id, por ejemplo `heroe.prefab`.
