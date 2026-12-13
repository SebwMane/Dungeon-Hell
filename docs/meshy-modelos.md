# Modelos 3D (Meshy) para Umbral de Piedra

> Antes de generar cualquier modelo, leer [guia-estilo.md](guia-estilo.md): se parte de un concept 2D aprobado y se usa image-to-3D, nunca text-to-3D.

El juego puede dibujar personajes y objetos del lobby con modelos 3D animados. Es opcional:
si un modelo no está en `public/models/manifest.json`, o no carga, se sigue viendo la figura 2D de hoy.
Por eso se pueden ir sumando modelos de a uno.

## Dónde se usan

| Lugar | Qué cambia | Código |
|---|---|---|
| Combate | Héroe, criaturas, jefes y aliados se dibujan en 3D, con animación de quieto, caminar, atacar y recibir golpe. Giran hacia donde se mueven; el héroe gira hacia donde apunta. | `src/ui/combat/three/BattleView3D.ts` |
| Lobby (Gremio) | El cofre, el icono de la Torre y el de la Tienda se dibujan en 3D, girando despacio. | `src/ui/shared/three/PropRenderer.ts`, `GuildScene.ts` |
| Carga | Todos los modelos del manifiesto se cargan al abrir el juego, en segundo plano. | `src/ui/shared/three/ModelLibrary.ts`, `src/main.ts` |

## Formato del manifiesto

```json
{
  "version": 1,
  "characters": {
    "rata": {
      "file": "rata.glb",
      "clips": { "idle": "rata@idle.glb", "walk": "rata@walk.glb", "attack": "rata@attack.glb", "hit": "rata@hit.glb" }
    },
    "hero": {
      "file": "hero.glb",
      "clips": { "idle": "#Idle", "walk": "#Walking", "attack": "#Attack", "hit": "#Hit" },
      "yaw": 0
    }
  },
  "props": {
    "cofre": { "file": "cofre.glb" }
  }
}
```

- `file`: el GLB principal, dentro de `public/models/`.
- `clips`: cada animación puede ser:
  - `"#Nombre"`: una animación con ese nombre dentro del mismo GLB;
  - `"archivo.glb"`: otro GLB con el mismo esqueleto. Se usa su primera animación. Así entrega Meshy cada animación.
- Si falta `idle`, se usa la primera animación del archivo principal. Las que falten se reemplazan por `idle`.
- `yaw`: giro extra en grados si el modelo no mira hacia +Z (Meshy ya mira hacia +Z, así que normalmente no hace falta).
- El tamaño se ajusta solo: el juego escala el modelo a la altura de su figura 2D (`HEIGHTS` en `BattleView3D.ts`) y apoya su base en el suelo. Los objetos del lobby se encuadran solos.

## Reglas para los archivos

- Formato GLB (binario, texturas incluidas).
- Nombres en minúscula, iguales a la clave del juego: `rata.glb`, y `rata@walk.glb` para cada animación.
- Presupuesto para móvil:
  - personajes: hasta unos 8 000 triángulos y una textura de 1024 px;
  - jefes: hasta 15 000 triángulos;
  - objetos del lobby: hasta 5 000 triángulos.
- Estilo: fantasía oscura estilizada, colores saturados y siluetas claras (como las cartas y el Gremio pintado). Sin fondo ni pedestal.
- Personajes en pose T o A, de frente, para que Meshy los pueda riggear.
- Las animaciones de ataque y de golpe deben ser cortas (0,3 a 0,8 s). Se reproducen una vez.

## Lista de modelos

### Personajes (clave → prompt)

| Clave | Alto en juego | Prompt sugerido |
|---|---|---|
| `hero` | 8.5 | Hooded fantasy archer ranger, green cloak, leather armor, quiver of arrows, longbow, stylized dark fantasy game character, T-pose |
| `rata` | 4.6 | Giant mutant sewer rat, hunched, glowing red eyes, mangy brown fur, stylized dark fantasy game creature, quadruped |
| `sabueso` | 5.6 | Skeletal hell hound, lean, ember cracks in its hide, stylized dark fantasy game creature, quadruped |
| `encapuchado` | 6.8 | Hooded cultist with tattered purple robes and a curved dagger, face hidden in shadow, stylized dark fantasy, T-pose |
| `bruto` | 8.5 | Hulking brute with a spiked club, crude iron armor plates, stylized dark fantasy game enemy, T-pose |
| `engendro` | 5 | Small mist spawn blob creature with tendrils and one big eye, stylized dark fantasy |
| `piromante` | 7.4 | Fire mage in red and black robes, flames around the hands, stylized dark fantasy, T-pose |
| `ballestero` | 7.4 | Undead crossbowman in rusty chainmail, stylized dark fantasy, T-pose |
| `morak` | 16 | Morak, giant horned stone guardian demon, cracked basalt skin, glowing purple runes, boss, stylized dark fantasy, T-pose |
| `forjador` | 16 | Giant forge golem boss, molten lava core, iron hammer arm, stylized dark fantasy, T-pose |
| `escudero` | 8.5 | Basalt shield knight, heavy stone armor, tower shield, stylized dark fantasy ally, T-pose |
| `ariete` | 6.5 | Stone battering ram beast, ram horns, armored body, stylized dark fantasy, quadruped |
| `totem` | 4.2 | Carved wooden spirit totem head with glowing violet eyes, stylized dark fantasy |
| `golem_hielo` | 10 | Ice golem made of blue crystal chunks, frosty glow, stylized dark fantasy, T-pose |

