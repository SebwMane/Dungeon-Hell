import Phaser from 'phaser';
import { sound } from '../shared/Sound';
import { hiDpi } from '../shared/hidpi';
import { CARDS, DECK_SIZE } from '../../data/cards';
import { BEATS_TEXT, ELEMENTS, elementMult } from '../../data/elements';
import { ENEMIES } from '../../data/enemies';
import { LEVELS, LEVEL_ORDER } from '../../data/levels';
import { LobbyAndModeRouter } from '../../meta/camp/LobbyAndModeRouter';
import { progression } from '../../meta/progression/RewardAndProgressionService';
import { C, button, panel, toast, txt } from '../shared/theme';
import { openDeckPanel } from './DeckPanel';

// Preparar la incursión: elegir nivel, ver sus criaturas y armar el mazo de 5 cartas.
export class PrepScene extends Phaser.Scene {
  private levelId = 'umbral';
  private dyn: Phaser.GameObjects.GameObject[] = [];
  private infoCard = '';

  constructor() {
    super('Prep');
  }

  create(data: { levelId?: string }): void {
    sound.setMusic('gremio');
    hiDpi(this);
    this.levelId = data.levelId && LEVELS[data.levelId] ? data.levelId : 'umbral';
    this.infoCard = '';
    this.cameras.main.setBackgroundColor('#141018');
    this.cameras.main.fadeIn(250, 0, 0, 0);
    const g = this.add.graphics();
    g.fillGradientStyle(0x1d1824, 0x1d1824, 0x0d0b10, 0x0d0b10, 1).fillRect(0, 0, 540, 960);
    button(this, 60, 34, 96, 40, '‹ VOLVER', () => this.scene.start('Guild'), 'dark', 14);
    txt(this, 300, 34, 'PREPARAR INCURSIÓN', 24, { color: '#ffe08a' });
    this.draw();
  }

  private clear(): void {
    this.dyn.forEach((o) => o.destroy());
    this.dyn = [];
  }

