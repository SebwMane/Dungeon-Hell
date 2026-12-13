import Phaser from 'phaser';
import { VIEW } from './data/layout';
import { GuildScene } from './ui/camp/GuildScene';
import { PrepScene } from './ui/camp/PrepScene';
import { VictoryScene } from './ui/camp/VictoryScene';
import { BattleScene } from './ui/combat/BattleScene';
import { BootScene } from './ui/shared/BootScene';
import { DPR } from './ui/shared/hidpi';
import { audio } from './ui/shared/audio';
import { metaBus } from './core/EventBus';

metaBus.on('OnRewardsClaimed', () => audio.play('coin'));

// El audio solo puede empezar tras un gesto del jugador.
for (const ev of ['pointerdown', 'keydown'] as const) window.addEventListener(ev, () => audio.unlock(), { capture: true });

async function waitFonts(): Promise<void> {
  try {
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    if (!fonts) return;
    await Promise.race([
      Promise.all([fonts.load('24px "Lilita One"'), fonts.load('bold 16px "Nunito"')]),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch {
    /* se usan fuentes del sistema */
  }
}

waitFonts().then(() => {
  new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: Math.round(VIEW.w * DPR),
    height: Math.round(VIEW.h * DPR),
    transparent: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    input: { activePointers: 3 },
    render: { antialias: DPR < 2, roundPixels: false, powerPreference: 'high-performance' },
    scene: [BootScene, GuildScene, PrepScene, BattleScene, VictoryScene],
  });
});
