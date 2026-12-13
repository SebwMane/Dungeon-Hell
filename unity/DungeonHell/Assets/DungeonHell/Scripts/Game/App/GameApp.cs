using System.IO;
using DungeonHell.Data;
using DungeonHell.Meta;
using DungeonHell.Simulation;
using DungeonHell.UI;
using DungeonHell.View;
using UnityEngine;
using UnityEngine.UI;

namespace DungeonHell.App
{
    /// <summary>Guarda el perfil como JSON en el almacenamiento privado de la app.</summary>
    public class FileProfileStore : IProfileStore
    {
        static string PathFile => System.IO.Path.Combine(Application.persistentDataPath, "perfil.json");

        public Profile Load()
        {
            try
            {
                if (File.Exists(PathFile)) return JsonUtility.FromJson<Profile>(File.ReadAllText(PathFile));
            }
            catch (System.Exception e) { Debug.LogWarning("No se pudo leer el perfil: " + e.Message); }
            return new Profile();
        }

        public void Save(Profile p)
        {
            try { File.WriteAllText(PathFile, JsonUtility.ToJson(p)); }
            catch (System.Exception e) { Debug.LogWarning("No se pudo guardar el perfil: " + e.Message); }
        }
    }

    /// <summary>
    /// Punto de entrada: crea cámara y luz si la escena no las tiene, y navega entre el Gremio,
    /// el combate y la pantalla de resultado. Se crea solo al dar Play en cualquier escena.
    /// </summary>
    public class GameApp : MonoBehaviour
    {
        public static GameApp Instance { get; private set; }

        Progression prog;
        Camera cam;
        LobbyScreen lobby;
        GameObject battleRoot;
        CombatLoop loop;
        string currentLevel;
        bool resultShown;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void AutoStart()
        {
            if (FindFirstObjectByType<GameApp>() != null) return;
            new GameObject("GameApp").AddComponent<GameApp>();
        }

        void Awake()
        {
            if (Instance != null && Instance != this) { Destroy(gameObject); return; }
            Instance = this;
            DontDestroyOnLoad(gameObject);
            Application.targetFrameRate = 60;
            Screen.sleepTimeout = SleepTimeout.NeverSleep;
            Screen.orientation = ScreenOrientation.Portrait;
            prog = new Progression(new FileProfileStore());
            BattleHud.Vibration = prog.profile.vibration;
            SetupScene();
            ShowLobby();
        }

        void SetupScene()
        {
            cam = Camera.main;
            if (cam == null)
            {
                var go = new GameObject("Main Camera");
                go.tag = "MainCamera";
                cam = go.AddComponent<Camera>();
                go.AddComponent<AudioListener>();
            }
            cam.transform.SetParent(transform, false);
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color(0.04f, 0.03f, 0.06f);
            cam.fieldOfView = 50f;
            cam.nearClipPlane = 0.3f;
            cam.farClipPlane = 60f;

            if (FindFirstObjectByType<Light>() == null)
            {
                var sun = new GameObject("Luz");
                sun.transform.SetParent(transform, false);
                sun.transform.rotation = Quaternion.Euler(55f, -30f, 0f);
                var l = sun.AddComponent<Light>();
                l.type = LightType.Directional;
                l.color = new Color(1f, 0.86f, 0.72f);
                l.intensity = 0.9f;
                l.shadows = LightShadows.Soft;
            }
            RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Flat;
            RenderSettings.ambientLight = new Color(0.32f, 0.27f, 0.38f);
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.Linear;
            RenderSettings.fogColor = cam.backgroundColor;
            RenderSettings.fogStartDistance = 16f;
            RenderSettings.fogEndDistance = 30f;
        }

        // ---------- Gremio ----------

        void ShowLobby()
        {
            ClearBattle();
            if (lobby != null) Destroy(lobby.gameObject);
            lobby = new GameObject("Gremio").AddComponent<LobbyScreen>();
            lobby.transform.SetParent(transform, false);
            lobby.Init(prog, StartBattle);
        }

        // ---------- Combate ----------

