# Dungeon Hell: rediseño con frente de avance, invocadores y etapas

Este documento tiene tres partes:

1. **Prompt maestro** para generar imágenes de concepto del juego desde cero.
2. **Instrucciones de reconstrucción** sobre el proyecto Unity actual (`unity/DungeonHell`), con las reglas nuevas.
3. **Lluvia de ideas priorizada** para dar más dopamina, mecánicas y misiones.

La inspiración es el ritmo de un juego móvil de cartas y elixir en tiempo real, pero todo lo de aquí es propio de Dungeon Hell: no se usan nombres, unidades, arte, arenas ni torres de ningún otro juego.

---

## 0. La idea en una frase

Un arquero avanza por un pasillo vertical de mazmorra, etapa por etapa. **No puede pasar a ningún enemigo vivo**: el frente de avance es una línea de runas que solo retrocede cuando limpias lo que hay delante. Los enemigos invocan crías (ratas, escarabajos) y los élites tienen una habilidad única cada uno. Con cartas pagadas con elixir pones esbirros, muros, trampas y hechizos para abrir paso, alcanzar a los invocadores escondidos detrás de su horda y llegar a salas de cofre, santuarios de bonificación y al jefe.

---

## 1. Prompt maestro para imágenes de concepto

Cómo usarlo: copia el bloque entero. Cambia solo la última sección, **"IMAGEN A GENERAR"**, con una de las variantes de abajo. Si la herramienta acepta imagen de referencia, pasa también `heroe-v2-aprobado.png` y `rata-b-aprobada.png` (están en `concepts-estilo/` de los archivos del proyecto) y añade: *"Respeta el diseño de personaje y el estilo de la referencia"*.

