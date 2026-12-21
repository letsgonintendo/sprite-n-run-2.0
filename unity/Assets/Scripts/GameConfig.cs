using System.Collections.Generic;

namespace StarBattle
{
    /// <summary>Central tuning: every value that defines game feel.</summary>
    public static class GameConfig
    {
        public const float Gravity = 2100f;
        public const float FallGravityMultiplier = 1.16f;
        public const float ApexGravityMultiplier = 0.64f;
        public const float MaxFallSpeed = 1080f;
        public const float WalkSpeed = 302f;
        public const float RunSpeed = 460f;
        public const float SneakSpeed = 120f;
        public const float GroundAcceleration = 2850f;
        public const float AirAcceleration = 1850f;
        public const float GroundFriction = 2550f;
        public const float IceFriction = 420f;
        public const float IceAcceleration = 950f;
        public const float SkidAcceleration = 3900f;
        public const float JumpVelocity = 828f;
        public const float DoubleJumpVelocity = 912f;
        public const float TripleJumpVelocity = 1086f;
        public const float BackflipVelocity = 1086f;
        public const float LongJumpVelocityY = 632f;
        public const float LongJumpVelocityX = 705f;
        public const float WallJumpVelocity = 892f;
        public const float TripleMinSpeed = 316f;
        public const float CoyoteTime = 0.09f;
        public const float JumpBufferTime = 0.13f;
        public const float ChainWindow = 0.32f;
        public const float GroundPoundHover = 0.16f;
        public const float GroundPoundSpeed = 1180f;
        public const float StarRespawnDelay = 10f;

        public static readonly Dictionary<string, (float w, float h)> FormSize =
            new Dictionary<string, (float, float)>
            {
                { "small", (44f, 58f) }, { "big", (50f, 72f) }, { "fire", (50f, 72f) },
                { "mini", (34f, 42f) }, { "mega", (78f, 104f) }, { "shell", (48f, 64f) }
            };
    }

    public class MatchOptions
    {
        public bool LocalMode = false;
        public string CourseId = "grassland";
        public int StarsToWin = 5;
        public int RoundsToWin = 2;
        public int Lives = 5; // int.MaxValue = infinite
        public bool CustomMoves = false;
    }

    public struct PlayerInput
    {
        public bool Left, Right, Jump, Sneak, Run, Action, Item;
        public bool JumpPressed, ActionPressed, ItemPressed;
    }
}
