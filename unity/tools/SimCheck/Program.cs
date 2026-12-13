using System;
using System.Linq;
using DungeonHell.Data;
using DungeonHell.Simulation;
using DungeonHell.Core;

static class Program {
  // Bot simple: avanza por el centro de su carril, se detiene si hay enemigos cerca, juega cartas.
  static string Run(string level, int seed) {
    GameMath.Seed(seed);
    var c = new CombatLoop(new BattleSetup { levelId = level });
    int cardsPlayed = 0;
    for (int i = 0; i < 60 * 600 && !c.Finished; i++) {
      var w = c.world; var h = w.hero;
      var hostiles = w.Hostiles();
      var near = hostiles.Where(e => Math.Abs(e.y - h.y) < 450).ToList();
      if (near.Count == 0) c.hero.SetDragTarget(h.x, h.y - 120); else c.hero.ClearDragTarget();
      if (near.Count > 0 && i % 30 == 0) {
        for (int s = 0; s < c.deck.hand.Count; s++) {
          if (c.deck.CanAfford(c.deck.hand[s])) {
            var t = near.OrderBy(e => Math.Abs(e.y-h.y)).First();
            if (c.deck.Play(s, t.x, t.y)) { cardsPlayed++; break; }
          }
        }
      }
      c.Step(1f/60f);
    }
    var ww = c.world;
    return $"{level} seed{seed}: {ww.phase} t={ww.time:F0}s zona={ww.zoneIndex} hp={ww.hero.hp:F0} kills={ww.stats.kills} cartas={cardsPlayed}";
  }
  static void Main() {
    foreach (var lv in new[]{"umbral","lava","torre_1","torre_2","torre_3","torre_4"})
      for (int s = 1; s <= 3; s++) Console.WriteLine(Run(lv, s));
  }
}