```
JUEGO: "Dungeon Hell", juego móvil vertical (retrato 9:16) de mazmorra, acción en tiempo real con cartas y elixir. Original: no imites el arte, los personajes, la interfaz ni las arenas de otros juegos de cartas.

ESTILO VISUAL
- Dark fantasy con matices de anime/fantasía pintada. Adulto y sombrío, NUNCA chibi, nunca cabezón ni infantil, nada "cute".
- Ilustración pintada a mano, aspecto de render 3D estilizado de juego móvil de gama alta: volúmenes claros, siluetas gruesas y legibles desde lejos, contorno oscuro suave.
- Iluminación: antorchas cálidas (naranja/ámbar) contra sombras frías (azul pizarra, violeta). Brillo morado en todo lo corrompido por la Bruma. Brillo naranja-magma en lo de Fuego. Acentos dorados en lo valioso (cofres, botín, interfaz).
- Paleta base: piedra gris azulada, madera oscura, hierro viejo, telas verde musgo y cuero marrón; acentos violeta #8a4fff, ámbar #ffb347, oro #e8c15a.
- Materiales con textura: piedra agrietada, musgo, cadenas, velas derretidas, huesos, runas talladas.

CÁMARA Y ESCENARIO DE COMBATE
- Vista cenital inclinada 3/4 (unos 55–60° desde arriba), como un tablero que se ve desde arriba y un poco desde atrás del héroe.
- El nivel es un pasillo vertical largo de mazmorra; el héroe entra por abajo y avanza hacia arriba.
- Dos carriles separados por un muro bajo central con huecos por tramos. A los lados, muros altos de piedra con antorchas, nichos y estandartes rasgados.
- EL FRENTE DE AVANCE: una línea horizontal brillante de runas violetas en el suelo, justo detrás del enemigo vivo más cercano. Por delante de la línea, una bruma morada tenue. El héroe nunca está por delante de esa línea.
- Elementos de terreno: rejillas de pinchos que suben y bajan, grietas de lava, charcos, barriles explosivos, palancas, braseros, nichos laterales con santuarios brillantes y cofres pequeños.

PERSONAJE PRINCIPAL
- El Arquero: humano adulto, delgado y curtido, capucha y capa verde musgo raídas, armadura de cuero oscuro con correas, arco largo de madera negra con runas tenues, carcaj a la espalda. Mirada seria, rostro anguloso de rasgos anime sobrios. Pose de tirador, no de mascota.

ENEMIGOS DE LA BRUMA (violeta, piedra, hueso)
- Rata de cripta: rata grande y escuálida, pelaje gris sucio, ojos violetas brillantes, cola pelada. Viene en enjambre.
- Acólito de bruma: figura encapuchada de túnica gris violeta, rostro oculto en sombra con dos ojos brillantes, lanza orbes de bruma.
- Bruto sombrío: demonio corpulento de piel gris pizarra, cuernos rotos, cadenas en los brazos, escudo de losa de piedra.
- Ballestero corrupto: soldado con armadura oxidada, casco cerrado, ballesta pesada con virotes violetas.
- Pastor de ratas (invocador): anciano encorvado con capa de harapos, flauta de hueso, jaula colgante a la espalda de la que salen ratas.
- Escarabajera (invocadora): sacerdotisa con caparazón de escarabajo como armadura, bastón con un nido; de él salen escarabajos negros con brillo violeta.
- Morak, Guardián del Umbral (jefe): demonio enorme de piedra y bruma, cuernos de carnero, grieta violeta en el pecho, embiste y lanza ráfagas.

ENEMIGOS DEL FUEGO (magma, ceniza, hierro al rojo)
- Sabueso de magma: perro demoníaco delgado, grietas de lava en la piel, humo en el hocico.
- Engendro de lava: masa elemental de roca y magma con brazos gruesos; al morir se divide en dos pequeños.
- Piromante caótico: hechicero con túnica chamuscada y máscara de hierro, manos en llamas, deja charcos de fuego.
- Forjador Infernal (jefe): herrero demoníaco gigante con delantal de cuero, martillo-yunque, fragua en el pecho, forja armadura para sus aliados.

INTERFAZ (si la imagen muestra pantalla de juego)
- Abajo: mano de 4 cartas con marco de piedra y oro, gema de coste a la izquierda de cada carta, la carta siguiente más pequeña, barra de elixir violeta en 10 segmentos.
- Arriba: barra de etapa (íconos: combate, trampa, santuario, cofre, élite, jefe) con la etapa actual resaltada, vida del héroe, contador de enemigos restantes de la etapa.
- Zona de despliegue de cartas: área iluminada suave por detrás del frente de avance.
- Texto mínimo; si hay texto, en español y corto. Sin logotipos de otras marcas.

CALIDAD
- Alta definición, composición limpia y legible en un celular, sin marcas de agua, sin texto aleatorio, sin manos deformes, sin personajes duplicados, sin arcos dobles.

IMAGEN A GENERAR
<pega aquí una de las variantes>
```

### Variantes para "IMAGEN A GENERAR"

1. **Captura de combate (la principal):** "Captura vertical 9:16 de una partida en plena acción. El arquero abajo-centro disparando hacia arriba. Delante, la línea de runas del frente de avance. Más allá, un Pastor de ratas al fondo del carril izquierdo soltando ratas, un Bruto con escudo en el carril derecho y dos acólitos. Un muro de escarcha invocado por carta bloquea el carril derecho. Rejilla de pinchos a medio subir. Interfaz completa abajo y arriba."
2. **Sala de cofre:** "Sala circular al final de una etapa: un cofre grande de hierro y oro con cerradura de runas, que se abre lanzando luz dorada; alrededor, enemigos que llegan por tres entradas mientras el arquero defiende el cofre. Sensación de recompensa y peligro."
3. **Santuario de bonificación:** "Nicho lateral del pasillo con un altar de piedra antigua y tres orbes flotantes de colores distintos (azul, rojo, dorado) para elegir una bendición. El arquero se acerca; la bruma se aparta. Atmósfera tranquila y mística."
4. **Mapa de misión:** "Pergamino ilustrado visto desde arriba con el camino de una misión: casillas conectadas por senderos que se bifurcan, con íconos de combate, trampa, santuario, cofre, élite y jefe al final (cráneo de Morak). Estilo cartografía dark fantasy."
5. **Hoja de enemigos invocadores:** "Hoja de personaje en fondo neutro oscuro: el Pastor de ratas y la Escarabajera, cada uno en vista frontal, 3/4 y espalda, con sus crías (rata y escarabajo) a escala al lado. Para pasar luego a modelo 3D."
6. **Arte clave / portada:** "Ilustración de portada vertical: el arquero de espaldas en primer plano tensando el arco, frente a un pasillo infinito de mazmorra lleno de ojos violetas; al fondo, la silueta enorme de Morak. Luz de antorcha y bruma. Espacio arriba para el logo."

