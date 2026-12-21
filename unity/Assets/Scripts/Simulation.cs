using System;
using System.Collections.Generic;

namespace StarBattle
{
    // Core simulation in pixel coordinates (y down, like the web version).
    // Rendering converts to Unity units. No UnityEngine dependency here,
    // so the rules stay testable and portable (e.g. for online play later).

    public class Player
    {
        public int Index;
        public float X, Y, W = 44, H = 58, Vx, Vy;
        public int Facing = 1;
        public bool Grounded, Crouching, Skidding, Big, Fire;
        public int Score, Coins, Lives;
        public string Form = "small";
        public float FormTimer, ShellDashTimer, InvincibleTimer, InvulnTimer, Stun;
        public string StoredItem;
        public float Coyote, JumpBuffer, ChainTimer, SneakTime;
        public int ChainStage, CurrentJumpStage, WallDir;
        public bool PrevSneak, PrevJump, LongJumping, GroundPounding;
        public float FlipTimer, FlipDuration = 0.01f, PoundHover, ActionCooldown, WallTimer;
        public int FlipDirection = 1;
        public float CameraX, CameraY, RunCycle, AnimTime, LandTimer, JumpTimer;
        public string AnimName = "idle";
        public float BotThink, BotJumpCooldown, BotJumpRelease = -1;
        public PlayerInput BotInput;
        public float CenterX => X + W / 2f;
        public float CenterY => Y + H / 2f;
    }

    public class Enemy
    {
        public string Type, State = "walk";
        public float X, Y, W = 42, H = 42, Vx, Vy, AnimTime, RespawnTimer, ShellTimer, SpawnX;
        public int Dir = -1;
        public bool Grounded = true;
    }

    public class LooseStar { public float X, Y, Vx, Vy, Life = 9, CollectDelay = 0.4f, Pulse; public int Owner; }
    public class Powerup { public float X, Y, Vx, Vy, Life = 12, Pulse; public string Type; }
    public class Fireball { public float X, Y, Vx, Vy, Life = 2.4f; public int Owner; }
    public class CoinState { public float X, Y; public bool Taken; }
    public class SolidState { public float X, Y, W, H; public string Type; public bool Used; }
    public class Floater { public float X, Y, Life = 0.95f; public string Text, Color; }

    public class Match
    {
        public MatchOptions Options;
        public string State = "countdown"; // countdown | playing | roundEnd | matchEnd
        public float Countdown = 3.2f, RoundEndTimer, Elapsed, ContactCooldown, HitstopTimer, ShakeTimer;
        public int Round = 1;
        public int[] Wins = new int[2];
        public Course Course;
        public Player[] Players = new Player[2];
        public float StarX, StarY, StarRespawnTimer, StarPulse;
        public bool StarActive;
        public List<LooseStar> LooseStars = new List<LooseStar>();
        public List<Powerup> Powerups = new List<Powerup>();
        public List<Fireball> Fireballs = new List<Fireball>();
        public List<Enemy> Enemies = new List<Enemy>();
        public List<CoinState> Coins = new List<CoinState>();
        public List<SolidState> Solids = new List<SolidState>();
        public List<Floater> Floaters = new List<Floater>();
        public List<string> Events = new List<string>();
        public Player RoundWinner, MatchWinner;
        readonly Random rng = new Random();

        public Match(MatchOptions options)
        {
            Options = options;
            StartRound(true);
        }

        static float Clamp(float v, float min, float max) => Math.Max(min, Math.Min(max, v));
        static float Approach(float v, float target, float amount) =>
            v < target ? Math.Min(target, v + amount) : Math.Max(target, v - amount);

        public float WrapX(float x) => ((x % Course.Width) + Course.Width) % Course.Width;
        public float WrappedDx(float a, float b)
        {
            float dx = a - b;
            if (dx > Course.Width / 2) dx -= Course.Width;
            if (dx < -Course.Width / 2) dx += Course.Width;
            return dx;
        }

        public static float TerrainHeightAt(Course course, float x)
        {
            float wx = ((x % course.Width) + course.Width) % course.Width;
            foreach (var seg in course.Terrain)
            {
                if (wx >= seg.X1 && wx < seg.X2)
                {
                    if (seg.Pit) return float.PositiveInfinity;
                    float t = (wx - seg.X1) / (seg.X2 - seg.X1);
                    return seg.Y1 + (seg.Y2 - seg.Y1) * t;
                }
            }
            return 648f;
        }

        bool HazardAt(float x)
        {
            float wx = WrapX(x);
            foreach (var seg in Course.Terrain)
                if (seg.Pit && seg.Lava && wx >= seg.X1 && wx < seg.X2) return true;
            return false;
        }

        Course PickCourse() => Options.CourseId == "random"
            ? CourseData.All[rng.Next(CourseData.All.Count)]
            : CourseData.Get(Options.CourseId);

        public void StartRound(bool first = false)
        {
            if (first || Options.CourseId == "random") Course = PickCourse();
            for (int i = 0; i < 2; i++)
            {
                float spawnX = Course.Spawns[i];
                float groundY = TerrainHeightAt(Course, spawnX + 22);
                Players[i] = new Player
                {
                    Index = i, X = spawnX, Y = groundY - 58, Facing = i == 0 ? 1 : -1,
                    Grounded = true, Lives = Options.Lives, AnimTime = (float)rng.NextDouble() * 10
                };
                Players[i].CameraX = WrapX(Players[i].CenterX - 640);
            }
            Solids.Clear();
            foreach (var s in Course.Solids)
                Solids.Add(new SolidState { X = s.X, Y = s.Y, W = s.W, H = s.H, Type = s.Type });
            ResetCoins();
            Enemies.Clear();
            foreach (var d in Course.Enemies)
                Enemies.Add(new Enemy { Type = d.Type, X = d.X, SpawnX = d.X, Y = TerrainHeightAt(Course, d.X + 20) - 42, Vx = -62 });
            LooseStars.Clear(); Powerups.Clear(); Fireballs.Clear(); Floaters.Clear();
            ContactCooldown = 0; HitstopTimer = 0; ShakeTimer = 0; RoundWinner = null;
            State = "countdown"; Countdown = 3.2f;
            SpawnStar(true);
        }

