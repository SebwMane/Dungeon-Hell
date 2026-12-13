using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Animations;
using UnityEngine;
using UnityEngine.Rendering;

namespace DungeonHell.EditorTools
{
    /// <summary>
    /// Convierte los modelos de Assets/DungeonHell/Models/&lt;id&gt;/ en prefabs listos para el juego
    /// (Resources/Units/&lt;id&gt;.prefab). Cada carpeta lleva:
    ///   &lt;id&gt;.fbx            malla con rig (Humanoid)
    ///   &lt;id&gt;@&lt;clip&gt;.fbx     animaciones: idle, walk, run, shoot, attack, hit, die (todas opcionales)
    ///   &lt;id&gt;_color.png, &lt;id&gt;_normal.png, &lt;id&gt;_mask.png (R = metálico, A = suavidad)
    ///   Otras mallas del FBX (por ejemplo "arco") usan &lt;malla&gt;_color.png etc. si existen.
    /// Se puede volver a correr cuantas veces haga falta.
    /// </summary>
    public static class ModelSetup
    {
        const string Root = "Assets/DungeonHell";
        const string ModelsDir = Root + "/Models";
        const string UnitsDir = Root + "/Resources/Units";

        /// <summary>Altura en el tablero (metros de Unity). El pasillo mide 4,6 de ancho.</summary>
        static readonly Dictionary<string, float> Heights = new Dictionary<string, float>
        {
            { "heroe", 1.0f },
        };

        /// <summary>Partes de un clip que se usan como clip aparte: archivo, nombre nuevo, cuadros, bucle.</summary>
        static readonly (string source, string name, int first, int last, bool loop)[] SubClips =
        {
            // Del tiro con arco de 5 s nos quedamos con el arco tensado, en bucle, para mientras dispara.
            ("shoot", "aim", 75, 120, true),
        };

        static readonly HashSet<string> Looping = new HashSet<string> { "idle", "walk", "run", "aim" };

        [MenuItem("Dungeon Hell/Preparar modelos 3D")]
        public static void Menu()
        {
            var log = new System.Text.StringBuilder();
            int n = SetupAll(log);
            Debug.Log("[Dungeon Hell] Modelos:\n" + log);
            EditorUtility.DisplayDialog("Dungeon Hell", n == 0 ? "No hay modelos en " + ModelsDir : log.ToString(), "OK");
        }

        /// <summary>Prepara todos los modelos. Devuelve cuántos encontró.</summary>
        public static int SetupAll(System.Text.StringBuilder log)
        {
            if (!AssetDatabase.IsValidFolder(ModelsDir)) return 0;
            int n = 0;
            foreach (var dir in AssetDatabase.GetSubFolders(ModelsDir))
            {
                string id = Path.GetFileName(dir);
                if (!File.Exists(dir + "/" + id + ".fbx")) continue;
                n++;
                try { SetupOne(id, dir); log.AppendLine("✔ " + id); }
                catch (Exception e) { log.AppendLine("✘ " + id + ": " + e.Message); Debug.LogException(e); }
            }
            AssetDatabase.SaveAssets();
            return n;
        }

        static void SetupOne(string id, string dir)
        {
            // 1. Malla con rig humanoide.
            string modelPath = dir + "/" + id + ".fbx";
            var mi = (ModelImporter)AssetImporter.GetAtPath(modelPath);
            mi.animationType = ModelImporterAnimationType.Human;
            mi.avatarSetup = ModelImporterAvatarSetup.CreateFromThisModel;
            mi.importAnimation = false;
            mi.materialImportMode = ModelImporterMaterialImportMode.None;
            mi.SaveAndReimport();
            var avatar = AssetDatabase.LoadAllAssetsAtPath(modelPath).OfType<Avatar>().FirstOrDefault();
            if (avatar == null || !avatar.isValid || !avatar.isHuman)
                throw new Exception("el rig no se pudo leer como Humanoid. Abre " + modelPath + " > Rig > Configure.");

            // 2. Animaciones con el avatar de la malla, sin desplazar al personaje (el juego lo mueve).
            var clips = new Dictionary<string, AnimationClip>();
            foreach (var path in Directory.GetFiles(dir, id + "@*.fbx").Select(p => p.Replace('\\', '/')))
            {
                string clip = Path.GetFileNameWithoutExtension(path).Substring(id.Length + 1).ToLowerInvariant();
                var ai = (ModelImporter)AssetImporter.GetAtPath(path);
                ai.animationType = ModelImporterAnimationType.Human;
                ai.avatarSetup = ModelImporterAvatarSetup.CopyFromOther;
                ai.sourceAvatar = avatar;
                ai.importAnimation = true;
                ai.materialImportMode = ModelImporterMaterialImportMode.None;
                var take = ai.defaultClipAnimations.FirstOrDefault();
                if (take == null) { ai.SaveAndReimport(); continue; }
                var list = new List<ModelImporterClipAnimation> { MakeClip(take, clip, take.firstFrame, take.lastFrame) };
                foreach (var s in SubClips.Where(s => s.source == clip))
                    list.Add(MakeClip(take, s.name, s.first, Mathf.Min(s.last, take.lastFrame)));
                ai.clipAnimations = list.ToArray();
                ai.SaveAndReimport();
                foreach (var c in AssetDatabase.LoadAllAssetsAtPath(path).OfType<AnimationClip>())
                    if (!c.name.StartsWith("__preview__")) clips[c.name] = c;
            }

            // 3. Texturas y material.
            var mat = MakeMaterial(id, dir);

            // 4. Animator.
            var controller = MakeController(id, dir, clips);

            // 5. Prefab en Resources/Units.
            MakePrefab(id, dir, modelPath, mat, controller);
        }