Consejo para modelos 3D (Meshy, imagen a 3D): para cada personaje pide la variante 5 con **pose en A, fondo liso y sin efectos de partículas**; los brillos se ponen después en Unity.

---

## 2. Instrucciones de reconstrucción sobre la base actual

### 2.1 Lo que ya existe y se reaprovecha

| Pieza actual | Dónde | Cómo se usa en el rediseño |
|---|---|---|
| Simulación en C# puro | `Scripts/Sim/` | Se queda: todas las reglas nuevas van aquí y se prueban con `unity/tools/SimCheck`. |
| Zonas con portón y oleadas | `Data/Levels.cs` (`ZoneDef`, `WaveDef`), `CombatLoop.BeginZone/ClearZone` | Las zonas pasan a ser **etapas** con tipo. El portón se mantiene como cierre de etapa. |
| Sólidos y portones que bloquean al héroe | `LaneSystem.Solids()` y `ResolveHero` | Aquí se añade el tope del frente de avance. |
| Límite de lanzamiento de cartas | `ElixirAndDeckSystem.Play` (`CastRange`) | Se cambia por la **zona de despliegue** atada al frente. |
| Jefes con invocación | `BossDef.summonType/summonCount`, `BossState.Summon` | Se generaliza a cualquier enemigo con habilidad de invocar. |
| Trampas del terreno | `Hazard` (lava, pinchos, rejilla, agua) | Se suman barriles, palancas y trampas que dañan a enemigos. |
| Mejora al cerrar zona | `ZoneDef.upgradeOnClear` | Se convierte en la etapa **Santuario** (elegir 1 de 3). |
| Recompensas, cofre, contratos | `Meta/Progression.cs` | Se añaden estrellas por misión, llaves y cofres de sala. |
| Eventos | `Core/GameEvents.cs` | Se añaden eventos nuevos (abajo) para que la vista y el HUD reaccionen. |
| Vista 3D y HUD | `Game/View/BattleView.cs`, `Game/UI/BattleHud.cs` | Dibujan el frente, la zona de despliegue, la barra de etapas y los cofres. |

Regla de trabajo: **primero la simulación con su prueba en SimCheck, luego la vista**. Cada fase es un PR que se puede jugar.

### 2.2 Regla nueva 1: el frente de avance

**Qué hace.** El héroe no puede quedar por delante (más arriba en pantalla, `y` menor) del enemigo vivo más cercano de la etapa actual. Cuando no quedan enemigos en la etapa, el frente sube hasta el portón de la etapa; cuando se abre el portón, sube a la etapa siguiente.

**Datos.** En `World` agrega:

```csharp
public float frontY;        // el héroe no puede tener y < frontY
public float frontTargetY;  // hacia dónde se mueve el frente (se suaviza)
```

En `HeroData` agrega `FrontMargin = 36` (distancia mínima detrás del enemigo) y `FrontSpeed = 260` (velocidad a la que el frente avanza, en unidades por segundo, para que se sienta como una marea que retrocede y no como un salto).