        void ResetCoins()
        {
            Coins.Clear();
            foreach (var c in Course.Coins) Coins.Add(new CoinState { X = c.X, Y = c.Y });
        }

        void Emit(string type, float x = 0, float y = 0, string text = "", string color = "#ffffff")
        {
            Events.Add(type);
            if (!string.IsNullOrEmpty(text)) Floaters.Add(new Floater { X = x, Y = y, Text = text, Color = color });
        }

        void SpawnStar(bool first = false)
        {
            var candidates = new List<PointDef>();
            foreach (var point in Course.StarSpawns)
            {
                bool far = true;
                foreach (var p in Players)
                {
                    double d = Math.Sqrt(Math.Pow(WrappedDx(point.X, p.CenterX), 2) + Math.Pow(point.Y - p.CenterY, 2));
                    if (d <= (first ? 260 : 420)) far = false;
                }
                if (far) candidates.Add(point);
            }
            if (candidates.Count == 0) candidates = Course.StarSpawns;
            var chosen = candidates[rng.Next(candidates.Count)];
            StarX = chosen.X; StarY = chosen.Y; StarActive = true; StarRespawnTimer = 0;
            Emit("starSpawn", StarX, StarY);
        }

        void SetForm(Player p, string form)
        {
            var size = GameConfig.FormSize[form];
            if (!p.Crouching) p.Y += p.H - size.h;
            p.W = size.w; p.H = size.h; p.Form = form;
            p.Big = form == "big" || form == "fire" || form == "mega" || form == "shell";
            p.Fire = form == "fire";
            p.FormTimer = form == "mega" ? 10f : 0f;
        }

        void ApplyItem(Player p, string type)
        {
            switch (type)
            {
                case "mushroom": SetForm(p, "big"); Emit("powerup", p.CenterX, p.Y - 30, "PILZ!", "#ff8a80"); break;
                case "fire": SetForm(p, "fire"); Emit("powerup", p.CenterX, p.Y - 30, "FEUERBLUME!", "#ffb74d"); break;
                case "mini": SetForm(p, "mini"); Emit("powerup", p.CenterX, p.Y - 30, "MINI-PILZ!", "#6be0ff"); break;
                case "shell": SetForm(p, "shell"); Emit("powerup", p.CenterX, p.Y - 30, "BLAUER PANZER!", "#6be0ff"); break;
                case "mega": SetForm(p, "mega"); ShakeTimer = 0.3f; Emit("powerup", p.CenterX, p.Y - 30, "MEGA-PILZ!", "#ff8a80"); break;
                case "starman": p.InvincibleTimer = 8; Emit("powerup", p.CenterX, p.Y - 30, "STERN-POWER!", "#ffe45e"); break;
            }
        }

        void PickupItem(Player p, string type)
        {
            bool storable = type == "mushroom" || type == "fire" || type == "mini" || type == "shell";
            if (storable && p.Form != "small" && p.Form != "mini" && p.StoredItem == null)
            {
                p.StoredItem = type;
                Emit("powerup", p.CenterX, p.Y - 30, "ITEM GESPEICHERT", "#bdeaff");
                return;
            }
            ApplyItem(p, type);
        }

        void SpawnPowerup(float x, float y, Player forPlayer = null)
        {
            double roll = rng.NextDouble();
            bool losing = forPlayer != null && Players[1 - forPlayer.Index].Score - forPlayer.Score >= 2;
            string type;
            if (losing && roll < 0.22) type = "mega";
            else if (roll < 0.34) type = "mushroom";
            else if (roll < 0.56) type = "fire";
            else if (roll < 0.72) type = "starman";
            else if (roll < 0.86) type = "mini";
            else type = "shell";
            Powerups.Add(new Powerup { X = x, Y = y, Vx = (rng.NextDouble() < 0.5 ? -1 : 1) * 85, Vy = 40, Type = type });
        }

        public int DropStars(Player p, int count, string reason = "")
        {
            if (p.InvincibleTimer > 0 || count <= 0) return 0;
            if (p.Form != "small" && p.Form != "mini" && p.Form != "mega")
            {
                SetForm(p, "small");
                p.InvulnTimer = Math.Max(p.InvulnTimer, 1.1f);
                Emit("hurt", p.CenterX, p.Y - 20, "POWER-UP VERLOREN!", "#bdeaff");
                return 0;
            }
            int actual = Math.Min(p.Score, count);
            p.Score -= actual;
            for (int i = 0; i < actual; i++)
            {
                LooseStars.Add(new LooseStar
                {
                    X = p.CenterX, Y = p.Y - 10,
                    Vx = (i % 2 == 0 ? -1 : 1) * (150 + (float)rng.NextDouble() * 190) + p.Vx * 0.35f,
                    Vy = -540 - (float)rng.NextDouble() * 130, Owner = p.Index
                });
            }
            if (actual > 0)
                Emit("hurt", p.CenterX, p.Y - 24, $"-{actual} ★{(reason != "" ? " " + reason : "")}", "#ff8a80");
            return actual;
        }

        void EndRound(Player winner)
        {
            RoundWinner = winner;
            Wins[winner.Index]++;
            State = "roundEnd";
            RoundEndTimer = 2.8f;
            Emit("roundWin", winner.CenterX, winner.Y - 60,
                Wins[winner.Index] >= Options.RoundsToWin ? "MATCH!" : "RUNDE GEWONNEN!", "#ffe45e");
        }

        void AwardStar(Player p, float x, float y)
        {
            p.Score++;
            Emit("starCollect", x, y - 44, $"★ {p.Score}", "#ffe45e");
            if (p.Score >= Options.StarsToWin) { EndRound(p); return; }
            if (p.Score == Options.StarsToWin - 1)
                Emit("matchPoint", p.CenterX, p.Y - 70, "MATCH POINT!", "#ffe45e");
        }

        void CheckCoinPowerup(Player p)
        {
            if (p.Coins >= 8)
            {
                p.Coins -= 8;
                SpawnPowerup(p.CenterX, Math.Max(70, p.Y - 190), p);
                Emit("powerup", p.CenterX, p.Y - 46, "8 MÜNZEN: POWER-UP!", "#ffd83d");
            }
        }