        static ModelImporterClipAnimation MakeClip(ModelImporterClipAnimation take, string name, float first, float last)
        {
            return new ModelImporterClipAnimation
            {
                takeName = take.takeName,
                name = name,
                firstFrame = first,
                lastFrame = last,
                loopTime = Looping.Contains(name),
                loopPose = Looping.Contains(name),
                lockRootRotation = true,
                lockRootHeightY = true,
                lockRootPositionXZ = true,
                keepOriginalOrientation = true,
                keepOriginalPositionY = true,
                keepOriginalPositionXZ = true,
            };
        }

        static Texture2D Tex(string path, bool normal, bool srgb)
        {
            var ti = AssetImporter.GetAtPath(path) as TextureImporter;
            if (ti == null) return null;
            ti.textureType = normal ? TextureImporterType.NormalMap : TextureImporterType.Default;
            ti.sRGBTexture = srgb;
            ti.maxTextureSize = 1024;
            ti.mipmapEnabled = true;
            ti.SaveAndReimport();
            return AssetDatabase.LoadAssetAtPath<Texture2D>(path);
        }

        static Material MakeMaterial(string id, string dir)
        {
            var color = Tex(dir + "/" + id + "_color.png", false, true);
            var normal = Tex(dir + "/" + id + "_normal.png", true, false);
            var mask = Tex(dir + "/" + id + "_mask.png", false, false);

            bool urp = GraphicsSettings.defaultRenderPipeline != null;
            var shader = Shader.Find(urp ? "Universal Render Pipeline/Lit" : "Standard");
            string path = dir + "/" + id + ".mat";
            var m = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (m == null) { m = new Material(shader); AssetDatabase.CreateAsset(m, path); }
            else m.shader = shader;

            void SetTex(string prop, Texture t) { if (t != null && m.HasProperty(prop)) m.SetTexture(prop, t); }
            void SetF(string prop, float v) { if (m.HasProperty(prop)) m.SetFloat(prop, v); }
            SetTex("_BaseMap", color); SetTex("_MainTex", color);
            if (m.HasProperty("_BaseColor")) m.SetColor("_BaseColor", Color.white);
            if (m.HasProperty("_Color")) m.SetColor("_Color", Color.white);
            if (normal != null) { SetTex("_BumpMap", normal); m.EnableKeyword("_NORMALMAP"); }
            if (mask != null)
            {
                SetTex("_MetallicGlossMap", mask);
                m.EnableKeyword(urp ? "_METALLICSPECGLOSSMAP" : "_METALLICGLOSSMAP");
                SetF("_Smoothness", 1f); SetF("_GlossMapScale", 1f);
            }
            else { SetF("_Smoothness", 0.3f); SetF("_Glossiness", 0.3f); }
            EditorUtility.SetDirty(m);
            return m;
        }