        public void StartBattle(string levelId)
        {
            if (lobby != null && !lobby.DeckReady) return;
            if (lobby != null) { Destroy(lobby.gameObject); lobby = null; }
            ClearBattle();
            currentLevel = levelId;
            resultShown = false;
            loop = new CombatLoop(prog.SetupFor(levelId));

            battleRoot = new GameObject("Combate");
            battleRoot.transform.SetParent(transform, false);
            var view = battleRoot.AddComponent<BattleView>();
            view.Init(loop, cam);
            var hud = new GameObject("HUD").AddComponent<BattleHud>();
            hud.transform.SetParent(battleRoot.transform, false);
            hud.Init(loop, view);
            hud.OnRestart = () => StartBattle(currentLevel);
            hud.OnExit = ShowLobby;
        }

        void ClearBattle()
        {
            if (battleRoot != null) Destroy(battleRoot);
            battleRoot = null;
            loop = null;
        }

        void Update()
        {
            if (loop == null) return;
            loop.Update(Time.deltaTime);
            if (loop.Finished && !resultShown)
            {
                resultShown = true;
                Invoke(nameof(ShowResult), 1.2f);
            }
        }

        void OnApplicationPause(bool paused)
        {
            // Al salir de la app en medio del combate, queda en pausa.
            if (paused && loop != null && !loop.Finished)
                battleRoot.GetComponentInChildren<BattleHud>()?.SetPaused(true);
        }

        // ---------- Resultado ----------

        void ShowResult()
        {
            if (loop == null) return;
            var w = loop.world;
            bool won = w.phase == Phase.Victory;
            var level = Levels.All[currentLevel];
            var loss = prog.RecordBattle(w.stats, won, currentLevel);
            string body;
            if (won)
            {
                var r = MetaData.Rewards[level.rewardTable];
                bool up = prog.Claim(level.rewardTable);
                body = $"+{r.gold} oro   +{r.essence} esencia   +{r.keys} llaves   +{r.xp} exp";
                foreach (var (id, fr) in r.cards) body += $"\n+{fr} fragmentos de {Cards.All[id].name}";
                if (up) body += "\n\n¡Subiste de nivel!";
            }
            else
            {
                body = loss.HasValue ? $"Derrotaste {w.stats.kills} enemigos.\n+{loss.Value.gold} oro   +{loss.Value.xp} exp" : "";
                if (loss.HasValue && loss.Value.leveledUp) body += "\n\n¡Subiste de nivel!";
            }
            body += $"\n\nTiempo {Mathf.FloorToInt(w.stats.time)} s · Cartas jugadas {w.stats.cardsPlayed} · Choques contra muros {w.stats.wallSlams}";

            var canvas = UIKit.CreateCanvas("Resultado", 20);
            canvas.transform.SetParent(battleRoot.transform, false);
            var root = (RectTransform)canvas.transform;
            var bg = UIKit.Image("Fondo", root, new Color(0, 0, 0, 0.8f), true);
            bg.rectTransform.Place(Vector2.zero, Vector2.one);
            var title = UIKit.Text("T", root, won ? "¡VICTORIA!" : "DERROTA", 110, won ? UIKit.Gold : new Color(0.9f, 0.35f, 0.35f), TextAnchor.MiddleCenter, true);
            title.rectTransform.Place(new Vector2(0, 0.7f), new Vector2(1, 0.82f));
            var t = UIKit.Text("B", root, body, 40, Color.white, TextAnchor.UpperCenter);
            t.rectTransform.Place(new Vector2(0.06f, 0.35f), new Vector2(0.94f, 0.68f));
            ((RectTransform)UIKit.Button("Otra", root, won ? "Jugar de nuevo" : "Reintentar", UIKit.Purple, () => StartBattle(currentLevel)).transform).At(new Vector2(0.5f, 0.24f), new Vector2(600, 130));
            ((RectTransform)UIKit.Button("Gremio", root, "Al Gremio", UIKit.Stone, ShowLobby).transform).At(new Vector2(0.5f, 0.15f), new Vector2(600, 130));
        }
    }
}
