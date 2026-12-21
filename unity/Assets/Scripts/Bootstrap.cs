using System;
using System.Collections.Generic;
using UnityEngine;

namespace StarBattle
{
    /// <summary>
    /// Builds the whole game procedurally at startup: cameras, course
    /// geometry, entity sprites, HUD/menu/touch UI (IMGUI) and sound.
    /// The scene only needs this component; no prefabs required.
    /// Simulation runs at a fixed 120 Hz, rendering interpolates by frame.
    /// </summary>
    public class Bootstrap : MonoBehaviour
    {
        const float Px = 0.01f; // pixels -> Unity units

        Match match;
        MatchOptions options = new MatchOptions();
        bool inMenu = true;
        bool paused;
        float accumulator;
        Camera cam1, cam2;
        GameObject worldRoot;
        readonly Dictionary<string, GameObject> sprites = new Dictionary<string, GameObject>();
        readonly HashSet<string> usedThisFrame = new HashSet<string>();
        readonly PlayerInput[] touch = new PlayerInput[2];
        AudioSource audioSource;
        readonly Dictionary<string, AudioClip> clips = new Dictionary<string, AudioClip>();
        string builtCourseId;
        float syncViewW;
        Player[] syncCameras;
        float minimapW, minimapY, minimapStripH;
        int builtRound = -1;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void AutoStart()
        {
            if (FindFirstObjectByType<Bootstrap>() == null)
            {
                var go = new GameObject("StarBattle");
                go.AddComponent<Bootstrap>();
            }
        }

        void Awake()
        {
            Application.targetFrameRate = 120;
            Screen.sleepTimeout = SleepTimeout.NeverSleep;
            match = new Match(options);
            cam1 = CreateCamera("Camera P1", 0);
            cam2 = CreateCamera("Camera P2", 1);
            worldRoot = new GameObject("World");
            audioSource = gameObject.AddComponent<AudioSource>();
            BuildClips();
            BuildCourseGeometry();
        }

        Camera CreateCamera(string name, int index)
        {
            var go = new GameObject(name);
            go.transform.SetParent(transform, false);
            var cam = go.AddComponent<Camera>();
            cam.orthographic = true;
            cam.orthographicSize = 3.6f;
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color(0.4f, 0.75f, 1f);
            cam.depth = index;
            if (index == 1) cam.enabled = false;
            return cam;
        }

        static Color Hex(string hex)
        {
            ColorUtility.TryParseHtmlString(hex, out var color);
            return color;
        }

        static Vector3 ToWorld(float x, float y, float z = 0) =>
            new Vector3(x * Px, (720f - y) * Px, z);

        // ---------- course geometry ----------
        void BuildCourseGeometry()
        {
            builtCourseId = match.Course.Id;
            builtRound = match.Round;
            foreach (Transform child in worldRoot.transform) Destroy(child.gameObject);
            var course = match.Course;
            var sky = Hex(course.SkyTop);
            cam1.backgroundColor = sky;
            cam2.backgroundColor = sky;

            // Hills (parallax-lite: static, behind everything)
            for (int i = -1; i < 10; i++)
            {
                var hill = CreateSprite($"hill{i}", "block", -10);
                hill.GetComponent<SpriteRenderer>().color = Hex(course.Hill);
                hill.transform.position = ToWorld(i * 520 + 200, 700, 5);
                hill.transform.localScale = new Vector3(5.4f, 2.6f, 1);
            }

            foreach (float offset in new[] { -course.Width, 0f, course.Width })
            {
                foreach (var seg in course.Terrain)
                {
                    if (seg.Pit)
                    {
                        if (seg.Lava)
                        {
                            var lava = CreateSprite($"lava{seg.X1}_{offset}", "block", -4);
                            lava.GetComponent<SpriteRenderer>().color = Hex("#ff7043");
                            lava.transform.position = ToWorld((seg.X1 + seg.X2) / 2 + offset, 712, 2);
                            lava.transform.localScale = new Vector3((seg.X2 - seg.X1) * Px, 0.9f, 1);
                        }
                        continue;
                    }
                    float midX = (seg.X1 + seg.X2) / 2 + offset;
                    float midY = (seg.Y1 + seg.Y2) / 2;
                    float length = Mathf.Sqrt(Mathf.Pow(seg.X2 - seg.X1, 2) + Mathf.Pow(seg.Y2 - seg.Y1, 2));
                    float angle = Mathf.Atan2(-(seg.Y2 - seg.Y1), seg.X2 - seg.X1) * Mathf.Rad2Deg;

                    var ground = CreateSprite($"ground{seg.X1}_{offset}", "block", -5);
                    ground.GetComponent<SpriteRenderer>().color = Hex(course.Ground);
                    ground.transform.position = ToWorld(midX, midY + 110, 3);
                    ground.transform.rotation = Quaternion.Euler(0, 0, angle);
                    ground.transform.localScale = new Vector3(length * Px, 2.4f, 1);

                    var top = CreateSprite($"top{seg.X1}_{offset}", "block", -4);
                    top.GetComponent<SpriteRenderer>().color = Hex(course.Top);
                    top.transform.position = ToWorld(midX, midY + 4, 2);
                    top.transform.rotation = Quaternion.Euler(0, 0, angle);
                    top.transform.localScale = new Vector3(length * Px, 0.34f, 1);
                }
                foreach (var platform in course.Platforms)
                {
                    var go = CreateSprite($"platform{platform.X}_{offset}", "block", -3);
                    go.GetComponent<SpriteRenderer>().color = Hex(course.Top);
                    go.transform.position = ToWorld(platform.X + platform.W / 2 + offset, platform.Y + platform.H / 2, 1);
                    go.transform.localScale = new Vector3(platform.W * Px, platform.H * Px, 1);
                }
            }
        }

