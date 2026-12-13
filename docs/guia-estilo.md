# Guía de estilo visual de Dungeon Hell

Esta guía fija el look de todos los personajes, criaturas y objetos. Cada asset nuevo, 2D o 3D,
se genera con el prompt base de abajo y se compara con las capturas de referencia antes de aprobarlo.

**Referencias:** la pantalla del Gremio (recepcionista Elena) y el combate "Sala 1 - El Umbral de Piedra".

## Por qué falló la primera tanda de Meshy

1. **Se generó desde texto.** Meshy inventa el estilo cuando solo recibe texto, y tiende al realismo gris.
2. **Los prompts decían "dark fantasy".** Eso empuja a texturas sucias y apagadas. Nuestras referencias son
   fantasía cálida y legible, con brillo morado y dorado, no grimdark.
3. **No había proporciones ni paleta escritas.** Cada modelo salió con su propia escala, color y nivel de detalle.

## Flujo obligatorio (para no malgastar créditos)

1. **Concept 2D primero.** Se genera una imagen del personaje en este estilo, usando las capturas como referencia.
   Vista de cuerpo entero, de frente o 3/4, fondo liso neutro.
2. **Aprobación.** Sebw aprueba o pide cambios sobre la imagen, que es barata.
3. **Hoja de giro (solo si va a 3D).** Del concept aprobado se saca frente, perfil y espalda en pose A o T.
4. **Meshy image-to-3D**, nunca text-to-3D. Primero la vista previa sin textura; textura, rig y animaciones
   solo si la vista previa pasa la revisión.

## Prompt base (copiar al inicio de cada prompt)

```
Stylized fantasy mobile game art, painterly anime-inspired illustration, hand-painted textures,
clean bold dark outlines, chunky readable silhouette, slightly exaggerated proportions,
warm torchlight key light with soft cool rim light, saturated but not neon colors,
gold and bronze accents, subtle purple arcane glow on corrupted elements,
high detail on face and hands, smooth cel-like shading with soft gradients
```

Para el concept 2D se añade: `full body, front 3/4 view, plain neutral grey background, single character, game character concept`. Para el sprite de juego se usa la regla de la sección "Reglas de sprite".

Para la hoja de giro antes de Meshy se añade: `character turnaround sheet, front side and back view, A-pose, plain white background, even lighting, no shadows`.

**Prompt negativo:** `photorealistic, realistic skin pores, grimdark, gore, muddy colors, desaturated, blurry, thin lines, noisy texture, text, watermark, extra limbs`.

## Paleta

| Uso | Colores |
|---|---|
| Piedra y entorno | gris piedra `#5A5F66`, gris azulado `#3E4550`, sombras `#22262D` |
| Luz cálida (antorchas, UI) | naranja fuego `#F2A33A`, dorado `#E8C15A`, bronce `#A86F32` |
| Héroe y aliados | verde capa `#3F7A4A`, verde oscuro `#2C5236`, cuero `#7A4E2D`, acero `#A9B4C0` |
| Corrupción y enemigos | morado `#7B3FC4`, violeta brillo `#B57CFF`, negro morado `#2A1B3D` |
| Magia de hielo y aire | cian `#5FD3E8` |
| Acentos de recompensa | gema `#C657F0`, oro `#F5C542` |

Regla: el héroe y los aliados usan tonos cálidos y verdes; todo lo corrompido lleva morado. La rata y los
monstruos comunes son gris oscuro con tinte morado, cola y orejas rosadas, y ojos brillantes.

## Proporciones

- **Humanoides (héroe, aliados, NPC):** estilizado heroico, unas 5 a 6 cabezas de alto. Cabeza y manos un poco
  grandes, ojos expresivos de corte anime pero no chibi. Ejemplo: Elena y el arquero.
- **Criaturas comunes (rata, sabueso):** cuerpo compacto y redondeado, cabeza grande, patas cortas.
  Se tienen que reconocer a tamaño pequeño en la vista cenital.
- **Jefes (Morak, Forjador):** masivos, hombros anchos, cuernos y grietas brillantes. Unas 2 veces el alto del héroe.
- **Objetos (cofre, tótem):** formas gruesas y redondeadas, bordes metálicos dorados o de hierro, una fuente de brillo.

## Lectura en juego

- La silueta tiene que leerse a 64 px de alto: sin detalles finos sueltos, cada personaje con un color dominante.
- Contorno oscuro marcado alrededor de la figura.
- En 3D: material sin brillo especular fuerte, textura pintada a mano, y shader toon o luz cálida en la escena
  para acercarse a la ilustración.

## Fichas de personaje

