using DungeonHell.Data;
using DungeonHell.Simulation;
using UnityEngine;

namespace DungeonHell.View
{
    /// <summary>
    /// Figura de una unidad en el tablero. Si existe Resources/Units/&lt;id&gt;.prefab usa ese modelo
    /// (con Animator opcional: parámetro float "Speed" y triggers "Attack", "Hit", "Die");
    /// si no, arma una figura de prueba con base de color del elemento.
    /// </summary>
    public class UnitView : MonoBehaviour
    {
        public string unitId;
        Animator animator;
        bool hasSpeed, hasAttack, hasHit, hasDie, hasShooting;
        float prevFlash, hitT;
        Renderer[] renderers;
        Material[] mats;
        Color[] baseColors;
        Transform model;
        Transform hpFill, hpBack;
        float targetYaw;
        Vector3 lastPos;
        bool dying;
        float dieT;
        float attackT;

        public static UnitView Create(string id, float gameRadius, Element element, bool isBoss, Transform parent)
        {
            var go = new GameObject("Unit_" + id);
            go.transform.SetParent(parent, false);
            var v = go.AddComponent<UnitView>();
            v.unitId = id;
            v.Build(gameRadius, element, isBoss);
            return v;
        }

        void Build(float gameRadius, Element element, bool isBoss)
        {
            float r = Coords.Size(gameRadius);
            var elemColor = Coords.Hex(Elements.Info[element].color);

            // Base redonda tipo ficha de carta: anillo del color del elemento.
            var disc = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            Destroy(disc.GetComponent<Collider>());
            disc.name = "Base";
            disc.transform.SetParent(transform, false);
            disc.transform.localScale = new Vector3(r * 2.3f, 0.01f, r * 2.3f);
            disc.transform.localPosition = new Vector3(0, 0.01f, 0);
            disc.GetComponent<Renderer>().sharedMaterial = Mats.Unlit(new Color(elemColor.r, elemColor.g, elemColor.b) * 0.8f);

            var prefab = Resources.Load<GameObject>("Units/" + unitId);
            if (prefab != null)
            {
                model = Instantiate(prefab, transform).transform;
                model.localPosition = Vector3.zero;
                animator = model.GetComponentInChildren<Animator>();
                if (animator != null)
                {
                    foreach (var p in animator.parameters)
                    {
                        if (p.name == "Speed") hasSpeed = true;
                        if (p.name == "Attack") hasAttack = true;
                        if (p.name == "Hit") hasHit = true;
                        if (p.name == "Die") hasDie = true;
                        if (p.name == "Shooting") hasShooting = true;
                    }
                }
            }
            else
            {
                model = BuildPlaceholder(r, elemColor, isBoss).transform;
            }

            renderers = model.GetComponentsInChildren<Renderer>();
            mats = new Material[renderers.Length];
            baseColors = new Color[renderers.Length];
            for (int i = 0; i < renderers.Length; i++)
            {
                mats[i] = renderers[i].material; // copia propia para poder destellar
                baseColors[i] = mats[i].HasProperty("_BaseColor") ? mats[i].GetColor("_BaseColor") : mats[i].HasProperty("_Color") ? mats[i].color : Color.white;
            }

            // Barra de vida sobre la cabeza.
            float barW = Mathf.Max(0.35f, r * 2f);
            float headY = isBoss ? r * 3.2f : Mathf.Max(0.9f, r * 4.2f);
            if (prefab != null && renderers.Length > 0)
            {
                // Con modelo real, la barra va justo sobre la cabeza.
                var bounds = renderers[0].bounds;
                foreach (var rr in renderers) bounds.Encapsulate(rr.bounds);
                headY = bounds.max.y - transform.position.y + 0.15f;
            }
            hpBack = MakeBar("HpBack", new Color(0.1f, 0.05f, 0.08f), barW, headY, 0f);
            hpFill = MakeBar("HpFill", isBoss ? new Color(0.85f, 0.25f, 0.3f) : new Color(0.9f, 0.3f, 0.3f), barW, headY, -0.002f);
            lastPos = transform.position;
        }

        GameObject BuildPlaceholder(float r, Color elemColor, bool isBoss)
        {
            var root = new GameObject("Figura");
            root.transform.SetParent(transform, false);
            float h = isBoss ? r * 2.6f : Mathf.Max(0.55f, r * 3.2f);

            var body = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            Destroy(body.GetComponent<Collider>());
            body.transform.SetParent(root.transform, false);
            body.transform.localScale = new Vector3(r * 1.5f, h * 0.5f, r * 1.5f);
            body.transform.localPosition = new Vector3(0, h * 0.5f, 0);
            body.GetComponent<Renderer>().sharedMaterial = Mats.Lit(Color.Lerp(elemColor, new Color(0.2f, 0.18f, 0.22f), 0.45f));

            var head = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            Destroy(head.GetComponent<Collider>());
            head.transform.SetParent(root.transform, false);
            float hs = r * 1.1f;
            head.transform.localScale = Vector3.one * hs;
            head.transform.localPosition = new Vector3(0, h + hs * 0.25f, 0);
            head.GetComponent<Renderer>().sharedMaterial = Mats.Lit(elemColor);

            // Nariz/arma: indica hacia dónde mira.
            var nose = GameObject.CreatePrimitive(PrimitiveType.Cube);
            Destroy(nose.GetComponent<Collider>());
            nose.transform.SetParent(root.transform, false);
            nose.transform.localScale = new Vector3(r * 0.3f, r * 0.3f, r * 0.9f);
            nose.transform.localPosition = new Vector3(0, h * 0.65f, r * 0.8f);
            nose.GetComponent<Renderer>().sharedMaterial = Mats.Lit(new Color(0.85f, 0.7f, 0.35f));
            return root;
        }