        GameObject CreateSprite(string key, string art, int sortingOrder)
        {
            var go = new GameObject(key);
            go.transform.SetParent(worldRoot.transform, false);
            var renderer = go.AddComponent<SpriteRenderer>();
            renderer.sprite = PlaceholderArt.Get(art);
            renderer.sortingOrder = sortingOrder;
            return go;
        }

        GameObject SyncSprite(string key, string art, float x, float y, float w, float h,
                              int sortingOrder, bool flip = false, float rotation = 0, Color? tint = null)
        {
            usedThisFrame.Add(key);
            if (!sprites.TryGetValue(key, out var go) || go == null)
            {
                go = CreateSprite(key, art, sortingOrder);
                sprites[key] = go;
            }
            var renderer = go.GetComponent<SpriteRenderer>();
            renderer.sprite = PlaceholderArt.Get(art);
            renderer.sortingOrder = sortingOrder;
            renderer.flipX = flip;
            renderer.color = tint ?? Color.white;
            go.SetActive(true);
            go.transform.position = ToWorld(x, y, -sortingOrder * 0.1f);
            go.transform.rotation = Quaternion.Euler(0, 0, rotation);
            go.transform.localScale = new Vector3(w * Px * (flip ? 1 : 1), h * Px, 1);
            return go;
        }

        bool NearCamera(float x, float cameraX, float viewW) =>
            Mathf.Abs(match.WrappedDx(x, cameraX + viewW / 2)) < viewW / 2 + 160;

        void DrawWrapped(string key, string art, float x, float y, float w, float h,
                         int order, bool flip = false, float rotation = 0, Color? tint = null)
        {
            foreach (float offset in new[] { -match.Course.Width, 0f, match.Course.Width })
            {
                bool visible = false;
                foreach (var camPlayer in syncCameras)
                    if (NearCamera(x + offset, camPlayer.CameraX, syncViewW)) visible = true;
                if (visible)
                    SyncSprite(key + "_" + offset, art, x + offset, y, w, h, order, flip, rotation, tint);
            }
        }