**Sistema nuevo** `Sim/Simulation/FrontlineSystem.cs`:

```csharp
public class FrontlineSystem
{
    readonly World w;
    public FrontlineSystem(World world) { w = world; w.frontY = w.level.length; }

    public void Update(float dt)
    {
        float target = StageTop();                         // tope de la etapa (portón o arena del jefe)
        foreach (var e in w.enemies)
            if (!e.dead && e.def.blocksFront)              // las crías voladoras pueden no contar
                target = Math.Max(target, e.y + e.r + HeroData.FrontMargin);
        if (w.boss != null && !w.boss.dead)
            target = Math.Max(target, w.boss.y + w.boss.r + HeroData.FrontMargin);
        w.frontTargetY = target;
        // Retroceder (dejar avanzar) es suave; si aparece un enemigo detrás, el frente baja de golpe
        if (target < w.frontY) w.frontY = Math.Max(target, w.frontY - HeroData.FrontSpeed * dt);
        else w.frontY = target;
        if (w.hero.y < w.frontY) w.hero.y = w.frontY;      // empujón suave hacia atrás
    }
}
```

- Llamar `frontline.Update(dt)` en `CombatLoop.Step` **después** de `ai.Update` y antes de resolver la fase.
- `StageTop()` es la `y` del portón cerrado de la etapa actual (o `boss.homeY` en la arena del jefe).
- Evento nuevo en `GameEvents`: `OnFrontMoved(float y)` cuando cambia más de 4 unidades, y `OnFrontBlocked()` cuando el jugador arrastra al héroe contra el frente (para un destello y vibración corta).
- Caso borde: si un enemigo queda **detrás** del héroe (empujado por un ariete o invocado a la espalda), no debe teletransportar al héroe. Solución: solo cuentan enemigos con `e.y < hero.y + 40`; los que están detrás atacan pero no bloquean.

**Zona de despliegue de cartas.** En `ElixirAndDeckSystem.Play` reemplaza la condición de `CastRange` por:

```csharp
float minY = w.frontY - DeployReach;   // DeployReach = 140: se puede lanzar un poco más allá del frente
float maxY = w.hero.y + 220;
if (y < minY || y > maxY) { w.bus.CardRejected(id, "Fuera de la zona de despliegue"); return false; }
```

Los **hechizos** (`CardKind.Spell`) tienen `DeployReach` mayor (por ejemplo 260): así un Meteoro o una Ráfaga alcanzan al invocador que se esconde detrás de su horda. Esa es la decisión táctica central: gastar elixir en llegar al invocador o limpiar la horda con flechas.

**Vista.** `BattleView`: una franja de runas violetas en `frontY` (quad con material emisivo que pulsa) y una bruma tenue por delante. `BattleHud`: al arrastrar una carta, sombrear en verde la zona válida (`minY` a `maxY`) y en rojo el resto.

**Prueba en SimCheck.** Poner una rata quieta en `y = 1500`, ordenar al héroe ir a `y = 1000` y comprobar que no baja de `1500 + r + margen`; matar la rata y comprobar que el frente sube hasta el portón.

### 2.3 Regla nueva 2: invocadores y élites con habilidad única

**Datos.** En `EnemyDef` agrega:

```csharp
public EnemyRole role = EnemyRole.Normal;   // Normal, Cria, Invocador, Elite
public bool blocksFront = true;
public AbilityDef[] abilities;              // null = sin habilidades
```

```csharp
public enum AbilityKind { Summon, Shield, HealAura, SplitOnDeath, Mark, Enrage, FirePool, ArmorAllies, Burrow, Web }

public class AbilityDef
{
    public AbilityKind kind;
    public string summonType;   // Summon
    public int count, cap;      // cuántas por vez y máximo vivas
    public float every, telegraph, radius, value, duration;
}
```