        PlayerInput BotControl(Player p, float dt)
        {
            p.BotThink -= dt;
            p.BotJumpCooldown -= dt;
            var input = p.BotInput;
            input.JumpPressed = false; input.ActionPressed = false; input.ItemPressed = false;
            if (p.BotThink > 0) { p.BotInput = input; return input; }
            p.BotThink = 0.09f + (float)rng.NextDouble() * 0.05f;
            var opponent = Players[1 - p.Index];
            float targetX = Course.Width / 2, targetY = 500, best = float.MaxValue;
            bool hasTarget = false;
            foreach (var loose in LooseStars)
            {
                float d = Math.Abs(WrappedDx(loose.X, p.CenterX));
                if (d < best) { best = d; targetX = loose.X; targetY = loose.Y; hasTarget = true; }
            }
            if (!hasTarget && StarActive) { targetX = StarX; targetY = StarY; hasTarget = true; }
            if (!hasTarget)
            {
                foreach (var coin in Coins)
                {
                    if (coin.Taken) continue;
                    float d = Math.Abs(WrappedDx(coin.X, p.CenterX));
                    if (d < best) { best = d; targetX = coin.X; targetY = coin.Y; }
                }
            }
            float dx = WrappedDx(targetX, p.CenterX);
            int dir = dx < -24 ? -1 : dx > 24 ? 1 : 0;
            input.Left = dir < 0; input.Right = dir > 0;
            input.Run = Math.Abs(dx) > 170;
            input.Sneak = false;
            float groundAhead = TerrainHeightAt(Course, p.CenterX + dir * 78);
            bool pitAhead = float.IsPositiveInfinity(groundAhead);
            bool wallAhead = false;
            if (dir != 0)
                foreach (var s in Solids)
                    if (Math.Abs(WrappedDx(s.X + s.W / 2, p.CenterX) - dir * (s.W / 2 + 34)) < 26 &&
                        p.Y + p.H > s.Y + 16 && p.Y < s.Y + s.H) wallAhead = true;
            bool targetAbove = p.CenterY - targetY > 84 && Math.Abs(dx) < 350;
            bool blocked = dir != 0 && Math.Abs(p.Vx) < 45 && p.Grounded;
            if (p.Grounded && p.BotJumpCooldown <= 0 && (targetAbove || pitAhead || wallAhead || blocked))
            {
                input.Jump = true; input.JumpPressed = true;
                p.BotJumpCooldown = 0.42f;
                p.BotJumpRelease = 0.16f + (float)rng.NextDouble() * 0.14f;
            }
            if (p.BotJumpRelease >= 0)
            {
                p.BotJumpRelease -= 0.1f;
                if (p.BotJumpRelease < 0) input.Jump = false;
            }
            if (!p.Grounded && Math.Abs(WrappedDx(opponent.CenterX, p.CenterX)) < 58 &&
                opponent.CenterY > p.CenterY + 40 && p.Vy > -100) input.Sneak = true;
            if (p.Fire && p.ActionCooldown <= 0 &&
                Math.Abs(WrappedDx(opponent.CenterX, p.CenterX)) < 540 &&
                Math.Abs(opponent.CenterY - p.CenterY) < 90)
            {
                p.Facing = WrappedDx(opponent.CenterX, p.CenterX) >= 0 ? 1 : -1;
                input.Action = true; input.ActionPressed = true;
            }
            else input.Action = false;
            if (p.StoredItem != null && p.Form == "small") { input.Item = true; input.ItemPressed = true; }
            else input.Item = false;
            p.BotInput = input;
            return input;
        }

        void StartFlip(Player p, int direction, float duration = 0.52f)
        {
            p.FlipTimer = duration; p.FlipDuration = duration; p.FlipDirection = direction;
        }

        bool TryJump(Player p, PlayerInput input)
        {
            if (p.JumpBuffer <= 0 || p.Stun > 0) return false;
            if (!p.Grounded && p.WallTimer > 0 && p.WallDir != 0)
            {
                p.JumpBuffer = 0;
                p.Vx = -p.WallDir * 392;
                p.Vy = -GameConfig.WallJumpVelocity;
                p.Facing = -p.WallDir;
                p.CurrentJumpStage = 0; p.ChainStage = 0; p.ChainTimer = 0; p.WallTimer = 0;
                p.JumpTimer = 0.22f;
                Emit("jump", p.CenterX, p.Y - 14, "WALL JUMP!");
                return true;
            }
            if (!(p.Grounded || p.Coyote > 0)) return false;
            float speed = Math.Abs(p.Vx);
            p.JumpBuffer = 0; p.Coyote = 0; p.Grounded = false;
            p.LongJumping = false; p.GroundPounding = false; p.JumpTimer = 0.22f;
            float jumpScale = p.Form == "mini" ? 1.15f : p.Form == "mega" ? 0.94f : 1f;

            if (Options.CustomMoves && input.Sneak && speed >= 242)
            {
                p.CurrentJumpStage = 0; p.ChainStage = 0; p.ChainTimer = 0;
                p.Vx = p.Facing * GameConfig.LongJumpVelocityX;
                p.Vy = -GameConfig.LongJumpVelocityY;
                p.LongJumping = true;
                StartFlip(p, p.Facing, 0.42f);
                Emit("jump", p.CenterX, p.Y - 18, "LONG JUMP!", "#bdeaff");
                return true;
            }
            if (Options.CustomMoves && input.Sneak && speed < 242)
            {
                p.CurrentJumpStage = 3; p.ChainStage = 0; p.ChainTimer = 0;
                p.Vx = -p.Facing * 272;
                p.Vy = -GameConfig.BackflipVelocity * jumpScale;
                StartFlip(p, -p.Facing, 0.62f);
                Emit("jump", p.CenterX, p.Y - 18, "BACKFLIP!", "#ffd1dc");
                return true;
            }

            int stage = 1;
            if (p.ChainTimer > 0 && speed >= GameConfig.TripleMinSpeed && p.ChainStage >= 1 && p.ChainStage < 3)
                stage = p.ChainStage + 1;
            p.CurrentJumpStage = stage;
            p.ChainTimer = 0;
            float[] velocities = { GameConfig.JumpVelocity, GameConfig.DoubleJumpVelocity, GameConfig.TripleJumpVelocity };
            p.Vy = -velocities[stage - 1] * jumpScale;
            if (stage == 3) { StartFlip(p, p.Facing, 0.62f); Emit("tripleJump", p.CenterX, p.Y - 18, "TRIPLE JUMP!", "#ffe45e"); }
            else if (stage == 2) Emit("doubleJump", p.CenterX, p.Y - 14, "DOUBLE!");
            else Emit("jump", p.CenterX, p.Y);
            return true;
        }