        void SyncEntities()
        {
            usedThisFrame.Clear();
            syncViewW = options.LocalMode ? 1280f / 0.72f : 1280f;
            syncCameras = options.LocalMode ? match.Players : new[] { match.Players[0] };

            foreach (var solid in match.Solids)
            {
                string art = solid.Type == "pipe" ? "pipe"
                    : solid.Type == "question" ? (solid.Used ? "question-used" : "question")
                    : "brick";
                DrawWrapped($"solid{solid.X}_{solid.Y}", art,
                    solid.X + solid.W / 2, solid.Y + solid.H / 2, solid.W, solid.H, 0);
            }
            for (int i = 0; i < match.Coins.Count; i++)
            {
                var coin = match.Coins[i];
                if (coin.Taken) continue;
                float bob = Mathf.Sin(match.Elapsed * 3 + coin.X * 0.05f) * 3;
                float squeeze = Mathf.Abs(Mathf.Cos(match.Elapsed * 4 + coin.X * 0.02f)) * 0.55f + 0.45f;
                DrawWrapped($"coin{i}", "coin", coin.X, coin.Y + bob, 30 * squeeze, 30, 1);
            }
            if (match.StarActive)
            {
                float bob = Mathf.Sin(match.StarPulse * 4.2f) * 7;
                float scale = 68 + Mathf.Sin(match.StarPulse * 6) * 5;
                DrawWrapped("bigStar", "star", match.StarX, match.StarY + bob, scale, scale, 3,
                    rotation: Mathf.Sin(match.StarPulse * 2.4f) * 10);
            }
            for (int i = 0; i < match.LooseStars.Count; i++)
            {
                var loose = match.LooseStars[i];
                var tint = loose.Life < 1.6f && Mathf.FloorToInt(match.Elapsed * 8) % 2 == 0
                    ? new Color(1, 1, 1, 0.35f) : Color.white;
                DrawWrapped($"loose{i}", "star", loose.X, loose.Y, 50, 50, 3,
                    rotation: loose.Pulse * 170, tint: tint);
            }
            for (int i = 0; i < match.Powerups.Count; i++)
            {
                var power = match.Powerups[i];
                float scale = power.Type == "mega" ? 84 : power.Type == "mini" ? 38 : 54;
                DrawWrapped($"power{i}", "powerup-" + power.Type, power.X,
                    power.Y + Mathf.Sin(power.Pulse * 5) * 3, scale, scale, 2);
            }
            for (int i = 0; i < match.Enemies.Count; i++)
            {
                var e = match.Enemies[i];
                if (e.State == "dead") continue;
                string art = e.Type == "turtle"
                    ? (e.State == "walk" ? "turtle" : "shell")
                    : "walker";
                float squash = e.State == "walk" ? 1 + Mathf.Sin(e.AnimTime * 12) * 0.05f : 1;
                DrawWrapped($"enemy{i}", art, e.X + e.W / 2, e.Y + e.H / 2,
                    52 / squash, 52 * squash, 2, flip: e.Dir > 0,
                    rotation: e.State == "shellSlide" ? match.Elapsed * 540 : Mathf.Sin(e.AnimTime * 6) * 5);
            }
            for (int i = 0; i < match.Fireballs.Count; i++)
            {
                var f = match.Fireballs[i];
                DrawWrapped($"fire{i}", "fireball", f.X, f.Y, 30, 30, 3, rotation: match.Elapsed * 900);
            }
            foreach (var p in match.Players)
            {
                // shadow
                float groundY = Match.TerrainHeightAt(match.Course, p.CenterX);
                if (!float.IsPositiveInfinity(groundY))
                {
                    float height = Mathf.Clamp(groundY - (p.Y + p.H), 0, 420);
                    float t = 1 - height / 460f;
                    DrawWrapped($"shadow{p.Index}", "block", p.CenterX, groundY + 7,
                        (52 * t + 16) * (p.Form == "mega" ? 1.7f : 1), 8, -2,
                        tint: new Color(0.05f, 0.2f, 0.1f, 0.34f * t + 0.05f));
                }
                float formScale = p.Form == "mega" ? 1.78f : p.Form == "mini" ? 0.72f : p.Big ? 1.22f : 1f;
                float stretchY = 1, stretchX = 1;
                if (p.JumpTimer > 0) { stretchY = 1.16f; stretchX = 0.88f; }
                else if (p.LandTimer > 0) { float t = p.LandTimer / 0.18f; stretchY = 1 - 0.2f * t; stretchX = 1 + 0.16f * t; }
                float rotation = 0;
                if (p.FlipTimer > 0) rotation = -p.FlipDirection * (1 - p.FlipTimer / p.FlipDuration) * 360;
                else if (p.ShellDashTimer > 0) rotation = match.Elapsed * 720 * p.Facing;
                else if (p.LongJumping) rotation = -p.Facing * 68;
                else if (p.GroundPounding || p.PoundHover > 0) rotation = -p.Facing * 24;
                else rotation = -Mathf.Clamp(p.Vx * 0.00042f, -0.24f, 0.24f) * p.Facing * Mathf.Rad2Deg;
                if (p.Skidding) rotation = 20;
                float bob = p.Grounded && Mathf.Abs(p.Vx) > 30
                    ? -Mathf.Abs(Mathf.Sin(p.RunCycle)) * 3.4f * Mathf.Clamp(Mathf.Abs(p.Vx) / 460, 0, 1.35f)
                    : Mathf.Sin(p.AnimTime * 2.1f) * 1.1f;
                var tint = Color.white;
                if (p.InvulnTimer > 0 && Mathf.FloorToInt(match.Elapsed * 14) % 2 == 0)
                    tint = new Color(1, 1, 1, 0.45f);
                if (p.InvincibleTimer > 0)
                {
                    var colors = new[] { Hex("#ffd83d"), Hex("#ff6b9d"), Hex("#6be0ff"), Hex("#8dff6b") };
                    tint = colors[Mathf.FloorToInt(match.Elapsed * 10) % 4];
                }
                string art = (p.Index == 0 ? "hero1" : "hero2") + (p.Fire ? "-fire" : "");
                DrawWrapped($"player{p.Index}", art, p.CenterX, p.CenterY + bob,
                    76 * formScale * stretchX, 76 * formScale * stretchY, 4,
                    flip: p.Facing < 0, rotation: rotation, tint: tint);
            }

            var stale = new List<string>();
            foreach (var pair in sprites)
            {
                if (!usedThisFrame.Contains(pair.Key))
                {
                    if (pair.Value != null) pair.Value.SetActive(false);
                    stale.Add(pair.Key);
                }
            }
        }