**Sistema nuevo** `Sim/Simulation/AbilitySystem.cs`, llamado desde `WaveAndBossAI.EnemyStep` para cada enemigo con `abilities`. Lleva un temporizador por habilidad dentro de `Enemy` (`public float[] abilityCd;`). Regla común: **toda habilidad avisa antes** (`telegraph`, de 0,6 a 1,2 s) con un evento `OnAbilityTelegraph(enemyId, kind, duration)`; la vista muestra un círculo, un brillo o una animación. Si el lanzador recibe un empujón fuerte o se congela durante el aviso, la habilidad se cancela: así las cartas de control tienen un segundo uso.

**Invocación.** Reutiliza `WaveAndBossAI.SpawnEnemy`. Las crías nacen alrededor del invocador (`Rand(-30, 30)`) y se marcan `ownerId = invocador.id`. Respeta `cap` contando las crías vivas de ese dueño. Al morir el invocador, sus crías vivas quedan **aturdidas 1,5 s** y reciben el doble de daño durante ese tiempo: matar al invocador se siente como un premio inmediato.

**Lista inicial de enemigos** (los de los concepts más los nuevos):

| Enemigo | Rol | Habilidad única | Respuesta del jugador |
|---|---|---|---|
| Rata de cripta | Cría | Ninguna; llega en enjambre | Flechas perforantes, Ráfaga |
| Escarabajo de bruma *(nuevo)* | Cría | Al morir deja un charco que ralentiza al héroe 2 s; no bloquea el frente si está boca arriba | Matarlos lejos del héroe |
| Pastor de ratas *(nuevo)* | Invocador | Cada 6 s toca la flauta y suelta 3 ratas (máx. 8) | Meteoro o Ariete para llegar a él |
| Escarabajera *(nueva)* | Invocadora | Cada 8 s abre el nido: 2 escarabajos que se entierran y salen junto al héroe | Muro o Tótem para atraparlos |
| Acólito de bruma | Normal | Disparo de orbe (ya existe) | — |
| Bruto sombrío | Élite | **Escudo frontal**: bloquea las flechas que vienen de frente; hay que empujarlo de lado o rebotar flechas | Empellón Lateral, rebote del carril izquierdo |
| Ballestero corrupto | Élite | **Marca**: apunta 1,2 s con un láser y el virote hace el triple | Salir de la línea o poner un Escudero delante |
| Sacerdote del Velo *(nuevo)* | Élite | **Aura de curación** y escudo de bruma a los aliados cercanos | Prioridad de tiro; Torrente lo separa del grupo |
| Sabueso de magma | Normal | Rodea por el carril contrario (flanqueo) | Muro en el hueco del muro central |
| Engendro de lava | Normal | **Se divide** en dos engendros pequeños al morir | Agua (le hace el doble) |
| Piromante caótico | Élite | **Charcos de fuego** que cortan un carril durante 4 s | Cambiar de carril, Lluvia Gélida apaga charcos |
| Campanero de hierro *(nuevo)* | Élite | **Furia**: al tocar la campana todos aceleran un 40 % durante 5 s | Interrumpirlo durante el aviso |
| Morak (jefe) | Jefe | Embestida, ráfaga, invoca ratas (ya existe) + **fase 2 al 50 %**: se cubre de bruma y el frente se cierra hasta que mates 2 Pastores | — |
| Forjador Infernal (jefe) | Jefe | Embestida, ráfaga, invoca sabuesos + **Forja**: da armadura a los aliados cercanos | Separarlos con empujes |

Los números exactos van en `Data/Enemies.cs`, igual que ahora: el balance se ajusta allí sin tocar sistemas.

**Prueba en SimCheck.** Un Pastor solo durante 30 s: nunca hay más de 8 ratas suyas vivas; al matarlo, sus crías pasan a aturdidas.

### 2.4 Regla nueva 3: misiones por etapas

**Datos.** En `Levels.cs` el `ZoneDef` pasa a llamarse `StageDef` (puedes dejar `ZoneDef` como alias mientras migras) y gana un tipo:

```csharp
public enum StageKind { Combate, Trampas, Santuario, Cofre, Elite, Jefe }

public class StageDef
{
    public StageKind kind;
    public string name;
    public float top, bottom;
    public WaveDef[] waves;          // vacío en Santuario
    public Rect2 gate;
    public Hazard[] hazards;         // trampas propias de la etapa
    public PropDef[] props;          // barriles, palancas, cofres pequeños, orbes de elixir
    public string[] blessingPool;    // Santuario: de dónde salen las 3 opciones
    public string chestTable;        // Cofre: tabla de recompensas
    public StarGoal[] stars;         // objetivos opcionales (ver 2.5)
}
```

**Tipos de etapa.**

- **Combate:** oleadas como ahora. Las oleadas siguientes pueden salir por **avance** además de por tiempo: `SpawnEvent` gana `float atFrontY` para que aparezcan cuando el frente pasa cierta altura. Así el pasillo se "despierta" a medida que avanzas.
- **Trampas:** pasillo con pocos enemigos y muchas trampas cíclicas; las trampas también dañan a los enemigos, y hay **palancas** que el héroe activa disparándoles (prop `Lever` con `targetHazard`). Premia empujar enemigos a la lava o los pinchos (ya existe `OnHazardKill`).
- **Santuario:** sin enemigos. Altar con **3 bendiciones a elegir** (pausa la simulación y muestra 3 tarjetas). Las bendiciones son mejoras para esta partida: perforación, flechas de fuego, +1 elixir máximo, escudo al limpiar etapa, carta inicial gratis, etc. Reutiliza `HeroData.Upgrades` ampliado.
- **Cofre:** sala con un cofre grande cerrado. Al tocarlo empieza un **asedio**: 20 s de oleadas desde varias entradas mientras el cofre se abre (barra de progreso). Si el cofre recibe 5 golpes, la recompensa baja un nivel. Al terminar, el cofre se abre con su animación y suelta botín según `chestTable`.
- **Élite:** 1 élite y su escolta; mejor botín. En el mapa de misión es opcional (camino de riesgo).
- **Jefe:** la arena actual.

**Bonificaciones accesibles en el terreno** (`PropDef`):

- **Orbe de elixir:** +2 de elixir al tocarlo. Están más allá del frente, así que hay que limpiar para alcanzarlos.
- **Barril de pólvora / barril de escarcha:** explota al dispararle; daño de fuego o congelamiento en área. Cadenas de barriles = momento de dopamina.
- **Cofre pequeño en un nicho:** oro o fragmentos de carta; a veces es un **mímico** (enemigo sorpresa).
- **Brasero:** si tus flechas pasan por él, se encienden (daño de fuego) durante 5 disparos.
- **Palanca:** activa una trampa del nivel (pinchos, rejilla) contra los enemigos.

**Flujo en `CombatLoop`.**

- `BeginZone/ClearZone` pasan a `BeginStage/ClearStage` con un `switch (stage.kind)`.
- Fase nueva `Phase.Choice` para el Santuario y el botín del cofre: la simulación se detiene hasta que el HUD llama `loop.Choose(index)`.
- Al limpiar cualquier etapa se mantiene lo de ahora (+15 de vida, +3 de elixir) y se añade el evento `OnStageCleared(index, kind, starsEarned)`.

### 2.5 Meta: mapa de misión, estrellas y llaves

- **Mapa de misión:** cada misión es una secuencia de etapas con **1 o 2 bifurcaciones** donde el jugador elige (por ejemplo, "Santuario" o "Élite con cofre"). Se define como datos: `MissionDef { StageNode[] nodes; }` con índices de siguiente nodo. La escena de combate solo recibe la lista de etapas elegida.
- **Estrellas por misión (3):** ganar; terminar con más de 50 % de vida; un objetivo propio de la misión (matar 3 invocadores antes de que suelten crías, empujar 5 enemigos a la lava, no usar hechizos, etc.). Guardar en `Profile` (`missionStars`). Las estrellas abren las siguientes misiones y dan cofres de hito.
- **Llaves:** `RewardTable.keys` ya existe. Las llaves abren los cofres grandes del Gremio (que hoy son por tiempo).
- **Contratos** (`MetaData.Contracts`): añadir contratos de invocadores, de barriles y de cofres.