  private add2<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.dyn.push(o);
    return o;
  }

  private draw(): void {
    this.clear();
    const lv = LEVELS[this.levelId];
    const p = progression.profile;

    // Niveles
    LEVEL_ORDER.forEach((id, i) => {
      const L = LEVELS[id];
      const x = 24 + i * 250, y = 66;
      const sel = id === this.levelId;
      const unlocked = LobbyAndModeRouter.isUnlocked(id);
      this.add2(panel(this, x, y, 242, 188, sel ? 0x2a2036 : 0x1a1520, sel ? C.gold : 0x5a4a3a));
      const img = this.add2(this.add.image(x + 121, y + 70, L.thumb).setDisplaySize(226, 118));
      if (!unlocked) img.setTint(0x444444);
      this.add2(txt(this, x + 12, y + 146, `${L.name.toUpperCase()} · ${L.subtitle.toUpperCase()}`, 13, { origin: [0, 0.5] }));
      const status = p.roomsCleared.includes(id) ? 'COMPLETADA' : unlocked ? 'DISPONIBLE' : `COMPLETA ${LEVELS[LEVEL_ORDER[i - 1]].name.toUpperCase()}`;
      this.add2(txt(this, x + 12, y + 168, status, 11, { origin: [0, 0.5], color: unlocked ? '#9be38f' : '#ff9a80', body: true }));
      if (!unlocked) this.add2(txt(this, x + 121, y + 70, 'BLOQUEADA', 20, { color: '#ffb0a0' }));
      const z = this.add2(this.add.zone(x + 121, y + 94, 242, 188).setInteractive({ useHandCursor: true }));
      z.on('pointerup', () => {
        if (!unlocked) { toast(this, `Completa ${LEVELS[LEVEL_ORDER[i - 1]].subtitle} para abrir este nivel`, 480); return; }
        this.levelId = id;
        this.draw();
      });
    });

    // Info del nivel
    const el = ELEMENTS[lv.mainElement];
    this.add2(panel(this, 24, 264, 492, 176, 0x1a1520, 0x5a4a3a));
    this.add2(txt(this, 40, 284, 'CRIATURAS', 14, { origin: [0, 0.5], color: '#e8d6a8' }));
    lv.creatures.forEach((cid, i) => {
      const d = ENEMIES[cid];
      const x = 62 + i * 92;
      this.add2(this.add.circle(x, 322, 25, 0x0d0b10).setStrokeStyle(3, ELEMENTS[d.element].color));
      const im = this.add2(this.add.image(x, 322, `cut_${d.token}`));
      const k = 44 / Math.max(im.width, im.height);
      im.setScale(k);
      this.add2(txt(this, x, 357, d.name.split(' ')[0], 11, { body: true }));
      this.add2(txt(this, x, 372, ELEMENTS[d.element].name.split(' ')[0], 10, { body: true, color: ELEMENTS[d.element].css }));
    });
    this.add2(txt(this, 40, 398, lv.recommended, 12, { body: true, origin: [0, 0.5], align: 'left', wrap: 460, color: el.css }));
    this.add2(txt(this, 40, 424, lv.terrainText, 11, { body: true, origin: [0, 0.5], align: 'left', wrap: 460, bold: false }));

    // Tabla de elementos
    // Consejo de Elena según el mazo (fase de balance): si no trae el elemento fuerte o trae varias cartas débiles
    const strongEl = (Object.keys(ELEMENTS) as (keyof typeof ELEMENTS)[]).find((e) => elementMult(e, lv.mainElement) === 2);
    const strong = p.deck.filter((id) => elementMult(CARDS[id].element, lv.mainElement) > 1).length;
    const weak = p.deck.filter((id) => elementMult(CARDS[id].element, lv.mainElement) < 1).length;
    const strongName = strongEl ? ELEMENTS[strongEl].name : '';
    const advice = weak >= 2
      ? `Elena: ${weak} de tus cartas hacen la mitad de daño aquí. Prueba cambiarlas por ${strongName}.`
      : strong === 0 && strongEl
        ? `Elena: tu mazo no trae ${strongName}, y el jefe solo recibe daño completo de su debilidad.`
        : '';
    this.add2(txt(this, 270, 456, advice || BEATS_TEXT.join('  ·  '), 11, { body: true, color: advice ? '#ffe08a' : '#cfc6d8', wrap: 490 }));

    // Mazo
    this.add2(txt(this, 24, 482, `TU MAZO (${p.deck.length}/${DECK_SIZE})`, 15, { origin: [0, 0.5], color: '#ffe08a' }));
    if (p.deck.length === DECK_SIZE) this.add2(button(this, 440, 482, 150, 28, 'MEJORAR CARTAS', () => openDeckPanel(this, () => this.draw()), 'purple', 12));
    for (let i = 0; i < DECK_SIZE; i++) {
      const x = 70 + i * 100, y = 548;
      const id = p.deck[i];
      if (!id) {
        const g = this.add2(this.add.graphics());
        g.lineStyle(2, 0x6d6078, 1).strokeRoundedRect(x - 36, y - 47, 72, 94, 8);
        this.add2(txt(this, x, y, '+', 26, { color: '#6d6078' }));
        continue;
      }
      this.cardTile(id, x, y, 72, 94, true);
    }

    // Colección
    this.add2(txt(this, 24, 616, 'COLECCIÓN · toca para agregar o quitar', 13, { origin: [0, 0.5], color: '#e8d6a8' }));
    Object.keys(CARDS).forEach((id, i) => {
      const col = i % 6, row = Math.floor(i / 6);
      this.cardTile(id, 52 + col * 87, 690 + row * 108, 72, 94, false);
    });

    // Detalle de la carta tocada
    if (this.infoCard) {
      const d = CARDS[this.infoCard];
      const mult = elementMult(d.element, lv.mainElement);
      const vs = mult > 1 ? ' · Fuerte en este nivel' : mult < 1 ? ' · Débil en este nivel' : '';
      this.add2(txt(this, 270, 868, `${d.name} (${ELEMENTS[d.element].name}${vs})`, 14, { color: ELEMENTS[d.element].css }));
      this.add2(txt(this, 270, 888, d.desc, 11, { body: true, wrap: 480, bold: false }));
    }

    const ready = p.deck.length === DECK_SIZE;
    const b = this.add2(button(this, 270, 928, 300, 50, ready ? '¡ENTRAR!' : `ELIGE ${DECK_SIZE - p.deck.length} MÁS`, () => {
      if (!ready) { toast(this, `Tu mazo necesita ${DECK_SIZE} cartas`, 800); return; }
      this.cameras.main.fadeOut(250, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => LobbyAndModeRouter.startLevel(this, this.levelId));
    }, ready ? 'gold' : 'dark', 22));
    void b;
  }

  private cardTile(id: string, x: number, y: number, w: number, h: number, inDeckRow: boolean): void {
    const p = progression.profile;
    const lv = LEVELS[this.levelId];
    const d = CARDS[id];
    const inDeck = p.deck.includes(id);
    const img = this.add2(this.add.image(x, y, d.texture).setDisplaySize(w, h));
    if (!inDeckRow && inDeck) img.setTint(0x666666);
    const mult = elementMult(d.element, lv.mainElement);
    if (mult !== 1) {
      const g = this.add2(this.add.graphics());
      g.fillStyle(mult > 1 ? 0x2b8d2f : 0x8a2f2f, 1).fillRoundedRect(x + w / 2 - 30, y + h / 2 - 18, 32, 18, 6);
      this.add2(txt(this, x + w / 2 - 14, y + h / 2 - 9, mult > 1 ? 'x2' : 'x½', 12, { body: true }));
    }
    const cost = Math.max(1, d.cost + (d.element === 'fuego' ? lv.fireCostDelta : 0));
    if (cost !== d.cost) {
      this.add2(this.add.circle(x - w / 2 + 10, y - h / 2 + 10, 11, 0x2b8d2f).setStrokeStyle(2, 0xffffff));
      this.add2(txt(this, x - w / 2 + 10, y - h / 2 + 10, String(cost), 13));
    }
    if (!inDeckRow && inDeck) this.add2(txt(this, x, y, '✓', 30, { color: '#9be38f' }));
    const lvl = p.cards[id]?.level ?? 1;
    if (lvl > 1) this.add2(txt(this, x, y + h / 2 + 8, `Nv ${lvl}`, 10, { body: true, color: '#9be38f' }));
    const z = this.add2(this.add.zone(x, y, w, h).setInteractive({ useHandCursor: true }));
    z.on('pointerup', () => {
      this.infoCard = id;
      const deck = p.deck;
      if (deck.includes(id)) deck.splice(deck.indexOf(id), 1);
      else if (deck.length < DECK_SIZE) deck.push(id);
      else toast(this, 'Mazo lleno: toca una carta de tu mazo para quitarla', 800);
      progression.persist();
      this.draw();
    });
  }
}