        // ---------- audio (synthesized placeholders) ----------
        void BuildClips()
        {
            Tone("jump", 420, 780, 0.12f);
            Tone("doubleJump", 520, 940, 0.13f);
            Tone("tripleJump", 620, 1280, 0.18f);
            Tone("coin", 1568, 2093, 0.08f);
            Tone("stomp", 220, 90, 0.14f);
            Tone("groundPound", 140, 55, 0.22f);
            Tone("starSpawn", 1319, 1760, 0.14f);
            Tone("starCollect", 988, 1568, 0.14f);
            Tone("powerup", 659, 1319, 0.16f);
            Tone("fireball", 880, 440, 0.1f);
            Tone("hurt", 392, 196, 0.16f);
            Tone("kick", 520, 880, 0.1f);
            Tone("countdown", 587, 587, 0.1f);
            Tone("go", 1047, 1047, 0.22f);
            Tone("matchPoint", 784, 1175, 0.18f);
            Tone("roundWin", 523, 1047, 0.4f);
            Tone("matchWin", 523, 1319, 0.55f);
        }

        void Tone(string name, float from, float to, float duration)
        {
            int rate = 44100;
            int samples = Mathf.CeilToInt(rate * duration);
            var data = new float[samples];
            float phase = 0;
            for (int i = 0; i < samples; i++)
            {
                float t = (float)i / samples;
                float freq = from + (to - from) * t;
                phase += 2 * Mathf.PI * freq / rate;
                data[i] = Mathf.Sin(phase) * 0.35f * (1 - t);
            }
            var clip = AudioClip.Create(name, samples, 1, rate, false);
            clip.SetData(data, 0);
            clips[name] = clip;
        }

        void DrainEvents()
        {
            foreach (var e in match.Events)
            {
                if (clips.TryGetValue(e, out var clip)) audioSource.PlayOneShot(clip);
#if UNITY_ANDROID || UNITY_IOS
                if (e == "stomp" || e == "groundPound" || e == "hurt") Handheld.Vibrate();
#endif
            }
            match.Events.Clear();
        }