### Héroe (`hero`)
Arquero elfo joven, capucha y capa verde, armadura de cuero marrón con hebillas de bronce, carcaj con flechas
de plumas blancas, arco largo con detalles dorados y un leve brillo cian. Cara amable y decidida, orejas
puntiagudas, pelo castaño. Botas y brazales de cuero.

### Rata (`rata`)
Rata gigante de alcantarilla, cuatro patas, encorvada y regordeta. Pelaje gris oscuro con tinte morado, cola,
orejas y patas rosadas, ojos rojos o morados brillantes, dientes grandes. Pose agresiva pero un poco cómica.
Sin gore.

## Checklist de aprobación

- [ ] Se parece a las capturas de referencia puestas al lado.
- [ ] Usa la paleta y el contorno oscuro.
- [ ] Silueta clara a tamaño pequeño.
- [ ] Proporciones de su categoría.
- [ ] Solo entonces se pasa a Meshy, y solo a vista previa.

## 2D o 3D: decisión

Las referencias son ilustración 2D (Gremio, Sala 1, Sala 5 Abismo de Lava, Sala 8 Forja Maldita).
**Dirección elegida: personajes en sprites 2D pintados.** El escenario puede seguir dibujándose con la vista 3D
actual (`BattleView3D`) o con fondos pintados; los personajes se dibujan como sprites planos encima, siempre
mirando a cámara. Así se conserva la cámara, la colisión y el código de combate, y se gana el look de las capturas.

### Reglas de sprite

- **Ángulo fijo:** vista cenital 3/4 (cámara a unos 45 grados), la misma de las capturas de combate. Todos los
  personajes se generan con ese ángulo, nunca de frente plano.
- **Escala fija:** héroe = 1 unidad. Rata 0,55; encapuchado 0,8; bruto 1,1; jefes 2. Se dibujan sobre un lienzo
  cuadrado de 512 px con los pies en el mismo punto (centro, a 85 % de la altura).
- **Fondo transparente** y sombra de contacto aparte (la pone el juego), para que sirva en cualquier sala.
- **Direcciones:** 5 (abajo, abajo-lado, lado, arriba-lado, arriba); las otras 3 se sacan espejando.
- **Animaciones mínimas:** quieto (4 cuadros), caminar (6), atacar (4 a 6), golpe (2), muerte (4).
- Añadir al prompt: `top-down 3/4 isometric view from above, game sprite, transparent background, consistent scale`.

### Cómo animar sin que cada cuadro cambie de diseño

Generar cuadro por cuadro con IA rompe la consistencia (cambia la cara, el arco, los colores). Por eso:

1. **Personajes principales (héroe, aliados, jefes): sprite por piezas.** Se pinta el personaje en capas
   (cabeza, torso, capa, brazos, piernas, arma) y se anima con huesos 2D en el juego o con Spine/DragonBones.
   Es lo que usan la mayoría de juegos móviles con este look.
2. **Criaturas comunes (ratas, sabuesos):** pocas animaciones y cortas; se puede usar la IA para los cuadros
   clave partiendo siempre del sprite aprobado como referencia, y retocar a mano.

### Progresión por nivel

El sprite por piezas permite que el héroe cambie al subir de nivel sin redibujarlo entero:

| Rango | Aspecto del héroe |
|---|---|
| 1 (novato) | cuero gastado, capucha simple, arco de madera |
| 2 | refuerzos de bronce, capa con borde bordado, arco con puntas de metal |
| 3 | hombreras de acero con runas cian, capa larga, arco con detalles dorados |
| 4 (legendario) | armadura con filigrana dorada, capa con brillo, arco que emite luz |

Cada rango cambia 2 o 3 piezas (torso, capa, arco) y deja la cara y la silueta, así el jugador reconoce siempre
a su héroe. Los enemigos de élite usan el mismo sprite con otra paleta y un aura (morada en piedra, naranja en lava).

### Biomas por piso

Cada tramo de la torre tiene su set de losetas, su paleta de luz y sus enemigos:

| Bioma | Ejemplo | Paleta | Elementos del set |
|---|---|---|---|
| Umbral de Piedra | Sala 1 | gris azulado, antorchas cálidas | losas, muros bajos, escombros, rejas |
| Abismo de Lava | Sala 5 | gris oscuro y naranja | grietas con lava, pinchos, rejillas |
| Forja Maldita | Sala 8 | negro, naranja y hierro | pasarelas de rejilla, yunques, calderos, grúas |
| (siguientes) | | | a definir con la misma regla |

Las losetas son piezas sueltas (suelo, borde, muro, esquina, decoración) del mismo ángulo cenital, para armar
salas nuevas sin generar una imagen por sala.
