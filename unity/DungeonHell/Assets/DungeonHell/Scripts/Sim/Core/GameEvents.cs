using System;
using System.Collections.Generic;

namespace DungeonHell.Core
{
    public enum DamageKind { Enemy, Hero, Ally, Boss }

    public struct DamageEvent
    {
        public float x, y;
        public int amount;
        public DamageKind kind;
        public bool crit;
        public float mult;
        public string element;
    }

    /// <summary>
    /// Eventos del combate: la simulación los emite y la vista, el sonido y la UI los escuchan.
    /// Mismos nombres que el bus del juego web.
    /// </summary>
    public class GameEvents
    {
        public event Action<float, float> OnElixirChanged;              // valor, máximo
        public event Action<IReadOnlyList<string>, string> OnHandChanged; // mano, siguiente
        public event Action<string, float, float> OnCardPlayed;          // carta, x, y
        public event Action<string, string> OnCardRejected;             // carta, motivo
        public event Action<int, float, float, float> OnEnemyKnockedBack; // id, x, y, fuerza
        public event Action<float, float, int> OnWallSlam;              // x, y, daño
        public event Action<DamageEvent> OnDamage;
        public event Action<bool> OnHeroShot;                           // flecha helada
        public event Action<int, string, float, float> OnEnemyDied;     // id, tipo, x, y
        public event Action<float, float> OnHeroDamaged;                // vida, máximo
        public event Action OnHeroDied;
        public event Action<int, int, string> OnZoneStarted;            // zona, total, nombre
        public event Action<int, int, int> OnWaveStarted;               // zona, oleada, total
        public event Action<int> OnZoneCleared;
        public event Action<int> OnGateOpened;
        public event Action<string> OnBossStarted;
        public event Action<float, float, string> OnHazardKill;
        public event Action<string, string, string> OnUpgradeGained;    // id, nombre, descripción
        public event Action<float, float> OnBossTelegraph;              // x, duración
        public event Action<string> OnBossDefeated;
        public event Action<string, string> OnBanner;                   // texto, subtítulo

        public void ElixirChanged(float v, float max) => OnElixirChanged?.Invoke(v, max);
        public void HandChanged(IReadOnlyList<string> hand, string next) => OnHandChanged?.Invoke(hand, next);
        public void CardPlayed(string id, float x, float y) => OnCardPlayed?.Invoke(id, x, y);
        public void CardRejected(string id, string reason) => OnCardRejected?.Invoke(id, reason);
        public void EnemyKnockedBack(int id, float x, float y, float f) => OnEnemyKnockedBack?.Invoke(id, x, y, f);
        public void WallSlam(float x, float y, int dmg) => OnWallSlam?.Invoke(x, y, dmg);
        public void Damage(DamageEvent e) => OnDamage?.Invoke(e);
        public void HeroShot(bool ice) => OnHeroShot?.Invoke(ice);
        public void EnemyDied(int id, string type, float x, float y) => OnEnemyDied?.Invoke(id, type, x, y);
        public void HeroDamaged(float hp, float max) => OnHeroDamaged?.Invoke(hp, max);
        public void HeroDied() => OnHeroDied?.Invoke();
        public void ZoneStarted(int z, int total, string name) => OnZoneStarted?.Invoke(z, total, name);
        public void WaveStarted(int z, int w, int total) => OnWaveStarted?.Invoke(z, w, total);
        public void ZoneCleared(int z) => OnZoneCleared?.Invoke(z);
        public void GateOpened(int z) => OnGateOpened?.Invoke(z);
        public void BossStarted(string id) => OnBossStarted?.Invoke(id);
        public void HazardKill(float x, float y, string kind) => OnHazardKill?.Invoke(x, y, kind);
        public void UpgradeGained(string id, string name, string desc) => OnUpgradeGained?.Invoke(id, name, desc);
        public void BossTelegraph(float x, float dur) => OnBossTelegraph?.Invoke(x, dur);
        public void BossDefeated(string id) => OnBossDefeated?.Invoke(id);
        public void Banner(string text, string sub = null) => OnBanner?.Invoke(text, sub);
    }
}