        // ---------- input ----------
        PlayerInput ReadKeyboard(int index)
        {
            var input = new PlayerInput();
            if (index == 0)
            {
                input.Left = Input.GetKey(KeyCode.A);
                input.Right = Input.GetKey(KeyCode.D);
                input.Jump = Input.GetKey(KeyCode.W);
                input.Sneak = Input.GetKey(KeyCode.S);
                input.Run = Input.GetKey(KeyCode.LeftShift);
                input.Action = Input.GetKey(KeyCode.F);
                input.Item = Input.GetKey(KeyCode.G);
                input.JumpPressed = Input.GetKeyDown(KeyCode.W);
                input.ActionPressed = Input.GetKeyDown(KeyCode.F);
                input.ItemPressed = Input.GetKeyDown(KeyCode.G);
            }
            else
            {
                input.Left = Input.GetKey(KeyCode.LeftArrow);
                input.Right = Input.GetKey(KeyCode.RightArrow);
                input.Jump = Input.GetKey(KeyCode.UpArrow);
                input.Sneak = Input.GetKey(KeyCode.DownArrow);
                input.Run = Input.GetKey(KeyCode.RightShift);
                input.Action = Input.GetKey(KeyCode.L);
                input.Item = Input.GetKey(KeyCode.K);
                input.JumpPressed = Input.GetKeyDown(KeyCode.UpArrow);
                input.ActionPressed = Input.GetKeyDown(KeyCode.L);
                input.ItemPressed = Input.GetKeyDown(KeyCode.K);
            }
            var t = touch[index];
            input.Left |= t.Left; input.Right |= t.Right; input.Jump |= t.Jump;
            input.Sneak |= t.Sneak; input.Run |= t.Run; input.Action |= t.Action; input.Item |= t.Item;
            input.JumpPressed |= t.JumpPressed; input.ActionPressed |= t.ActionPressed; input.ItemPressed |= t.ItemPressed;
            return input;
        }

        void StartMatch(bool local)
        {
            options.LocalMode = local;
            match = new Match(options);
            inMenu = false;
            paused = false;
            sprites.Clear();
            BuildCourseGeometry();
        }

        void Update()
        {
            if (Input.GetKeyDown(KeyCode.P) || Input.GetKeyDown(KeyCode.Escape)) paused = !paused;
            if (Input.GetKeyDown(KeyCode.R) && !inMenu) StartMatch(options.LocalMode);

            if (!inMenu && !paused)
            {
                if (match.HitstopTimer > 0 && match.State == "playing")
                {
                    match.HitstopTimer -= Time.deltaTime;
                }
                else
                {
                    accumulator += Mathf.Min(Time.deltaTime, 0.05f);
                    const float step = 1f / 120f;
                    int guard = 0;
                    var inputs = new[] { ReadKeyboard(0), ReadKeyboard(1) };
                    while (accumulator >= step && guard++ < 8)
                    {
                        match.Update(inputs, step);
                        inputs[0].JumpPressed = inputs[0].ActionPressed = inputs[0].ItemPressed = false;
                        inputs[1].JumpPressed = inputs[1].ActionPressed = inputs[1].ItemPressed = false;
                        touch[0].JumpPressed = touch[0].ActionPressed = touch[0].ItemPressed = false;
                        touch[1].JumpPressed = touch[1].ActionPressed = touch[1].ItemPressed = false;
                        accumulator -= step;
                    }
                    if (guard >= 8) accumulator = 0;
                }
                DrainEvents();
                if (match.Course.Id != builtCourseId || match.Round != builtRound)
                {
                    sprites.Clear();
                    BuildCourseGeometry();
                }
                if (match.State == "matchEnd") inMenu = true;
            }

            SyncEntities();
            UpdateCameras();
        }

        void UpdateCameras()
        {
            float shakeX = match.ShakeTimer > 0 ? UnityEngine.Random.Range(-7f, 7f) : 0;
            float shakeY = match.ShakeTimer > 0 ? UnityEngine.Random.Range(-5f, 5f) : 0;
            if (options.LocalMode)
            {
                cam2.enabled = true;
                cam1.rect = new Rect(0, 0.5f, 1, 0.5f);
                cam2.rect = new Rect(0, 0, 1, 0.5f);
                cam1.orthographicSize = 2.5f;
                cam2.orthographicSize = 2.5f;
                PositionCamera(cam1, match.Players[0], 1280f / 0.72f, shakeX, shakeY);
                PositionCamera(cam2, match.Players[1], 1280f / 0.72f, shakeX, shakeY);
            }
            else
            {
                cam2.enabled = false;
                cam1.rect = new Rect(0, 0, 1, 1);
                cam1.orthographicSize = 3.6f;
                PositionCamera(cam1, match.Players[0], 1280f, shakeX, shakeY);
            }
        }

        void PositionCamera(Camera cam, Player p, float viewW, float shakeX, float shakeY)
        {
            float centerX = p.CameraX + viewW / 2 + shakeX;
            float centerY = p.CameraY + 360 + shakeY;
            cam.transform.position = new Vector3(centerX * Px, (720f - centerY) * Px, -10);
        }