        bool OverlapsSolid(Player p, SolidState s, float offset)
        {
            float sx = s.X + offset;
            return p.X + p.W > sx && p.X < sx + s.W && p.Y + p.H > s.Y && p.Y < s.Y + s.H;
        }

        void LoseLife(Player p)
        {
            if (p.Lives != int.MaxValue)
            {
                p.Lives--;
                if (p.Lives <= 0)
                {
                    Emit("hurt", p.CenterX, 560, "KEINE LEBEN MEHR!", "#ff8a80");
                    EndRound(Players[1 - p.Index]);
                    return;
                }
            }
            if (p.Score > 0) p.Score--;
            float spawnX = Course.Spawns[p.Index];
            p.X = spawnX;
            p.Y = TerrainHeightAt(Course, spawnX + 22) - p.H - 150;
            p.Vx = 0; p.Vy = 0; p.InvulnTimer = 2; p.GroundPounding = false;
            if (p.Form != "small") SetForm(p, "small");
            Emit("hurt", p.CenterX, 560, "RESPAWN!", "#ff8a80");
        }

        void StepPlayer(Player p, PlayerInput input, float dt)
        {
            p.Coyote = Math.Max(0, p.Coyote - dt);
            p.JumpBuffer = Math.Max(0, p.JumpBuffer - dt);
            p.WallTimer = Math.Max(0, p.WallTimer - dt);
            p.FlipTimer = Math.Max(0, p.FlipTimer - dt);
            p.Stun = Math.Max(0, p.Stun - dt);
            p.InvincibleTimer = Math.Max(0, p.InvincibleTimer - dt);
            p.InvulnTimer = Math.Max(0, p.InvulnTimer - dt);
            p.ActionCooldown = Math.Max(0, p.ActionCooldown - dt);
            p.LandTimer = Math.Max(0, p.LandTimer - dt);
            p.JumpTimer = Math.Max(0, p.JumpTimer - dt);
            p.ShellDashTimer = Math.Max(0, p.ShellDashTimer - dt);
            if (p.Form == "mega")
            {
                p.FormTimer -= dt;
                if (p.FormTimer <= 0) SetForm(p, "big");
            }
            if (input.JumpPressed) p.JumpBuffer = GameConfig.JumpBufferTime;

            if (p.Grounded)
            {
                p.Coyote = GameConfig.CoyoteTime;
                if (p.ChainTimer > 0)
                {
                    p.ChainTimer -= dt;
                    if (p.ChainTimer <= 0 || Math.Abs(p.Vx) < 255) { p.ChainTimer = 0; p.ChainStage = 0; }
                }
            }

            bool stunned = p.Stun > 0;
            int dir = stunned ? 0 : (input.Right ? 1 : 0) - (input.Left ? 1 : 0);

            if (!stunned && input.Sneak && !p.PrevSneak && !p.Grounded && !p.LongJumping &&
                p.PoundHover <= 0 && !p.GroundPounding)
            {
                p.PoundHover = GameConfig.GroundPoundHover;
                p.Vx = 0; p.Vy = 0;
                Emit("groundPound", p.CenterX, p.Y);
            }
            p.PrevSneak = input.Sneak;

            p.Crouching = !stunned && input.Sneak && p.Grounded;
            p.SneakTime = p.Crouching ? p.SneakTime + dt : 0;
            float baseH = GameConfig.FormSize[p.Form].h;
            float targetHeight = p.Crouching ? (float)Math.Round(baseH * 0.68f) : baseH;
            if (targetHeight != p.H) { p.Y += p.H - targetHeight; p.H = targetHeight; }

            if (dir != 0 && !p.LongJumping && p.PoundHover <= 0) p.Facing = dir;

            float formSpeed = p.Form == "mini" ? 1.09f : p.Form == "mega" ? 1.13f : 1f;
            float speedCap = (input.Run ? GameConfig.RunSpeed : GameConfig.WalkSpeed) * formSpeed *
                             (p.InvincibleTimer > 0 ? 1.18f : 1f);
            float maxSpeed = p.Crouching
                ? (Math.Abs(p.Vx) > GameConfig.SneakSpeed + 30 ? Math.Abs(p.Vx) : GameConfig.SneakSpeed)
                : speedCap;

            if (p.PoundHover > 0)
            {
                p.PoundHover -= dt;
                p.Vx = 0; p.Vy = 0;
                if (p.PoundHover <= 0) { p.GroundPounding = true; p.Vy = GameConfig.GroundPoundSpeed; }
            }
            else if (p.Grounded)
            {
                float slope = (TerrainHeightAt(Course, p.CenterX + 24) - TerrainHeightAt(Course, p.CenterX - 24)) / 48f;
                if (!float.IsInfinity(slope) && !float.IsNaN(slope)) p.Vx += slope * 620 * dt;
                if (dir != 0)
                {
                    bool turning = Math.Sign(p.Vx) != 0 && Math.Sign(p.Vx) != dir && Math.Abs(p.Vx) > 170;
                    p.Skidding = turning;
                    float ratio = Clamp(Math.Abs(p.Vx) / GameConfig.RunSpeed, 0, 1);
                    float baseAccel = Course.Ice ? GameConfig.IceAcceleration : GameConfig.GroundAcceleration;
                    float accel = turning ? GameConfig.SkidAcceleration : baseAccel * (1.32f - ratio * 0.62f);
                    p.Vx = Approach(p.Vx, dir * maxSpeed, accel * dt);
                }
                else
                {
                    p.Skidding = false;
                    float friction = p.Crouching && Math.Abs(p.Vx) > GameConfig.SneakSpeed
                        ? 520 : (Course.Ice ? GameConfig.IceFriction : GameConfig.GroundFriction);
                    p.Vx = Approach(p.Vx, 0, friction * dt);
                }
            }
            else if (dir != 0 && !p.GroundPounding)
            {
                p.Skidding = false;
                float accel = p.LongJumping ? GameConfig.AirAcceleration * 0.28f : GameConfig.AirAcceleration;
                float airMax = Math.Max(maxSpeed, Math.Abs(p.Vx));
                p.Vx = Approach(p.Vx, dir * airMax, accel * dt);
                if (!p.LongJumping) p.Vx = Clamp(p.Vx, -GameConfig.RunSpeed - 60, GameConfig.RunSpeed + 60);
            }

            if (!stunned && input.ItemPressed && p.StoredItem != null)
            {
                string type = p.StoredItem;
                p.StoredItem = null;
                ApplyItem(p, type);
            }
            if (!stunned && input.ActionPressed && p.Form == "shell" && p.ActionCooldown <= 0)
            {
                p.ActionCooldown = 0.9f;
                p.ShellDashTimer = 0.72f;
                p.Vx = p.Facing * 735;
                Emit("kick", p.CenterX, p.CenterY);
            }
            if (p.ShellDashTimer > 0) p.Vx = p.Facing * 735;
            int ownFireballs = 0;
            foreach (var f in Fireballs) if (f.Owner == p.Index) ownFireballs++;
            if (!stunned && input.ActionPressed && p.Fire && p.ActionCooldown <= 0 && ownFireballs < 2)
            {
                p.ActionCooldown = 0.34f;
                Fireballs.Add(new Fireball { X = p.CenterX + p.Facing * 30, Y = p.CenterY - 4, Vx = p.Facing * 575, Vy = 60, Owner = p.Index });
                Emit("fireball", p.CenterX, p.CenterY);
            }

            TryJump(p, input);

            if (!input.Jump && p.PrevJump && p.Vy < -330 && !p.LongJumping) p.Vy = -330;
            p.PrevJump = input.Jump;

            if (p.PoundHover <= 0)
            {
                float gravity;
                if (p.Vy < 0) gravity = GameConfig.Gravity * (Math.Abs(p.Vy) < 150 ? GameConfig.ApexGravityMultiplier : 1f);
                else gravity = GameConfig.Gravity * GameConfig.FallGravityMultiplier * (Math.Abs(p.Vy) < 150 ? 0.62f : 1f);
                p.Vy = Math.Min(p.GroundPounding ? 1220 : GameConfig.MaxFallSpeed, p.Vy + gravity * dt);
                if (!p.Grounded && p.WallTimer > 0 && dir == p.WallDir && p.Vy > 185) p.Vy = 185;
            }

            bool wasGrounded = p.Grounded;
            float prevBottom = p.Y + p.H;
            float prevTop = p.Y;

            p.X = WrapX(p.X + p.Vx * dt);
            p.WallDir = 0;
            var broken = new List<SolidState>();
            foreach (var s in Solids)
            {
                foreach (float offset in new[] { -Course.Width, 0f, Course.Width })
                {
                    if (!OverlapsSolid(p, s, offset)) continue;
                    if (p.Y + p.H <= s.Y + 10 || p.Y >= s.Y + s.H - 8) continue;
                    if (p.Form == "mega" && s.Type == "brick") { broken.Add(s); continue; }
                    if (p.Vx > 0) { p.X = WrapX(s.X + offset - p.W); p.WallDir = 1; }
                    else if (p.Vx < 0) { p.X = WrapX(s.X + offset + s.W); p.WallDir = -1; }
                    else continue;
                    p.WallTimer = 0.13f;
                    p.Vx = 0;
                }
            }
            foreach (var s in broken) Solids.Remove(s);

            p.Y += p.Vy * dt;
            p.Grounded = false;

            foreach (var s in Solids)
            {
                foreach (float offset in new[] { -Course.Width, 0f, Course.Width })
                {
                    if (!OverlapsSolid(p, s, offset)) continue;
                    if (p.Vy >= 0 && prevBottom <= s.Y + 14)
                    {
                        p.Y = s.Y - p.H; p.Vy = 0; p.Grounded = true;
                    }
                    else if (p.Vy < 0 && prevTop >= s.Y + s.H - 14)
                    {
                        p.Y = s.Y + s.H; p.Vy = 30;
                        if (s.Type == "question" && !s.Used)
                        {
                            s.Used = true;
                            if (rng.NextDouble() < 0.55) SpawnPowerup(s.X + s.W / 2, s.Y - 26, p);
                            else { p.Coins++; Emit("coin", s.X + 24, s.Y - 24, "● +1", "#ffd83d"); CheckCoinPowerup(p); }
                        }
                    }
                }
            }

            if (p.Vy >= 0)
            {
                foreach (var platform in Course.Platforms)
                {
                    foreach (float offset in new[] { -Course.Width, 0f, Course.Width })
                    {
                        float px = platform.X + offset;
                        if (p.X + p.W > px + 4 && p.X < px + platform.W - 4 &&
                            prevBottom <= platform.Y + 12 && p.Y + p.H >= platform.Y)
                        {
                            p.Y = platform.Y - p.H; p.Vy = 0; p.Grounded = true;
                        }
                    }
                }
                float ty = TerrainHeightAt(Course, p.CenterX);
                if (!float.IsPositiveInfinity(ty) && prevBottom <= ty + 16 && p.Y + p.H >= ty)
                {
                    p.Y = ty - p.H; p.Vy = 0; p.Grounded = true;
                }
                else if (wasGrounded && !float.IsPositiveInfinity(ty) && p.Y + p.H < ty && ty - (p.Y + p.H) <= 26 && p.Vy >= 0)
                {
                    p.Y = ty - p.H; p.Vy = 0; p.Grounded = true;
                }
            }

            if (p.Grounded && !wasGrounded)
            {
                p.LandTimer = 0.18f;
                p.ChainStage = p.CurrentJumpStage;
                p.ChainTimer = p.CurrentJumpStage >= 1 && p.CurrentJumpStage < 3 ? GameConfig.ChainWindow : 0;
                p.CurrentJumpStage = 0;
                p.LongJumping = false;
                if (p.GroundPounding)
                {
                    p.GroundPounding = false;
                    p.Stun = Math.Max(p.Stun, 0.24f);
                    ShakeTimer = 0.28f;
                    HitstopTimer = Math.Max(HitstopTimer, 0.055f);
                    Emit("groundPound", p.CenterX, p.Y + p.H);
                    var opponent = Players[1 - p.Index];
                    if (opponent.Grounded && opponent.InvulnTimer <= 0 &&
                        Math.Abs(WrappedDx(opponent.CenterX, p.CenterX)) < 155 &&
                        Math.Abs(opponent.CenterY - p.CenterY) < 90)
                    {
                        DropStars(opponent, 1, "SHOCKWAVE!");
                        opponent.Stun = Math.Max(opponent.Stun, 0.8f);
                        opponent.Vy = -330; opponent.Grounded = false;
                    }
                }
            }

            if (p.Grounded && Math.Abs(p.Vx) > 25) p.RunCycle += dt * Math.Abs(p.Vx) * 0.045f;
            p.AnimTime += dt * (p.Grounded ? Clamp(Math.Abs(p.Vx) / 150, 0.35f, 3.4f) : 1.6f);

            if (p.Y > 800 || (HazardAt(p.CenterX) && p.Y + p.H > 700))
            {
                Emit("hurt", p.CenterX, 620, HazardAt(p.CenterX) ? "LAVA!" : "IN DIE GRUBE!", "#ff8a80");
                LoseLife(p);
            }

            UpdateAnimation(p);
        }

