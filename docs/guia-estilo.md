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

Para 2D se añade: `full body, front 3/4 view, plain neutral grey background, single character, game character concept`.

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

## 2D o 3D

Las referencias son ilustración 2D. Hay dos caminos y conviene elegir uno antes de producir en serie:

- **Sprites 2D pintados:** el look más fiel a las capturas y más barato. Las animaciones se hacen por cuadros
  o con rig 2D.
- **3D con shader toon:** se mantiene el visor 3D actual, pero hay que sumar contorno y luz cálida en la escena,
  y el resultado nunca será tan pictórico como la ilustración.
