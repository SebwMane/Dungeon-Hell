using System;
using System.IO;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
#if DH_URP
using UnityEngine.Rendering.Universal;
#endif

namespace DungeonHell.EditorTools
{
    /// <summary>
    /// Menú "Dungeon Hell": deja el proyecto listo para Android con un clic y compila el APK.
    /// Todo es repetible: se puede correr de nuevo sin romper nada.
    /// </summary>
    public static class ProjectSetup
    {
        const string Root = "Assets/DungeonHell";
        const string ScenePath = Root + "/Scenes/Main.unity";
        const string ApkPath = "Builds/DungeonHell.apk";

        [MenuItem("Dungeon Hell/Configurar proyecto", priority = 1)]
        public static void Configure()
        {
            var log = new System.Text.StringBuilder();
            Step(log, "Carpetas", EnsureFolders);
            Step(log, "Render URP", SetupUrp);
            Step(log, "Materiales base", CreateBaseMaterials);
            Step(log, "Modelos 3D", () => { var l = new System.Text.StringBuilder(); ModelSetup.SetupAll(l); log.Append(l); });
            Step(log, "Ajustes de Android", SetupPlayer);
            Step(log, "Entrada táctil", SetupInputHandling);
            Step(log, "Escena principal", CreateScene);
            Step(log, "Plataforma Android", SwitchToAndroid);
            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh();
            Debug.Log("[Dungeon Hell] Configuración terminada:\n" + log);
            EditorUtility.DisplayDialog("Dungeon Hell", "Proyecto configurado.\n\n" + log + "\nDale Play para probar, o usa Dungeon Hell > Compilar APK.", "OK");
        }

        static void Step(System.Text.StringBuilder log, string name, Action action)
        {
            try { action(); log.AppendLine("✔ " + name); }
            catch (Exception e)
            {
                log.AppendLine("✘ " + name + ": " + e.Message);
                Debug.LogException(e);
            }
        }

        static void EnsureFolders()
        {
            foreach (var f in new[] { "Scenes", "Settings", "Resources", "Resources/Materials", "Resources/Units", "Models", "Prefabs", "Animations", "Art", "Audio" })
            {
                string path = Root + "/" + f;
                if (!AssetDatabase.IsValidFolder(path))
                {
                    string parent = Path.GetDirectoryName(path).Replace('\\', '/');
                    AssetDatabase.CreateFolder(parent, Path.GetFileName(path));
                }
            }
        }

        static void SetupUrp()
        {
#if !DH_URP
            throw new Exception("Falta el paquete Universal RP: instálalo desde Window > Package Manager y vuelve a correr este menú.");
#else
            if (GraphicsSettings.defaultRenderPipeline is UniversalRenderPipelineAsset) return;
            string rendererPath = Root + "/Settings/DH_Renderer.asset";
            string assetPath = Root + "/Settings/DH_URP.asset";
            var renderer = AssetDatabase.LoadAssetAtPath<UniversalRendererData>(rendererPath);
            if (renderer == null)
            {
                renderer = ScriptableObject.CreateInstance<UniversalRendererData>();
                AssetDatabase.CreateAsset(renderer, rendererPath);
            }
            var urp = AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>(assetPath);
            if (urp == null)
            {
                urp = UniversalRenderPipelineAsset.Create(renderer);
                urp.renderScale = 1f;
                urp.msaaSampleCount = 2;
                urp.shadowDistance = 18f;
                AssetDatabase.CreateAsset(urp, assetPath);
            }
            GraphicsSettings.defaultRenderPipeline = urp;
#endif
        }

        /// <summary>Materiales en Resources: así sus shaders entran en el APK y el juego los clona en tiempo de ejecución.</summary>
        static void CreateBaseMaterials()
        {
#if DH_URP
            bool urp = GraphicsSettings.defaultRenderPipeline is UniversalRenderPipelineAsset;
#else
            bool urp = false;
#endif
            MakeMat(Root + "/Resources/Materials/DH_Lit.mat", urp ? "Universal Render Pipeline/Lit" : "Standard");
            MakeMat(Root + "/Resources/Materials/DH_Unlit.mat", urp ? "Universal Render Pipeline/Unlit" : "Unlit/Color");
        }

        static void MakeMat(string path, string shaderName)
        {
            var shader = Shader.Find(shaderName);
            if (shader == null) throw new Exception("No se encontró el shader " + shaderName);
            var m = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (m == null) AssetDatabase.CreateAsset(new Material(shader), path);
            else m.shader = shader;
        }