        // ---------- IMGUI: menu, HUD, minimap, touch ----------
        void OnGUI()
        {
            float w = Screen.width, h = Screen.height;
            var big = new GUIStyle(GUI.skin.label)
            {
                fontSize = Mathf.RoundToInt(h * 0.045f), fontStyle = FontStyle.Bold,
                alignment = TextAnchor.MiddleCenter
            };
            var normal = new GUIStyle(GUI.skin.label)
            {
                fontSize = Mathf.RoundToInt(h * 0.026f), fontStyle = FontStyle.Bold,
                alignment = TextAnchor.MiddleCenter
            };
            var button = new GUIStyle(GUI.skin.button)
            {
                fontSize = Mathf.RoundToInt(h * 0.03f), fontStyle = FontStyle.Bold
            };

            if (inMenu)
            {
                GUI.Box(new Rect(w * 0.22f, h * 0.08f, w * 0.56f, h * 0.84f), "");
                GUI.Label(new Rect(w * 0.25f, h * 0.1f, w * 0.5f, h * 0.1f), "★ STAR BATTLE", big);
                if (match.State == "matchEnd" && match.MatchWinner != null)
                {
                    string winner = match.MatchWinner.Index == 0 ? "Spieler 1"
                        : options.LocalMode ? "Spieler 2" : "CPU";
                    GUI.Label(new Rect(w * 0.25f, h * 0.2f, w * 0.5f, h * 0.06f),
                        $"{winner} gewinnt das Match! 🏆", normal);
                }
                float y = h * 0.3f;
                float bw = w * 0.24f, bh = h * 0.07f;
                string courseName = options.CourseId == "random" ? "Zufällig" : CourseData.Get(options.CourseId).Name;
                if (GUI.Button(new Rect(w * 0.27f, y, bw, bh), $"Kurs: {courseName}", button))
                {
                    var ids = new List<string>();
                    foreach (var c in CourseData.All) ids.Add(c.Id);
                    ids.Add("random");
                    int next = (ids.IndexOf(options.CourseId) + 1) % ids.Count;
                    options.CourseId = ids[next];
                }
                if (GUI.Button(new Rect(w * 0.52f, y, bw, bh), $"Sterne: {options.StarsToWin}", button))
                    options.StarsToWin = options.StarsToWin == 3 ? 5 : options.StarsToWin == 5 ? 10 : 3;
                y += bh + h * 0.02f;
                if (GUI.Button(new Rect(w * 0.27f, y, bw, bh), $"Rundensiege: {options.RoundsToWin}", button))
                    options.RoundsToWin = options.RoundsToWin % 3 + 1;
                string livesText = options.Lives == int.MaxValue ? "∞" : options.Lives.ToString();
                if (GUI.Button(new Rect(w * 0.52f, y, bw, bh), $"Leben: {livesText}", button))
                    options.Lives = options.Lives == 3 ? 5 : options.Lives == 5 ? int.MaxValue : 3;
                y += bh + h * 0.02f;
                options.CustomMoves = GUI.Toggle(new Rect(w * 0.37f, y, w * 0.3f, bh),
                    options.CustomMoves, " Custom Moves (Long Jump + Backflip)", normal);
                y += bh + h * 0.03f;
                if (GUI.Button(new Rect(w * 0.27f, y, bw, bh * 1.3f), "▶ Gegen CPU", button)) StartMatch(false);
                if (GUI.Button(new Rect(w * 0.52f, y, bw, bh * 1.3f), "▶▶ 2 Spieler", button)) StartMatch(true);
                GUI.Label(new Rect(w * 0.25f, y + bh * 1.5f, w * 0.5f, h * 0.05f),
                    "P1: A/D/W/S + Shift + F/G · P2: Pfeile + Shift + L/K", normal);
                return;
            }

            // HUD
            for (int i = 0; i < 2; i++)
            {
                var p = match.Players[i];
                string lives = p.Lives == int.MaxValue ? "∞" : Mathf.Max(0, p.Lives).ToString();
                string name = i == 0 ? "Spieler 1" : options.LocalMode ? "Spieler 2" : "CPU";
                var style = new GUIStyle(normal)
                {
                    alignment = i == 0 ? TextAnchor.MiddleLeft : TextAnchor.MiddleRight
                };
                GUI.Label(new Rect(i == 0 ? 16 : w - 416, 8, 400, h * 0.05f),
                    $"{name}  ★ {p.Score}/{options.StarsToWin}  Siege {match.Wins[i]}  ♥ {lives}  ● {p.Coins}", style);
            }
            GUI.Label(new Rect(w * 0.4f, 8, w * 0.2f, h * 0.05f),
                $"{match.Course.Name} · Runde {match.Round}", normal);

            DrawMinimap(w, h);
            DrawFloaters(w, h, normal);
            DrawTouchControls(w, h, button);

            if (match.State == "countdown")
            {
                var huge = new GUIStyle(big) { fontSize = Mathf.RoundToInt(h * 0.18f) };
                string text = match.Countdown > 0.35f
                    ? Mathf.CeilToInt(match.Countdown - 0.2f).ToString() : "GO!";
                GUI.Label(new Rect(0, h * 0.32f, w, h * 0.3f), text, huge);
            }
            if (match.State == "roundEnd")
            {
                string winner = match.RoundWinner.Index == 0 ? "Spieler 1"
                    : options.LocalMode ? "Spieler 2" : "CPU";
                GUI.Label(new Rect(0, h * 0.36f, w, h * 0.12f), $"{winner} gewinnt die Runde!", big);
                GUI.Label(new Rect(0, h * 0.48f, w, h * 0.08f),
                    $"Sterne {match.Players[0].Score} : {match.Players[1].Score} · Siege {match.Wins[0]} : {match.Wins[1]}", normal);
            }
            if (paused) GUI.Label(new Rect(0, h * 0.42f, w, h * 0.16f), "PAUSE", big);
        }

