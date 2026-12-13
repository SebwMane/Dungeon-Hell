import { audio } from '../shared/audio';
import Phaser from 'phaser';
import { CARDS, levelMultiplier } from '../../data/cards';
import { progression, upgradeCost } from '../../meta/progression/RewardAndProgressionService';
import { modal } from '../shared/Modal';
import { button, shortNum, toast, txt } from '../shared/theme';

// Vista del mazo con niveles, fragmentos y mejora de cartas.
export function openDeckPanel(scene: Phaser.Scene, onClose?: () => void): void {
  const c = modal(scene, 'TU MAZO', 70, 820, onClose);
  const p = progression.profile;
  const gold = txt(scene, 270, 112, '', 15, { body: true, color: '#ffd766' });
  c.add(gold);
  const rows: Phaser.GameObjects.GameObject[] = [];
  const draw = () => {
    rows.forEach((r) => r.destroy());
    rows.length = 0;
    gold.setText(`Oro: ${shortNum(p.gold)}`);
    p.deck.forEach((id, i) => {
      const def = CARDS[id];
      const card = p.cards[id];
      const cost = upgradeCost(card.level);
      const y = 190 + i * 140;
      const img = scene.add.image(96, y, def.texture).setDisplaySize(84, 110);
      const name = txt(scene, 152, y - 40, `${def.name}  ·  Nv ${card.level}`, 17, { origin: [0, 0.5] });
      const role = txt(scene, 152, y - 16, `${def.role}  ·  Coste ${def.cost}`, 13, { body: true, origin: [0, 0.5], color: '#cfc6d8' });
      const desc = txt(scene, 152, y + 12, def.desc, 12, { body: true, origin: [0, 0.5], wrap: 330, align: 'left', bold: false });
      const bonus = Math.round((levelMultiplier(card.level) - 1) * 100);
      const frag = txt(scene, 152, y + 44, `Fragmentos ${card.fragments}/${cost.fragments}  ·  Bono +${bonus}%`, 12, { body: true, origin: [0, 0.5], color: '#9be38f' });
      const can = progression.canUpgrade(id);
      const btn = button(scene, 430, y + 40, 120, 38, `MEJORAR ${cost.gold}`, () => {
        if (progression.upgrade(id)) { audio.play('upgrade'); toast(scene, `${def.name} sube a nivel ${card.level}`, 860); draw(); }
        else toast(scene, 'Faltan fragmentos u oro', 860);
      }, can ? 'green' : 'dark', 13);
      rows.push(img, name, role, desc, frag, btn);
    });
    c.add(rows);
  };
  draw();
}