        static void SetupPlayer()
        {
            PlayerSettings.companyName = "SebwMane";
            PlayerSettings.productName = "Dungeon Hell";
            var android = NamedBuildTarget.Android;
            PlayerSettings.SetApplicationIdentifier(android, "com.sebwmane.dungeonhell");
            PlayerSettings.bundleVersion = "0.1.0";
            PlayerSettings.Android.bundleVersionCode = 1;
            PlayerSettings.defaultInterfaceOrientation = UIOrientation.Portrait;
            PlayerSettings.allowedAutorotateToLandscapeLeft = false;
            PlayerSettings.allowedAutorotateToLandscapeRight = false;
            PlayerSettings.SetScriptingBackend(android, ScriptingImplementation.IL2CPP);
            PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64;
            PlayerSettings.colorSpace = ColorSpace.Linear;
        }

        /// <summary>El juego usa la entrada clásica (toques y mouse): deja "Active Input Handling" en "Both".</summary>
        static void SetupInputHandling()
        {
            var assets = AssetDatabase.LoadAllAssetsAtPath("ProjectSettings/ProjectSettings.asset");
            if (assets == null || assets.Length == 0) throw new Exception("No se pudo abrir ProjectSettings.asset");
            var so = new SerializedObject(assets[0]);
            var prop = so.FindProperty("activeInputHandler");
            if (prop == null) throw new Exception("No se encontró la opción de entrada");
            if (prop.intValue == 1)
            {
                prop.intValue = 2; // 0 = clásico, 1 = Input System, 2 = ambos
                so.ApplyModifiedProperties();
                Debug.LogWarning("[Dungeon Hell] Se cambió la entrada a 'Both'. Unity pedirá reiniciar el editor: acepta.");
            }
        }

        static void CreateScene()
        {
            if (!File.Exists(ScenePath))
            {
                var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
                var camGo = new GameObject("Main Camera");
                camGo.tag = "MainCamera";
                var cam = camGo.AddComponent<Camera>();
                camGo.AddComponent<AudioListener>();
                cam.transform.position = new Vector3(0, 9, -6);
                cam.transform.LookAt(Vector3.zero);
                var light = new GameObject("Luz").AddComponent<Light>();
                light.type = LightType.Directional;
                light.transform.rotation = Quaternion.Euler(55f, -30f, 0f);
                light.color = new Color(1f, 0.86f, 0.72f);
                light.intensity = 0.9f;
                light.shadows = LightShadows.Soft;
                new GameObject("GameApp").AddComponent<DungeonHell.App.GameApp>();
                EditorSceneManager.SaveScene(scene, ScenePath);
            }
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
            EditorSceneManager.OpenScene(ScenePath);
        }

        static void SwitchToAndroid()
        {
            if (EditorUserBuildSettings.activeBuildTarget != BuildTarget.Android)
                EditorUserBuildSettings.SwitchActiveBuildTarget(BuildTargetGroup.Android, BuildTarget.Android);
        }

        [MenuItem("Dungeon Hell/Compilar APK", priority = 2)]
        public static void BuildApk()
        {
            if (!File.Exists(ScenePath)) Configure();
            EditorUserBuildSettings.buildAppBundle = false;
            Directory.CreateDirectory("Builds");
            var options = new BuildPlayerOptions
            {
                scenes = new[] { ScenePath },
                locationPathName = ApkPath,
                target = BuildTarget.Android,
                options = BuildOptions.None,
            };
            var report = BuildPipeline.BuildPlayer(options);
            if (report.summary.result == UnityEditor.Build.Reporting.BuildResult.Succeeded)
            {
                Debug.Log($"[Dungeon Hell] APK listo: {Path.GetFullPath(ApkPath)} ({report.summary.totalSize / (1024UL * 1024UL)} MB)");
                EditorUtility.RevealInFinder(ApkPath);
            }
            else Debug.LogError("[Dungeon Hell] La compilación falló: revisa los errores rojos de la consola.");
        }

        [MenuItem("Dungeon Hell/Borrar progreso guardado", priority = 20)]
        public static void ResetSave()
        {
            string path = Path.Combine(Application.persistentDataPath, "perfil.json");
            if (File.Exists(path)) File.Delete(path);
            Debug.Log("[Dungeon Hell] Progreso borrado.");
        }
    }
}