        void UpdateAnimation(Player p)
        {
            if (p.Stun > 0) p.AnimName = "stun";
            else if (p.FlipTimer > 0 || p.ShellDashTimer > 0) p.AnimName = "flip";
            else if (p.GroundPounding || p.PoundHover > 0) p.AnimName = "pound";
            else if (!p.Grounded) p.AnimName = p.Vy < -60 ? "jump" : "fall";
            else if (p.Skidding) p.AnimName = "skid";
            else if (p.Crouching) p.AnimName = Math.Abs(p.Vx) > 24 ? "sneak" : "crouch";
            else if (Math.Abs(p.Vx) > 350) p.AnimName = "run";
            else if (Math.Abs(p.Vx) > 28) p.AnimName = "walk";
            else p.AnimName = "idle";
        }

        void HandlePlayerCollision(Player a, Player b)
        {
            float dx = WrappedDx(a.CenterX, b.CenterX);
            float dy = a.CenterY - b.CenterY;
            if (Math.Abs(dx) > 46 || Math.Abs(dy) > 62) return;
            bool aStomps = a.Vy > 165 && dy < -24;
            bool bStomps = b.Vy > 165 && dy > 24;
            if (aStomps || bStomps)
            {
                var attacker = aStomps ? a : b;
                var victim = aStomps ? b : a;
                if (victim.InvulnTimer <= 0)
                {
                    DropStars(victim, attacker.GroundPounding ? 3 : 1,
                        attacker.GroundPounding ? "GROUND POUND!" : "STOMP!");
                    victim.Stun = Math.Max(victim.Stun, 0.85f);
                    victim.InvulnTimer = Math.Max(victim.InvulnTimer, 0.9f);
                }
                victim.Vx = (victim.CenterX < attacker.CenterX ? -1 : 1) * 270;
                attacker.Vy = attacker.GroundPounding ? attacker.Vy : -795;
                attacker.Grounded = false;
                HitstopTimer = Math.Max(HitstopTimer, 0.04f);
                Emit("stomp", victim.CenterX, victim.Y);
                return;
            }
            if (ContactCooldown > 0) return;
            ContactCooldown = 1.15f;
            int direction = dx == 0 ? 1 : Math.Sign(dx);
            bool aPowered = a.InvincibleTimer > 0 || a.Form == "mega" || a.ShellDashTimer > 0;
            bool bPowered = b.InvincibleTimer > 0 || b.Form == "mega" || b.ShellDashTimer > 0;
            if (aPowered && !bPowered)
            {
                DropStars(b, 1, "STERN!");
                b.Stun = Math.Max(b.Stun, 0.8f); b.InvulnTimer = Math.Max(b.InvulnTimer, 0.9f);
            }
            else if (bPowered && !aPowered)
            {
                DropStars(a, 1, "STERN!");
                a.Stun = Math.Max(a.Stun, 0.8f); a.InvulnTimer = Math.Max(a.InvulnTimer, 0.9f);
            }
            else if (a.InvulnTimer <= 0 && b.InvulnTimer <= 0)
            {
                DropStars(a, 1); DropStars(b, 1);
                a.InvulnTimer = Math.Max(a.InvulnTimer, 0.9f);
                b.InvulnTimer = Math.Max(b.InvulnTimer, 0.9f);
            }
            a.Vx = direction * 330; b.Vx = -direction * 330;
            a.Vy = Math.Min(a.Vy, -240); b.Vy = Math.Min(b.Vy, -240);
            a.Grounded = b.Grounded = false;
            Emit("hurt", a.CenterX, a.CenterY);
        }