        static AnimatorController MakeController(string id, string dir, Dictionary<string, AnimationClip> clips)
        {
            string path = dir + "/" + id + ".controller";
            AssetDatabase.DeleteAsset(path);
            var ac = AnimatorController.CreateAnimatorControllerAtPath(path);
            ac.AddParameter("Speed", AnimatorControllerParameterType.Float);
            var sm = ac.layers[0].stateMachine;

            // Quieto / caminar / correr según la velocidad en el tablero (m/s de Unity).
            var moveState = ac.CreateBlendTreeInController("Mover", out var tree, 0);
            tree.blendType = BlendTreeType.Simple1D;
            tree.blendParameter = "Speed";
            tree.useAutomaticThresholds = false;
            if (clips.TryGetValue("idle", out var idle)) tree.AddChild(idle, 0f);
            if (clips.TryGetValue("walk", out var walk)) tree.AddChild(walk, 0.6f);
            if (clips.TryGetValue("run", out var run)) tree.AddChild(run, 2.0f);
            sm.defaultState = moveState;

            if (clips.TryGetValue("aim", out var aim))
            {
                ac.AddParameter("Shooting", AnimatorControllerParameterType.Bool);
                var s = sm.AddState("Apuntar");
                s.motion = aim;
                var t = moveState.AddTransition(s);
                t.hasExitTime = false; t.duration = 0.12f;
                t.AddCondition(AnimatorConditionMode.If, 0, "Shooting");
                var back = s.AddTransition(moveState);
                back.hasExitTime = false; back.duration = 0.2f;
                back.AddCondition(AnimatorConditionMode.IfNot, 0, "Shooting");
            }

            void OneShot(string clip, string trigger, float speed, bool returns)
            {
                if (!clips.TryGetValue(clip, out var c)) return;
                ac.AddParameter(trigger, AnimatorControllerParameterType.Trigger);
                var s = sm.AddState(trigger);
                s.motion = c; s.speed = speed;
                var t = sm.AddAnyStateTransition(s);
                t.hasExitTime = false; t.duration = 0.08f; t.canTransitionToSelf = false;
                t.AddCondition(AnimatorConditionMode.If, 0, trigger);
                if (returns)
                {
                    var back = s.AddTransition(moveState);
                    back.hasExitTime = true; back.exitTime = 0.85f; back.duration = 0.15f;
                }
            }
            OneShot("attack", "Attack", 1f, true);
            OneShot("hit", "Hit", 1.6f, true);
            OneShot("die", "Die", 1f, false);
            EditorUtility.SetDirty(ac);
            return ac;
        }

        static void MakePrefab(string id, string dir, string modelPath, Material mat, AnimatorController controller)
        {
            var model = AssetDatabase.LoadAssetAtPath<GameObject>(modelPath);
            var root = new GameObject(id);
            var inst = (GameObject)PrefabUtility.InstantiatePrefab(model);
            inst.transform.SetParent(root.transform, false);

            foreach (var r in inst.GetComponentsInChildren<Renderer>())
            {
                // Una malla con texturas propias (el arco) lleva su material; el resto usa el del personaje.
                var own = File.Exists(dir + "/" + r.name + "_color.png") ? MakeMaterial(r.name, dir) : mat;
                r.sharedMaterials = Enumerable.Repeat(own, Mathf.Max(1, r.sharedMaterials.Length)).ToArray();
                r.shadowCastingMode = ShadowCastingMode.On;
                if (r is SkinnedMeshRenderer smr) smr.updateWhenOffscreen = false;
            }

            var anim = inst.GetComponent<Animator>();
            if (anim == null) anim = inst.AddComponent<Animator>();
            anim.runtimeAnimatorController = controller;
            anim.applyRootMotion = false;
            anim.cullingMode = AnimatorCullingMode.AlwaysAnimate;

            // Escala a la altura del tablero y pies en el suelo.
            float target = Heights.TryGetValue(id, out var h) ? h : 1.0f;
            var b = Bounds(inst);
            if (b.size.y > 0.001f)
            {
                inst.transform.localScale *= target / b.size.y;
                b = Bounds(inst);
                inst.transform.localPosition -= new Vector3(0, b.min.y, 0);
            }

            if (!AssetDatabase.IsValidFolder(UnitsDir)) AssetDatabase.CreateFolder(Root + "/Resources", "Units");
            PrefabUtility.SaveAsPrefabAsset(root, UnitsDir + "/" + id + ".prefab");
            UnityEngine.Object.DestroyImmediate(root);
        }

        static Bounds Bounds(GameObject go)
        {
            var rs = go.GetComponentsInChildren<Renderer>();
            if (rs.Length == 0) return new Bounds(go.transform.position, Vector3.zero);
            var b = rs[0].bounds;
            foreach (var r in rs) b.Encapsulate(r.bounds);
            return b;
        }
    }
}