Animaciones para cada personaje: `idle`, `walk`, `attack`, `hit`. El `totem` solo necesita `idle`.
Las criaturas de cuatro patas pueden quedar sin rig: en ese caso basta el modelo quieto (el juego lo gira y lo mueve igual).

### Objetos del lobby (clave → imagen 2D que reemplaza → prompt)

| Clave | Reemplaza | Prompt sugerido |
|---|---|---|
| `cofre` | `obj_cofre` (cofre gratis) | Ornate wooden treasure chest with gold trim and glowing blue gems, closed lid, stylized dark fantasy game prop |
| `torre` | `ic_torre` (evento Torre Oscura) | Dark gothic tower with purple glowing windows and spiked roof, small diorama, stylized dark fantasy game icon |
| `tienda` | `nav_tienda` (tienda) | Small merchant stall with striped awning, potions and crates, stylized dark fantasy game prop |

Para sumar otro objeto del lobby, en `GuildScene.ts` se cambia `this.fitImage('<imagen>', x, y, tamaño)`
por `this.props.image('<clave>', '<imagen>', x, y, tamaño)` y se agrega la clave en `props` del manifiesto.

## Cómo agregar un modelo

1. Aprobar primero el concept 2D según [guia-estilo.md](guia-estilo.md). Luego generarlo en Meshy con imagen a 3D (nunca texto a 3D): vista previa, y solo si pasa la revisión, textura, rig y animaciones.
2. Descargar los GLB a `public/models/` con los nombres de arriba.
3. Agregar la entrada en `public/models/manifest.json`.
4. `npm run dev` y revisar el combate o el Gremio. Si algo no carga, la consola muestra
   "Modelo … no disponible; se usa la figura 2D" y el juego sigue con la figura 2D.
5. `npm run build` antes de subir.

## Prueba del sistema

El sistema se probó con dos GLB animados hechos por código (no están en el repositorio):
- en combate, el héroe y las ratas se dibujaron en 3D, girando hacia su objetivo, y el sabueso siguió en 2D;
- en el Gremio, el cofre y la torre se dibujaron en 3D.

## Modelos ya generados (prueba de estilo, diciembre 2026)

| Clave | Archivos | Notas |
|---|---|---|
| `cofre` | `cofre.glb` | 5 000 triángulos. |
| `hero` | `hero.glb` y `hero@idle/walk/attack/hit.glb` | 8 082 triángulos. Animaciones de Meshy: Idle, caminar del rig, Archery Shot (acelerada a 0,9 s) y Hit Reaction (acelerada a 0,6 s). |
| `rata` | `rata.glb` y `rata@idle/walk/attack.glb` | Rata gris de cuatro patas, 7 970 triángulos. Meshy solo trae caminar y correr para cuadrúpedos: `idle` es un vaivén corto hecho con el inicio del caminar, `attack` es la carrera reproducida una vez y no tiene `hit`. |

Costo real en Meshy: 109 créditos (modelos 3 × 30, rigs 2 × 5, animaciones del héroe 3 × 3).

Cómo se preparan los GLB: Meshy entrega cada animación con la malla y texturas de 2K completas (unos 10 MB por archivo).
Antes de subirlos, el archivo principal se deja con texturas WebP de 1024 px y sin animaciones,
y cada archivo `@animación` se deja solo con el esqueleto y la animación (40 a 140 KB). Se hizo con `@gltf-transform`.
Los archivos originales de Meshy quedan en `public/models/meshy_output/`, que no se sube al repositorio.

## Probar en el teléfono como página de Claude

Las páginas de Claude no sirven archivos `.glb`. Para publicar el juego ahí: `npm run build`, borrar `dist/models/meshy_output`
y correr `python3 tools/models_para_artifact.py dist`. Convierte cada GLB en `archivo.glb.json` (el GLB en base64) y
actualiza el manifiesto; `ModelLibrary` carga esos archivos igual que un GLB.