        void CollectChecks(Player p)
        {
            if (StarActive && Math.Sqrt(Math.Pow(WrappedDx(StarX, p.CenterX), 2) + Math.Pow(StarY - p.CenterY, 2)) <= 60)
            {
                StarActive = false;
                StarRespawnTimer = GameConfig.StarRespawnDelay;
                ResetCoins();
                foreach (var s in Solids) if (s.Type == "question") s.Used = false;
                AwardStar(p, StarX, StarY);
                if (State != "playing") return;
            }
            foreach (var loose in LooseStars)
            {
                if (loose.CollectDelay > 0 || loose.Life <= 0) continue;
                if (Math.Sqrt(Math.Pow(WrappedDx(loose.X, p.CenterX), 2) + Math.Pow(loose.Y - p.CenterY, 2)) <= 54)
                {
                    loose.Life = 0;
                    AwardStar(p, loose.X, loose.Y);
                    if (State != "playing") return;
                }
            }
            foreach (var coin in Coins)
            {
                if (!coin.Taken && Math.Sqrt(Math.Pow(WrappedDx(coin.X, p.CenterX), 2) + Math.Pow(coin.Y - p.CenterY, 2)) <= 46)
                {
                    coin.Taken = true;
                    p.Coins++;
                    Emit("coin", coin.X, coin.Y);
                    CheckCoinPowerup(p);
                }
            }
            foreach (var power in Powerups)
            {
                if (power.Life > 0 && Math.Sqrt(Math.Pow(WrappedDx(power.X, p.CenterX), 2) + Math.Pow(power.Y - p.CenterY, 2)) <= 54)
                {
                    power.Life = 0;
                    PickupItem(p, power.Type);
                }
            }
        }