        Transform MakeBar(string name, Color c, float w, float y, float zOff)
        {
            var q = GameObject.CreatePrimitive(PrimitiveType.Quad);
            Destroy(q.GetComponent<Collider>());
            q.name = name;
            q.transform.SetParent(transform, false);
            q.transform.localPosition = new Vector3(0, y, zOff);
            q.transform.localScale = new Vector3(w, 0.06f, 1);
            q.GetComponent<Renderer>().sharedMaterial = Mats.Unlit(c);
            return q.transform;
        }

        /// <summary>Copia el estado de la simulación. Llamar cada cuadro.</summary>
        public void Sync(Body b, float flash, bool attacking, Camera cam, bool showBar = true)
        {
            if (dying) return;
            var pos = Coords.ToWorld(b.x, b.y);
            transform.position = Vector3.Lerp(transform.position, pos, 0.6f);
            Vector3 delta = transform.position - lastPos;
            float speed = delta.magnitude / Mathf.Max(Time.deltaTime, 0.0001f);
            if (delta.sqrMagnitude > 0.00002f) targetYaw = Mathf.Atan2(delta.x, delta.z) * Mathf.Rad2Deg;
            lastPos = transform.position;
            model.localRotation = Quaternion.Slerp(model.localRotation, Quaternion.Euler(0, targetYaw, 0), 0.25f);
            if (hasSpeed) animator.SetFloat("Speed", speed, 0.12f, Time.deltaTime);
            attackT -= Time.deltaTime;
            if (hasShooting) animator.SetBool("Shooting", attacking);
            else if (attacking && hasAttack && attackT <= 0) { animator.SetTrigger("Attack"); attackT = 0.8f; }
            // Retroceso al recibir daño (como mucho uno cada 0,7 s para que no tartamudee).
            hitT -= Time.deltaTime;
            if (hasHit && flash > 0 && prevFlash <= 0 && hitT <= 0) { animator.SetTrigger("Hit"); hitT = 0.7f; }
            prevFlash = flash;

            float frac = b.maxHp > 0 ? Mathf.Clamp01(b.hp / b.maxHp) : 1;
            bool bar = showBar && frac < 0.999f;
            hpBack.gameObject.SetActive(bar);
            hpFill.gameObject.SetActive(bar);
            if (bar)
            {
                var s = hpBack.localScale;
                hpFill.localScale = new Vector3(s.x * frac, s.y, 1);
                hpFill.localPosition = new Vector3(-s.x * (1 - frac) * 0.5f, hpBack.localPosition.y, hpFill.localPosition.z);
                if (cam != null)
                {
                    hpBack.rotation = cam.transform.rotation;
                    hpFill.rotation = cam.transform.rotation;
                }
            }
            SetFlash(flash > 0 ? 1 : 0);
        }

        public void FaceAngle(float gameAngle)
        {
            // Ángulo del juego (x derecha, y abajo) a giro en Unity (x derecha, z adelante = -y).
            targetYaw = Mathf.Atan2(Mathf.Cos(gameAngle), -Mathf.Sin(gameAngle)) * Mathf.Rad2Deg;
        }

        public void PlayAttack() { if (hasAttack) animator.SetTrigger("Attack"); }
        public void PlayHit() { if (hasHit) animator.SetTrigger("Hit"); }

        void SetFlash(float k)
        {
            for (int i = 0; i < mats.Length; i++)
            {
                if (mats[i] == null) continue;
                // Los modelos con textura ya tienen color base blanco: ahí el destello va hacia rojo.
                var to = baseColors[i].grayscale > 0.95f ? new Color(1f, 0.35f, 0.35f) : Color.white;
                Mats.SetColor(mats[i], Color.Lerp(baseColors[i], to, k * 0.7f));
            }
        }

        /// <summary>Animación de muerte y luego se destruye sola.</summary>
        public void Die()
        {
            if (dying) return;
            dying = true;
            if (hasDie) animator.SetTrigger("Die");
            hpBack.gameObject.SetActive(false);
            hpFill.gameObject.SetActive(false);
        }

        void Update()
        {
            if (!dying) return;
            dieT += Time.deltaTime;
            if (!hasDie) transform.localScale = Vector3.one * Mathf.Max(0, 1 - dieT * 3f);
            if (dieT > (hasDie ? 1.5f : 0.35f)) Destroy(gameObject);
        }
    }
}