### 2.6 Vista, HUD y assets

- **BattleView:** franja del frente, bruma por delante, props (barril, palanca, orbe, cofre, altar), aviso de habilidad (círculo en el suelo que se llena), crías aturdidas con estrellitas.
- **BattleHud:** barra de etapas arriba con íconos; contador "Enemigos: 7"; zona de despliegue al arrastrar cartas; pantalla de 3 bendiciones; animación de cofre (sacudidas, luz, botín que sale de a uno con color por rareza).
- **Modelos 3D nuevos** (concept 2D con la variante 5 del prompt → Meshy imagen a 3D → `Resources/Units/<id>.prefab`, igual que el héroe): pastor, escarabajera, escarabajo, sacerdote, campanero; luego sabueso, engendro, piromante, forjador. Props: cofre grande, cofre pequeño, barril, altar, palanca. Los props pueden ser modelos simples sin rig.

### 2.7 Orden de trabajo sugerido (un PR por fase)

| Fase | Contenido | Se puede probar |
|---|---|---|
| A | `FrontlineSystem`, zona de despliegue, franja visual, prueba SimCheck | Jugar Sala 1 con el frente activo |
| B | `AbilitySystem`, Pastor de ratas y Escarabajera, escudo del Bruto, marca del Ballestero | Sala 1 rehecha con invocadores |
| C | `StageDef` con tipos, Santuario, Cofre con asedio, props (barril, orbe, palanca) | Misión de 5 etapas |
| D | Mapa de misión con bifurcación, estrellas, llaves | Elegir camino y ganar estrellas |
| E | Élites de fuego, fase 2 de jefes, efectos y sonido (ver 3) | Sala 2 completa |

Cada PR: código en `Sim/` con su prueba en `unity/tools/SimCheck`, luego `Game/`. Unity no corre en el contenedor: la prueba final la hace Sebw en su PC con "Dungeon Hell > Configurar proyecto" y Play en vista vertical 1080x1920.

---

## 3. Lluvia de ideas priorizada

Prioridad: **P0** = hace falta para que el rediseño se sienta bien; **P1** = gran impacto, esfuerzo medio; **P2** = para después. Esfuerzo: S (horas), M (1–2 días), L (más).

### 3.1 Dopamina: que cada acción se sienta bien

| Idea | Prioridad | Esfuerzo |
|---|---|---|
| **Impacto con peso**: pausa de 40 ms al matar un élite, sacudida de cámara proporcional, números de daño que saltan (crítico en grande y dorado), vibración corta en Android | P0 | S |
| **El frente que retrocede**: cuando muere el último enemigo cercano, la línea de runas se desliza con sonido de cristal y una ola de luz; si se abre un hueco grande, texto "¡Avanza!" | P0 | S |
| **Multimuerte**: contador "x3, x5, MASACRE" al matar varios en 1,5 s, con elixir extra a partir de x5 | P0 | S |
| **Matar al invocador**: sus crías se congelan con un "¡Rebaño perdido!" y explotan en partículas al morir aturdidas | P0 | S |
| **Cofre lento**: el cofre tiembla, brilla, se abre en cámara lenta; el botín sale de uno en uno con color por rareza (gris, azul, violeta, dorado) y un sonido que sube de tono | P0 | M |
| **Reacciones en cadena**: barril que explota, empuja enemigos a la lava, que encienden otro barril | P1 | M |
| **Golpe final al jefe**: cámara lenta y zoom en el último disparo | P1 | S |
| **Pantalla de victoria por capas**: estrellas que caen una a una, oro que cuenta hacia arriba, barra de experiencia que se llena y sube de nivel | P1 | M |
| **Racha de misiones** sin perder: multiplicador de oro visible en el Gremio | P2 | S |