        void UpdateEnemies(float dt)
        {
            foreach (var e in Enemies)
            {
                e.AnimTime += dt * (e.State == "shellSlide" ? 6 : 2.2f);
                if (e.State == "dead")
                {
                    e.RespawnTimer -= dt;
                    if (e.RespawnTimer <= 0)
                    {
                        e.X = e.SpawnX;
                        e.Y = TerrainHeightAt(Course, e.X + 20) - e.H;
                        e.Vx = -62; e.Dir = -1; e.State = "walk";
                    }
                    continue;
                }
                if (e.State == "shell")
                {
                    e.ShellTimer -= dt; e.Vx = 0;
                    if (e.ShellTimer <= 0) { e.State = "walk"; e.Vx = e.Dir * 62; }
                }
                else if (e.State == "shellSlide") e.Vx = e.Dir * 645;
                else e.Vx = e.Dir * 62;
                e.Vy = Math.Min(900, e.Vy + 1900 * dt);
                e.X = WrapX(e.X + e.Vx * dt);
                e.Y += e.Vy * dt;
                float ty = TerrainHeightAt(Course, e.X + e.W / 2);
                if (!float.IsPositiveInfinity(ty) && e.Y + e.H >= ty) { e.Y = ty - e.H; e.Vy = 0; e.Grounded = true; }
                else e.Grounded = false;
                if (e.State == "walk" && e.Grounded)
                {
                    float ahead = TerrainHeightAt(Course, e.X + e.W / 2 + e.Dir * 42);
                    bool wall = false;
                    foreach (var sol in Solids)
                        if (Math.Abs(WrappedDx(sol.X + sol.W / 2, e.X + e.W / 2) - e.Dir * (sol.W / 2 + 24)) < 18 &&
                            e.Y + e.H > sol.Y + 14) wall = true;
                    if (float.IsPositiveInfinity(ahead) || ahead < ty - 66 || wall)
                    {
                        e.Dir *= -1;
                        e.X = WrapX(e.X + e.Dir * 4);
                    }
                }
                if (e.State == "shellSlide")
                {
                    foreach (var sol in Solids)
                        if (Math.Abs(WrappedDx(sol.X + sol.W / 2, e.X + e.W / 2) - e.Dir * (sol.W / 2 + 22)) < 16 &&
                            e.Y + e.H > sol.Y + 14)
                        {
                            e.Dir *= -1;
                            Emit("kick", e.X, e.Y);
                            break;
                        }
                }
                if (e.Y > 820) { e.State = "dead"; e.RespawnTimer = 6; continue; }
                if (State != "playing") continue;
                foreach (var p in Players)
                {
                    float dx = WrappedDx(p.CenterX, e.X + e.W / 2);
                    float dy = p.CenterY - (e.Y + e.H / 2);
                    if (Math.Abs(dx) > 46 || Math.Abs(dy) > 58) continue;
                    bool stomping = p.Vy > 150 && dy < -18;
                    bool powered = p.InvincibleTimer > 0 || p.Form == "mega" || p.ShellDashTimer > 0;
                    if (e.State == "shell")
                    {
                        e.State = "shellSlide";
                        e.Dir = dx >= 0 ? 1 : -1;
                        e.X = WrapX(e.X + e.Dir * 30);
                        Emit("kick", e.X, e.Y);
                        continue;
                    }
                    if (stomping && e.State != "shellSlide")
                    {
                        if (e.Type == "turtle")
                        {
                            e.State = "shell"; e.ShellTimer = 7; e.Vx = 0;
                            Emit("stomp", e.X + 21, e.Y - 16, "PANZER!", "#8dff6b");
                        }
                        else
                        {
                            e.State = "dead"; e.RespawnTimer = 8;
                            p.Coins++; CheckCoinPowerup(p);
                            Emit("coin", e.X + 21, e.Y - 16, "● +1", "#ffd83d");
                        }
                        p.Vy = p.GroundPounding ? p.Vy : -760;
                        p.Grounded = false;
                        HitstopTimer = Math.Max(HitstopTimer, 0.035f);
                        Emit("stomp", e.X, e.Y);
                    }
                    else if (powered)
                    {
                        e.State = "dead"; e.RespawnTimer = 8;
                    }
                    else if (p.InvulnTimer <= 0)
                    {
                        DropStars(p, 1, e.State == "shellSlide" ? "PANZER!" : "AUA!");
                        p.Stun = Math.Max(p.Stun, 0.65f);
                        p.InvulnTimer = Math.Max(p.InvulnTimer, 1.1f);
                        p.Vx = (dx >= 0 ? 1 : -1) * 320;
                        p.Vy = -300; p.Grounded = false;
                        if (e.State == "shellSlide") { e.State = "shell"; e.ShellTimer = 5; }
                    }
                }
                if (e.State == "shellSlide")
                {
                    foreach (var other in Enemies)
                    {
                        if (other == e || other.State == "dead") continue;
                        if (Math.Abs(WrappedDx(other.X, e.X)) < 44 && Math.Abs(other.Y - e.Y) < 46)
                        {
                            other.State = "dead"; other.RespawnTimer = 8;
                        }
                    }
                }
            }
        }

