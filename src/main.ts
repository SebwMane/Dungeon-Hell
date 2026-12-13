import Phaser from 'phaser';
import { VIEW } from './data/layout';
import { GuildScene } from './ui/camp/GuildScene';
import { PrepScene } from './ui/camp/PrepScene';
import { VictoryScene } from './ui/camp/VictoryScene';
import { BattleScene } from './ui/combat/BattleScene';
import { BootScene } from './ui/shared/BootScene';
import { DPR } from './ui/shared/hidpi';
import { fpsMeter } from './ui/shared/FpsMeter';
import { sound } from './ui/shared/Sound';
import { modelLibrary } from './ui/shared/three/ModelLibrary';

async function waitFonts(): Promise<void> {
  try {
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    if (!fonts) return;
    await Promise.race([
      Promise.all([fonts.load('24px "Lilita One"'), fonts.load('bold 16px "Nunito"'), fonts.load('900 16px "Cinzel"'), fonts.load('700 16px "Cinzel"')]),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch {
    /* se usan fuentes del sistema */
  }
}

// El audio solo puede arrancar después de un toque o una tecla.
for (const ev of ['pointerdown', 'touchend', 'keydown']) window.addEventListener(ev, () => sound.unlock(), { passive: true });

// Modelos 3D opcionales: se cargan en segundo plano; mientras tanto (o si no hay) se usan las figuras 2D.
void modelLibrary.preload();

waitFonts().then(() => {
  const game = new Phaser.Game({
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
  fpsMeter.attach(game);
});