        void DrawFloaters(float w, float h, GUIStyle style)
        {
            var camPlayer = match.Players[0];
            float viewW = options.LocalMode ? 1280f / 0.72f : 1280f;
            float viewH = options.LocalMode ? 500f : 720f;
            foreach (var f in match.Floaters)
            {
                float sx = (match.WrappedDx(f.X, camPlayer.CameraX) / viewW) * w;
                float sy = ((f.Y - camPlayer.CameraY) / viewH) * (options.LocalMode ? h / 2 : h);
                if (sx < -200 || sx > w + 200) continue;
                var s = new GUIStyle(style);
                if (ColorUtility.TryParseHtmlString(f.Color, out var color)) s.normal.textColor = color;
                GUI.Label(new Rect(sx - 150, sy - 20, 300, 40), f.Text, s);
            }
        }

        float MapX(float wx) => 180 + match.WrapX(wx) / match.Course.Width * minimapW;
        float MapY(float wy) => minimapY + 10 + Mathf.Clamp((wy - 280) / 440f, 0, 1) * (minimapStripH - 22);

        void DrawMinimap(float w, float h)
        {
            float stripH = h * 0.105f;
            float y = h - stripH;
            GUI.Box(new Rect(0, y, w, stripH), "");
            minimapW = w - 360;
            minimapY = y;
            minimapStripH = stripH;

            var terrainColor = Hex(match.Course.Top);
            foreach (var seg in match.Course.Terrain)
            {
                if (seg.Pit)
                {
                    if (seg.Lava) DrawLine(MapX(seg.X1), MapY(680), MapX(seg.X2), MapY(680), Hex("#ff7043"), 4);
                    continue;
                }
                DrawLine(MapX(seg.X1), MapY(seg.Y1), MapX(seg.X2), MapY(seg.Y2), terrainColor, 4);
            }
            if (match.StarActive)
            {
                GUI.color = Hex("#ffd83d");
                GUI.Label(new Rect(MapX(match.StarX) - 14, MapY(match.StarY) - 14, 28, 28), "★",
                    new GUIStyle(GUI.skin.label) { fontSize = 24, alignment = TextAnchor.MiddleCenter });
                GUI.color = Color.white;
            }
            else if (match.State == "playing")
            {
                GUI.Label(new Rect(w / 2 - 60, y + 2, 120, 26),
                    $"★ {Mathf.CeilToInt(Mathf.Max(0, match.StarRespawnTimer))}",
                    new GUIStyle(GUI.skin.label)
                    {
                        fontSize = 20, fontStyle = FontStyle.Bold, alignment = TextAnchor.MiddleCenter,
                        normal = { textColor = Hex("#ffe45e") }
                    });
            }
            for (int i = 0; i < 2; i++)
            {
                var p = match.Players[i];
                GUI.color = i == 0 ? Hex("#e63b32") : Hex("#1faa4d");
                GUI.Box(new Rect(MapX(p.CenterX) - 10, MapY(p.CenterY) - 10, 20, 20), (i + 1).ToString());
                GUI.color = Color.white;
                float slotX = i == 0 ? 54 : w - 118;
                GUI.Box(new Rect(slotX, y + 8, 64, stripH - 16),
                    p.StoredItem != null ? ItemIcon(p.StoredItem) : "—");
            }
        }