        void UpdateEntities(float dt)
        {
            if (!StarActive && State == "playing")
            {
                StarRespawnTimer -= dt;
                if (StarRespawnTimer <= 0) SpawnStar();
            }
            StarPulse += dt;
            LooseStars.RemoveAll(s =>
            {
                s.Life -= dt; s.CollectDelay -= dt; s.Pulse += dt;
                s.Vy += 1500 * dt;
                s.X = WrapX(s.X + s.Vx * dt);
                s.Y += s.Vy * dt;
                float ty = TerrainHeightAt(Course, s.X);
                if (!float.IsPositiveInfinity(ty) && s.Y > ty - 22 && s.Vy > 0)
                {
                    s.Y = ty - 22;
                    s.Vy = -Math.Max(150, Math.Abs(s.Vy) * 0.58f);
                    s.Vx *= 0.82f;
                }
                if (s.Y > 820) s.Life = 0;
                return s.Life <= 0;
            });
            Powerups.RemoveAll(power =>
            {
                power.Life -= dt; power.Pulse += dt;
                power.Vy = Math.Min(420, power.Vy + 1150 * dt);
                power.X = WrapX(power.X + power.Vx * dt);
                power.Y += power.Vy * dt;
                float ty = TerrainHeightAt(Course, power.X);
                if (!float.IsPositiveInfinity(ty) && power.Y > ty - 22) { power.Y = ty - 22; power.Vy = 0; }
                foreach (var s in Solids)
                {
                    if (Math.Abs(WrappedDx(power.X, s.X + s.W / 2)) < s.W / 2 + 14 &&
                        power.Y > s.Y - 24 && power.Y < s.Y + 12 && power.Vy >= 0)
                    {
                        power.Y = s.Y - 24; power.Vy = 0;
                    }
                }
                if (power.Y > 820) power.Life = 0;
                return power.Life <= 0;
            });
            Fireballs.RemoveAll(f =>
            {
                f.Life -= dt;
                f.Vy += 1450 * dt;
                f.X = WrapX(f.X + f.Vx * dt);
                f.Y += f.Vy * dt;
                float ty = TerrainHeightAt(Course, f.X);
                if (!float.IsPositiveInfinity(ty) && f.Y > ty - 12 && f.Vy > 0) { f.Y = ty - 12; f.Vy = -345; }
                foreach (var platform in Course.Platforms)
                {
                    if (Math.Abs(WrappedDx(f.X, platform.X + platform.W / 2)) < platform.W / 2 &&
                        f.Y > platform.Y - 12 && f.Y < platform.Y + 14 && f.Vy > 0)
                    {
                        f.Y = platform.Y - 12; f.Vy = -345;
                    }
                }
                var victim = Players[1 - f.Owner];
                if (State == "playing" && victim.InvulnTimer <= 0 &&
                    Math.Sqrt(Math.Pow(WrappedDx(f.X, victim.CenterX), 2) + Math.Pow(f.Y - victim.CenterY, 2)) <= 42)
                {
                    DropStars(victim, 1, "FEUERBALL!");
                    victim.Stun = Math.Max(victim.Stun, 0.8f);
                    victim.InvulnTimer = Math.Max(victim.InvulnTimer, 0.9f);
                    return true;
                }
                return f.Life <= 0 || f.Y > 820;
            });
            Floaters.RemoveAll(f => { f.Life -= dt; f.Y -= 48 * dt; return f.Life <= 0; });
        }

        void UpdateCameras(float dt)
        {
            foreach (var p in Players)
            {
                float viewW = Options.LocalMode ? 1280f / 0.72f : 1280f;
                float screenX = WrappedDx(p.CenterX, p.CameraX + viewW / 2);
                float lookahead = p.Facing * 78 + p.Vx * 0.17f;
                float desired = p.CameraX;
                if (Math.Abs(screenX - lookahead) > 62)
                    desired = p.CenterX + lookahead - viewW / 2 - Math.Sign(screenX - lookahead) * 62;
                float dx = WrappedDx(desired, p.CameraX);
                p.CameraX = WrapX(p.CameraX + dx * Math.Min(1, dt * 4.6f));
                float targetY = Options.LocalMode
                    ? Clamp(p.CenterY - 272, -40, 220)
                    : Clamp(p.CenterY - 452, -96, 0);
                p.CameraY += (targetY - p.CameraY) * Math.Min(1, dt * 3.8f);
            }
        }

        public void Update(PlayerInput[] inputs, float dt)
        {
            Elapsed += dt;
            ContactCooldown = Math.Max(0, ContactCooldown - dt);
            ShakeTimer = Math.Max(0, ShakeTimer - dt);

            if (State == "countdown")
            {
                float before = (float)Math.Ceiling(Countdown);
                Countdown -= dt;
                if ((float)Math.Ceiling(Countdown) != before && Countdown > 0.2f) Emit("countdown");
                if (Countdown <= 0) { State = "playing"; Emit("go"); }
                StarPulse += dt;
                UpdateCameras(dt);
                return;
            }
            if (State == "roundEnd")
            {
                RoundEndTimer -= dt;
                UpdateEntities(dt);
                if (RoundEndTimer <= 0)
                {
                    if (Wins[RoundWinner.Index] >= Options.RoundsToWin)
                    {
                        State = "matchEnd";
                        MatchWinner = RoundWinner;
                        Emit("matchWin", MatchWinner.CenterX, MatchWinner.Y - 70);
                    }
                    else
                    {
                        Round++;
                        StartRound();
                    }
                }
                return;
            }
            if (State != "playing") return;

            var p2 = Options.LocalMode ? inputs[1] : BotControl(Players[1], dt);
            StepPlayer(Players[0], inputs[0], dt);
            if (State == "playing") StepPlayer(Players[1], p2, dt);
            if (State == "playing")
            {
                HandlePlayerCollision(Players[0], Players[1]);
                CollectChecks(Players[0]);
                if (State == "playing") CollectChecks(Players[1]);
            }
            UpdateEntities(dt);
            UpdateEnemies(dt);
            UpdateCameras(dt);
        }
    }
}