### 3.2 Mecánicas de combate

| Idea | Prioridad | Esfuerzo |
|---|---|---|
| **Reacciones de elemento entre cartas**: agua + fuego = vapor (ciega a enemigos), agua + escarcha = congelado, fuego + bruma = explosión. Ya existen los elementos; solo falta la combinación en el área | P1 | M |
| **Bendiciones de partida** (santuario): 20 mejoras pequeñas que se combinan (flechas que rebotan + perforan + queman). Le da a cada partida un "build" distinto | P0 | M |
| **Habilidad activa del héroe** con carga: "Lluvia de flechas" que se llena matando; botón grande al lado de la mano | P1 | M |
| **Cartas que evolucionan** a nivel 5: el Escudero gana provocación, el Tótem atrae también proyectiles | P2 | M |
| **Afijos de enemigos** en misiones difíciles: "blindado", "veloz", "explota al morir", "invoca al morir" | P1 | S |
| **Disparar desde la cobertura**: los muros bajos dan +20 % de daño si el héroe dispara pegado a ellos; premia posicionarse | P2 | S |
| **Recurso del juego**: "elixir" es la palabra que usa el juego de referencia. Considera un nombre propio (por ejemplo **Brasa** o **Éter**) y un marcador con forma de vela o farol; refuerza la identidad del juego | P1 | S |

### 3.3 Misiones y estructura

| Idea | Prioridad | Esfuerzo |
|---|---|---|
| **Campaña en mapa por pisos**: cada piso es una misión de 4–6 etapas con bifurcación y jefe; el bioma cambia (cripta de bruma, forja de lava, luego hielo, luego abismo) | P0 | M |
| **Estrellas con objetivo propio** por misión (ver 2.5) | P0 | S |
| **Misión diaria** con reglas raras ("solo cartas de agua", "el frente avanza solo y te empuja") y cofre especial | P1 | M |
| **Torre Oscura** (ya existe) pasa a modo sin fin: etapas aleatorias, bendiciones acumuladas, récord de piso | P1 | M |
| **Jefes con fase 2** que cambian el pasillo (Morak cierra el frente con bruma; el Forjador inunda un carril de lava) | P1 | M |
| **Eventos de etapa aleatorios**: mercader encapuchado que vende una bendición por vida, prisionero que se une 30 s como aliado | P2 | M |
| **Contratos del Gremio** semanales ligados a mecánicas nuevas (matar 20 invocadores, abrir 5 cofres sin daño) | P1 | S |

### 3.4 Progresión fuera del combate

| Idea | Prioridad | Esfuerzo |
|---|---|---|
| **Equipo del héroe** por piezas (capucha, arco, carcaj) que cambian el modelo y dan una ventaja; encaja con el héroe 3D y su arco separado | P1 | L |
| **Colección de cartas** con fragmentos (ya existe) + **mazo de 8** a mitad de campaña, con mano de 4 | P1 | M |
| **Bestiario**: cada enemigo nuevo se desbloquea con ilustración y consejo de Elena; completar entradas da gemas | P2 | S |
| **Gremio que crece**: reparar la sala del Gremio con oro desbloquea al Alquimista, al Herrero y al Cartógrafo | P2 | L |

### 3.5 Por dónde empezar (recomendación)

1. Fase A (frente de avance) más los P0 de "impacto con peso" y "el frente que retrocede": es lo que cambia la sensación del juego.
2. Fase B con el Pastor de ratas como primer invocador: la rata ya tiene concept aprobado, así que solo falta diseñar al pastor.
3. Fase C con Santuario y Cofre, que son las dos etapas que más dopamina dan por esfuerzo.