        static string ItemIcon(string type)
        {
            switch (type)
            {
                case "mushroom": return "🍄";
                case "fire": return "🌼";
                case "mini": return "🔵";
                case "shell": return "🐚";
                case "mega": return "🍄+";
                case "starman": return "★";
                default: return "?";
            }
        }

        static Texture2D lineTexture;
        void DrawLine(float x1, float y1, float x2, float y2, Color color, float width)
        {
            if (lineTexture == null)
            {
                lineTexture = new Texture2D(1, 1);
                lineTexture.SetPixel(0, 0, Color.white);
                lineTexture.Apply();
            }
            float length = Mathf.Sqrt((x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1));
            float angle = Mathf.Atan2(y2 - y1, x2 - x1) * Mathf.Rad2Deg;
            var matrix = GUI.matrix;
            GUIUtility.RotateAroundPivot(angle, new Vector2(x1, y1));
            GUI.color = color;
            GUI.DrawTexture(new Rect(x1, y1 - width / 2, length, width), lineTexture);
            GUI.color = Color.white;
            GUI.matrix = matrix;
        }

        void HoldButton(GUIStyle button, Rect rect, string label, int index, string action)
        {
            bool held = GUI.RepeatButton(rect, label, button);
            var input = touch[index];
            bool was;
            switch (action)
            {
                case "left": was = input.Left; break;
                case "right": was = input.Right; break;
                case "jump": was = input.Jump; break;
                case "sneak": was = input.Sneak; break;
                case "run": was = input.Run; break;
                case "action": was = input.Action; break;
                default: was = input.Item; break;
            }
            if (held && !was)
            {
                if (action == "jump") input.JumpPressed = true;
                if (action == "action") input.ActionPressed = true;
                if (action == "item") input.ItemPressed = true;
            }
            switch (action)
            {
                case "left": input.Left = held; break;
                case "right": input.Right = held; break;
                case "jump": input.Jump = held; break;
                case "sneak": input.Sneak = held; break;
                case "run": input.Run = held; break;
                case "action": input.Action = held; break;
                case "item": input.Item = held; break;
            }
            touch[index] = input;
        }

        void DrawTouchControls(float w, float h, GUIStyle button)
        {
            if (!Input.touchSupported && !Application.isMobilePlatform) return;
            float size = h * 0.11f;
            var buttonStyle = button;

            float baseY = h * 0.72f;
            HoldButton(buttonStyle, new Rect(18, baseY, size, size), "◀", 0, "left");
            HoldButton(buttonStyle, new Rect(28 + size, baseY, size, size), "▶", 0, "right");
            HoldButton(buttonStyle, new Rect(18, baseY - size - 10, size, size * 0.7f), "▼", 0, "sneak");
            HoldButton(buttonStyle, new Rect(28 + size, baseY - size - 10, size, size * 0.7f), "RUN", 0, "run");
            HoldButton(buttonStyle, new Rect(w - size - 18, baseY, size, size), "A", 0, "jump");
            HoldButton(buttonStyle, new Rect(w - size * 2 - 28, baseY, size, size), "B", 0, "action");
            HoldButton(buttonStyle, new Rect(w - size - 18, baseY - size - 10, size, size * 0.7f), "ITEM", 0, "item");

            if (options.LocalMode)
            {
                float topY = h * 0.16f;
                HoldButton(buttonStyle, new Rect(18, topY, size, size), "◀", 1, "left");
                HoldButton(buttonStyle, new Rect(28 + size, topY, size, size), "▶", 1, "right");
                HoldButton(buttonStyle, new Rect(w - size - 18, topY, size, size), "A", 1, "jump");
                HoldButton(buttonStyle, new Rect(w - size * 2 - 28, topY, size, size), "B", 1, "action");
            }
        }
    }
}
