using System.Collections.Generic;

namespace StarBattle
{
    public class TerrainSeg { public float X1, X2, Y1, Y2; public bool Pit, Lava; }
    public class SolidDef { public float X, Y, W, H; public string Type; }
    public class PlatformDef { public float X, Y, W, H; }
    public class PointDef { public float X, Y; }
    public class EnemyDef { public string Type; public float X; }

    public class Course
    {
        public string Id, Name;
        public float Width;
        public bool Ice, Dark;
        public string SkyTop, SkyBottom, Ground, Top, Hill;
        public List<TerrainSeg> Terrain = new List<TerrainSeg>();
        public List<PlatformDef> Platforms = new List<PlatformDef>();
        public List<SolidDef> Solids = new List<SolidDef>();
        public List<PointDef> Coins = new List<PointDef>();
        public List<EnemyDef> Enemies = new List<EnemyDef>();
        public List<PointDef> StarSpawns = new List<PointDef>();
        public float[] Spawns = new float[2];
    }

    /// <summary>Five battle courses, original layouts (generated from the web version's data).</summary>
    public static class CourseData
    {
        public static readonly List<Course> All = new List<Course> { Grassland(), Underground(), Ice(), Pipes(), Castle() };

        public static Course Get(string id)
        {
            foreach (var c in All) if (c.Id == id) return c;
            return All[0];
        }

        static Course Grassland()
        {
            var c = new Course
            {
                Id = "grassland", Name = "Grasland", Width = 3840f, Ice = false, Dark = false,
                SkyTop = "#65bfff", SkyBottom = "#dff6ff",
                Ground = "#9b5a2e", Top = "#42b84f", Hill = "#69bd62",
                Spawns = new float[] { 180f, 2220f }
            };
            c.Terrain.Add(new TerrainSeg { X1 = 0f, X2 = 620f, Y1 = 648f, Y2 = 648f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 620f, X2 = 760f, Y1 = 648f, Y2 = 560f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 760f, X2 = 1180f, Y1 = 560f, Y2 = 560f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 1180f, X2 = 1320f, Y1 = 560f, Y2 = 648f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 1320f, X2 = 1780f, Y1 = 648f, Y2 = 648f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 1780f, X2 = 1920f, Y1 = 648f, Y2 = 540f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 1920f, X2 = 2260f, Y1 = 540f, Y2 = 540f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 2260f, X2 = 2380f, Y1 = 540f, Y2 = 648f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 2380f, X2 = 2520f, Y1 = 648f, Y2 = 648f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 2520f, X2 = 2660f, Y1 = 0f, Y2 = 0f, Pit = true, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 2660f, X2 = 3000f, Y1 = 648f, Y2 = 648f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 3000f, X2 = 3140f, Y1 = 648f, Y2 = 576f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 3140f, X2 = 3480f, Y1 = 576f, Y2 = 576f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 3480f, X2 = 3620f, Y1 = 576f, Y2 = 648f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 3620f, X2 = 3840f, Y1 = 648f, Y2 = 648f, Pit = false, Lava = false });
            c.Platforms.Add(new PlatformDef { X = 820f, Y = 408f, W = 210f, H = 24f });
            c.Platforms.Add(new PlatformDef { X = 1760f, Y = 372f, W = 220f, H = 24f });
            c.Platforms.Add(new PlatformDef { X = 2452f, Y = 516f, W = 276f, H = 24f });
            c.Platforms.Add(new PlatformDef { X = 3220f, Y = 392f, W = 210f, H = 24f });
            c.Solids.Add(new SolidDef { X = 420f, Y = 528f, W = 88f, H = 120f, Type = "pipe" });
            c.Solids.Add(new SolidDef { X = 1480f, Y = 528f, W = 88f, H = 120f, Type = "pipe" });
            c.Solids.Add(new SolidDef { X = 2040f, Y = 430f, W = 88f, H = 110f, Type = "pipe" });
            c.Solids.Add(new SolidDef { X = 3320f, Y = 466f, W = 88f, H = 110f, Type = "pipe" });
            c.Solids.Add(new SolidDef { X = 920f, Y = 392f, W = 48f, H = 48f, Type = "question" });
            c.Solids.Add(new SolidDef { X = 968f, Y = 392f, W = 48f, H = 48f, Type = "brick" });
            c.Solids.Add(new SolidDef { X = 1016f, Y = 392f, W = 48f, H = 48f, Type = "question" });
            c.Solids.Add(new SolidDef { X = 1960f, Y = 356f, W = 48f, H = 48f, Type = "question" });
            c.Solids.Add(new SolidDef { X = 2860f, Y = 500f, W = 48f, H = 48f, Type = "brick" });
            c.Solids.Add(new SolidDef { X = 2908f, Y = 500f, W = 48f, H = 48f, Type = "question" });
            c.Solids.Add(new SolidDef { X = 2956f, Y = 500f, W = 48f, H = 48f, Type = "brick" });
            c.Coins.Add(new PointDef { X = 120f, Y = 590f });
            c.Coins.Add(new PointDef { X = 166f, Y = 590f });
            c.Coins.Add(new PointDef { X = 212f, Y = 590f });
            c.Coins.Add(new PointDef { X = 258f, Y = 590f });
            c.Coins.Add(new PointDef { X = 304f, Y = 590f });
            c.Coins.Add(new PointDef { X = 620f, Y = 560f });
            c.Coins.Add(new PointDef { X = 668f, Y = 520.4f });
            c.Coins.Add(new PointDef { X = 716f, Y = 504f });
            c.Coins.Add(new PointDef { X = 764f, Y = 520.4f });
            c.Coins.Add(new PointDef { X = 812f, Y = 560f });
            c.Coins.Add(new PointDef { X = 800f, Y = 500f });
            c.Coins.Add(new PointDef { X = 846f, Y = 500f });
            c.Coins.Add(new PointDef { X = 892f, Y = 500f });
            c.Coins.Add(new PointDef { X = 938f, Y = 500f });
            c.Coins.Add(new PointDef { X = 1360f, Y = 590f });
            c.Coins.Add(new PointDef { X = 1406f, Y = 590f });
            c.Coins.Add(new PointDef { X = 1452f, Y = 590f });
            c.Coins.Add(new PointDef { X = 1498f, Y = 590f });
            c.Coins.Add(new PointDef { X = 1544f, Y = 590f });
            c.Coins.Add(new PointDef { X = 1780f, Y = 548f });
            c.Coins.Add(new PointDef { X = 1828f, Y = 508.4f });
            c.Coins.Add(new PointDef { X = 1876f, Y = 492f });
            c.Coins.Add(new PointDef { X = 1924f, Y = 508.4f });
            c.Coins.Add(new PointDef { X = 1972f, Y = 548f });
            c.Coins.Add(new PointDef { X = 2160f, Y = 482f });
            c.Coins.Add(new PointDef { X = 2206f, Y = 482f });
            c.Coins.Add(new PointDef { X = 2252f, Y = 482f });
            c.Coins.Add(new PointDef { X = 2480f, Y = 560f });
            c.Coins.Add(new PointDef { X = 2524f, Y = 513.0f });
            c.Coins.Add(new PointDef { X = 2568f, Y = 483.9f });
            c.Coins.Add(new PointDef { X = 2612f, Y = 483.9f });
            c.Coins.Add(new PointDef { X = 2656f, Y = 513.0f });
            c.Coins.Add(new PointDef { X = 2700f, Y = 560f });
            c.Coins.Add(new PointDef { X = 2720f, Y = 590f });
            c.Coins.Add(new PointDef { X = 2766f, Y = 590f });
            c.Coins.Add(new PointDef { X = 2812f, Y = 590f });
            c.Coins.Add(new PointDef { X = 2858f, Y = 590f });
            c.Coins.Add(new PointDef { X = 3000f, Y = 562f });
            c.Coins.Add(new PointDef { X = 3048f, Y = 522.4f });
            c.Coins.Add(new PointDef { X = 3096f, Y = 506f });
            c.Coins.Add(new PointDef { X = 3144f, Y = 522.4f });
            c.Coins.Add(new PointDef { X = 3192f, Y = 562f });
            c.Coins.Add(new PointDef { X = 3180f, Y = 516f });
            c.Coins.Add(new PointDef { X = 3226f, Y = 516f });
            c.Coins.Add(new PointDef { X = 3272f, Y = 516f });
            c.Coins.Add(new PointDef { X = 3660f, Y = 590f });
            c.Coins.Add(new PointDef { X = 3706f, Y = 590f });
            c.Coins.Add(new PointDef { X = 3752f, Y = 590f });
            c.Coins.Add(new PointDef { X = 3798f, Y = 590f });
            c.Enemies.Add(new EnemyDef { Type = "walker", X = 820f });
            c.Enemies.Add(new EnemyDef { Type = "turtle", X = 1420f });
            c.Enemies.Add(new EnemyDef { Type = "walker", X = 2320f });
            c.Enemies.Add(new EnemyDef { Type = "turtle", X = 3060f });
            c.Enemies.Add(new EnemyDef { Type = "walker", X = 3560f });
            c.StarSpawns.Add(new PointDef { X = 464f, Y = 452f });
            c.StarSpawns.Add(new PointDef { X = 970f, Y = 478f });
            c.StarSpawns.Add(new PointDef { X = 925f, Y = 330f });
            c.StarSpawns.Add(new PointDef { X = 1524f, Y = 452f });
            c.StarSpawns.Add(new PointDef { X = 1870f, Y = 300f });
            c.StarSpawns.Add(new PointDef { X = 2084f, Y = 356f });
            c.StarSpawns.Add(new PointDef { X = 2590f, Y = 442f });
            c.StarSpawns.Add(new PointDef { X = 2830f, Y = 566f });
            c.StarSpawns.Add(new PointDef { X = 3325f, Y = 318f });
            c.StarSpawns.Add(new PointDef { X = 3364f, Y = 392f });
            c.StarSpawns.Add(new PointDef { X = 160f, Y = 566f });
            c.StarSpawns.Add(new PointDef { X = 3680f, Y = 566f });
            return c;
        }

        static Course Underground()
        {
            var c = new Course
            {
                Id = "underground", Name = "Untergrund", Width = 3456f, Ice = false, Dark = true,
                SkyTop = "#10131f", SkyBottom = "#232946",
                Ground = "#3d4a7a", Top = "#5f74c9", Hill = "#1b2138",
                Spawns = new float[] { 160f, 2200f }
            };
            c.Terrain.Add(new TerrainSeg { X1 = 0f, X2 = 700f, Y1 = 648f, Y2 = 648f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 700f, X2 = 820f, Y1 = 648f, Y2 = 552f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 820f, X2 = 1300f, Y1 = 552f, Y2 = 552f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 1300f, X2 = 1420f, Y1 = 552f, Y2 = 648f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 1420f, X2 = 1900f, Y1 = 648f, Y2 = 648f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 1900f, X2 = 2030f, Y1 = 0f, Y2 = 0f, Pit = true, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 2030f, X2 = 2500f, Y1 = 648f, Y2 = 648f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 2500f, X2 = 2620f, Y1 = 648f, Y2 = 528f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 2620f, X2 = 3050f, Y1 = 528f, Y2 = 528f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 3050f, X2 = 3170f, Y1 = 528f, Y2 = 648f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 3170f, X2 = 3456f, Y1 = 648f, Y2 = 648f, Pit = false, Lava = false });
            c.Platforms.Add(new PlatformDef { X = 420f, Y = 440f, W = 210f, H = 24f });
            c.Platforms.Add(new PlatformDef { X = 1050f, Y = 380f, W = 210f, H = 24f });
            c.Platforms.Add(new PlatformDef { X = 1850f, Y = 500f, W = 260f, H = 24f });
            c.Platforms.Add(new PlatformDef { X = 2260f, Y = 420f, W = 210f, H = 24f });
            c.Platforms.Add(new PlatformDef { X = 2820f, Y = 356f, W = 210f, H = 24f });
            c.Solids.Add(new SolidDef { X = 300f, Y = 552f, W = 88f, H = 96f, Type = "pipe" });
            c.Solids.Add(new SolidDef { X = 1560f, Y = 504f, W = 88f, H = 144f, Type = "pipe" });
            c.Solids.Add(new SolidDef { X = 2760f, Y = 432f, W = 88f, H = 96f, Type = "pipe" });
            c.Solids.Add(new SolidDef { X = 880f, Y = 404f, W = 48f, H = 48f, Type = "question" });
            c.Solids.Add(new SolidDef { X = 928f, Y = 404f, W = 48f, H = 48f, Type = "brick" });
            c.Solids.Add(new SolidDef { X = 976f, Y = 404f, W = 48f, H = 48f, Type = "question" });
            c.Solids.Add(new SolidDef { X = 1024f, Y = 404f, W = 48f, H = 48f, Type = "brick" });
            c.Solids.Add(new SolidDef { X = 2140f, Y = 452f, W = 48f, H = 48f, Type = "question" });
            c.Solids.Add(new SolidDef { X = 2188f, Y = 452f, W = 48f, H = 48f, Type = "brick" });
            c.Solids.Add(new SolidDef { X = 2236f, Y = 452f, W = 48f, H = 48f, Type = "question" });
            c.Solids.Add(new SolidDef { X = 600f, Y = 500f, W = 48f, H = 48f, Type = "brick" });
            c.Solids.Add(new SolidDef { X = 648f, Y = 500f, W = 48f, H = 48f, Type = "question" });
            c.Solids.Add(new SolidDef { X = 696f, Y = 500f, W = 48f, H = 48f, Type = "brick" });
            c.Coins.Add(new PointDef { X = 120f, Y = 590f });
            c.Coins.Add(new PointDef { X = 166f, Y = 590f });
            c.Coins.Add(new PointDef { X = 212f, Y = 590f });
            c.Coins.Add(new PointDef { X = 258f, Y = 590f });
            c.Coins.Add(new PointDef { X = 860f, Y = 494f });
            c.Coins.Add(new PointDef { X = 906f, Y = 494f });
            c.Coins.Add(new PointDef { X = 952f, Y = 494f });
            c.Coins.Add(new PointDef { X = 998f, Y = 494f });
            c.Coins.Add(new PointDef { X = 1044f, Y = 494f });
            c.Coins.Add(new PointDef { X = 1420f, Y = 580f });
            c.Coins.Add(new PointDef { X = 1468f, Y = 540.4f });
            c.Coins.Add(new PointDef { X = 1516f, Y = 524f });
            c.Coins.Add(new PointDef { X = 1564f, Y = 540.4f });
            c.Coins.Add(new PointDef { X = 1612f, Y = 580f });
            c.Coins.Add(new PointDef { X = 1880f, Y = 560f });
            c.Coins.Add(new PointDef { X = 1924f, Y = 509.1f });
            c.Coins.Add(new PointDef { X = 1968f, Y = 488f });
            c.Coins.Add(new PointDef { X = 2012f, Y = 509.1f });
            c.Coins.Add(new PointDef { X = 2056f, Y = 560f });
            c.Coins.Add(new PointDef { X = 2100f, Y = 590f });
            c.Coins.Add(new PointDef { X = 2146f, Y = 590f });
            c.Coins.Add(new PointDef { X = 2192f, Y = 590f });
            c.Coins.Add(new PointDef { X = 2238f, Y = 590f });
            c.Coins.Add(new PointDef { X = 2660f, Y = 470f });
            c.Coins.Add(new PointDef { X = 2706f, Y = 470f });
            c.Coins.Add(new PointDef { X = 2752f, Y = 470f });
            c.Coins.Add(new PointDef { X = 2798f, Y = 470f });
            c.Coins.Add(new PointDef { X = 2844f, Y = 470f });
            c.Coins.Add(new PointDef { X = 3220f, Y = 590f });
            c.Coins.Add(new PointDef { X = 3266f, Y = 590f });
            c.Coins.Add(new PointDef { X = 3312f, Y = 590f });
            c.Coins.Add(new PointDef { X = 3358f, Y = 590f });
            c.Enemies.Add(new EnemyDef { Type = "walker", X = 560f });
            c.Enemies.Add(new EnemyDef { Type = "turtle", X = 1100f });
            c.Enemies.Add(new EnemyDef { Type = "walker", X = 1680f });
            c.Enemies.Add(new EnemyDef { Type = "walker", X = 2320f });
            c.Enemies.Add(new EnemyDef { Type = "turtle", X = 2900f });
            c.StarSpawns.Add(new PointDef { X = 525f, Y = 368f });
            c.StarSpawns.Add(new PointDef { X = 952f, Y = 322f });
            c.StarSpawns.Add(new PointDef { X = 1155f, Y = 308f });
            c.StarSpawns.Add(new PointDef { X = 1604f, Y = 428f });
            c.StarSpawns.Add(new PointDef { X = 1965f, Y = 428f });
            c.StarSpawns.Add(new PointDef { X = 2370f, Y = 348f });
            c.StarSpawns.Add(new PointDef { X = 2804f, Y = 356f });
            c.StarSpawns.Add(new PointDef { X = 2925f, Y = 284f });
            c.StarSpawns.Add(new PointDef { X = 180f, Y = 566f });
            c.StarSpawns.Add(new PointDef { X = 3300f, Y = 566f });
            return c;
        }

        static Course Ice()
        {
            var c = new Course
            {
                Id = "ice", Name = "Eiswelt", Width = 3840f, Ice = true, Dark = false,
                SkyTop = "#8fd0ff", SkyBottom = "#eaf9ff",
                Ground = "#bfe6f7", Top = "#ffffff", Hill = "#d8f2ff",
                Spawns = new float[] { 180f, 2400f }
            };
            c.Terrain.Add(new TerrainSeg { X1 = 0f, X2 = 760f, Y1 = 648f, Y2 = 648f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 760f, X2 = 920f, Y1 = 648f, Y2 = 552f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 920f, X2 = 1420f, Y1 = 552f, Y2 = 552f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 1420f, X2 = 1580f, Y1 = 552f, Y2 = 648f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 1580f, X2 = 2140f, Y1 = 648f, Y2 = 648f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 2140f, X2 = 2280f, Y1 = 0f, Y2 = 0f, Pit = true, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 2280f, X2 = 2780f, Y1 = 648f, Y2 = 648f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 2780f, X2 = 2940f, Y1 = 648f, Y2 = 540f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 2940f, X2 = 3400f, Y1 = 540f, Y2 = 540f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 3400f, X2 = 3560f, Y1 = 540f, Y2 = 648f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 3560f, X2 = 3840f, Y1 = 648f, Y2 = 648f, Pit = false, Lava = false });
            c.Platforms.Add(new PlatformDef { X = 560f, Y = 452f, W = 210f, H = 24f });
            c.Platforms.Add(new PlatformDef { X = 1160f, Y = 380f, W = 210f, H = 24f });
            c.Platforms.Add(new PlatformDef { X = 2070f, Y = 508f, W = 300f, H = 24f });
            c.Platforms.Add(new PlatformDef { X = 2520f, Y = 440f, W = 210f, H = 24f });
            c.Platforms.Add(new PlatformDef { X = 3120f, Y = 368f, W = 210f, H = 24f });
            c.Solids.Add(new SolidDef { X = 360f, Y = 552f, W = 88f, H = 96f, Type = "pipe" });
            c.Solids.Add(new SolidDef { X = 1760f, Y = 528f, W = 88f, H = 120f, Type = "pipe" });
            c.Solids.Add(new SolidDef { X = 3160f, Y = 444f, W = 88f, H = 96f, Type = "pipe" });
            c.Solids.Add(new SolidDef { X = 980f, Y = 404f, W = 48f, H = 48f, Type = "question" });
            c.Solids.Add(new SolidDef { X = 1028f, Y = 404f, W = 48f, H = 48f, Type = "brick" });
            c.Solids.Add(new SolidDef { X = 1076f, Y = 404f, W = 48f, H = 48f, Type = "question" });
            c.Solids.Add(new SolidDef { X = 2400f, Y = 500f, W = 48f, H = 48f, Type = "brick" });
            c.Solids.Add(new SolidDef { X = 2448f, Y = 500f, W = 48f, H = 48f, Type = "question" });
            c.Solids.Add(new SolidDef { X = 2496f, Y = 500f, W = 48f, H = 48f, Type = "brick" });
            c.Coins.Add(new PointDef { X = 140f, Y = 590f });
            c.Coins.Add(new PointDef { X = 186f, Y = 590f });
            c.Coins.Add(new PointDef { X = 232f, Y = 590f });
            c.Coins.Add(new PointDef { X = 278f, Y = 590f });
            c.Coins.Add(new PointDef { X = 324f, Y = 590f });
            c.Coins.Add(new PointDef { X = 760f, Y = 560f });
            c.Coins.Add(new PointDef { X = 808f, Y = 520.4f });
            c.Coins.Add(new PointDef { X = 856f, Y = 504f });
            c.Coins.Add(new PointDef { X = 904f, Y = 520.4f });
            c.Coins.Add(new PointDef { X = 952f, Y = 560f });
            c.Coins.Add(new PointDef { X = 980f, Y = 494f });
            c.Coins.Add(new PointDef { X = 1026f, Y = 494f });
            c.Coins.Add(new PointDef { X = 1072f, Y = 494f });
            c.Coins.Add(new PointDef { X = 1118f, Y = 494f });
            c.Coins.Add(new PointDef { X = 1640f, Y = 590f });
            c.Coins.Add(new PointDef { X = 1686f, Y = 590f });
            c.Coins.Add(new PointDef { X = 1732f, Y = 590f });
            c.Coins.Add(new PointDef { X = 1778f, Y = 590f });
            c.Coins.Add(new PointDef { X = 2100f, Y = 560f });
            c.Coins.Add(new PointDef { X = 2144f, Y = 513.0f });
            c.Coins.Add(new PointDef { X = 2188f, Y = 483.9f });
            c.Coins.Add(new PointDef { X = 2232f, Y = 483.9f });
            c.Coins.Add(new PointDef { X = 2276f, Y = 513.0f });
            c.Coins.Add(new PointDef { X = 2320f, Y = 560f });
            c.Coins.Add(new PointDef { X = 2340f, Y = 590f });
            c.Coins.Add(new PointDef { X = 2386f, Y = 590f });
            c.Coins.Add(new PointDef { X = 2432f, Y = 590f });
            c.Coins.Add(new PointDef { X = 2478f, Y = 590f });
            c.Coins.Add(new PointDef { X = 2780f, Y = 552f });
            c.Coins.Add(new PointDef { X = 2828f, Y = 512.4f });
            c.Coins.Add(new PointDef { X = 2876f, Y = 496f });
            c.Coins.Add(new PointDef { X = 2924f, Y = 512.4f });
            c.Coins.Add(new PointDef { X = 2972f, Y = 552f });
            c.Coins.Add(new PointDef { X = 3000f, Y = 482f });
            c.Coins.Add(new PointDef { X = 3046f, Y = 482f });
            c.Coins.Add(new PointDef { X = 3092f, Y = 482f });
            c.Coins.Add(new PointDef { X = 3138f, Y = 482f });
            c.Enemies.Add(new EnemyDef { Type = "walker", X = 640f });
            c.Enemies.Add(new EnemyDef { Type = "turtle", X = 1240f });
            c.Enemies.Add(new EnemyDef { Type = "walker", X = 1960f });
            c.Enemies.Add(new EnemyDef { Type = "walker", X = 2620f });
            c.Enemies.Add(new EnemyDef { Type = "turtle", X = 3260f });
            c.StarSpawns.Add(new PointDef { X = 665f, Y = 380f });
            c.StarSpawns.Add(new PointDef { X = 1028f, Y = 322f });
            c.StarSpawns.Add(new PointDef { X = 1265f, Y = 308f });
            c.StarSpawns.Add(new PointDef { X = 1804f, Y = 452f });
            c.StarSpawns.Add(new PointDef { X = 2210f, Y = 436f });
            c.StarSpawns.Add(new PointDef { X = 2625f, Y = 368f });
            c.StarSpawns.Add(new PointDef { X = 3204f, Y = 368f });
            c.StarSpawns.Add(new PointDef { X = 3225f, Y = 296f });
            c.StarSpawns.Add(new PointDef { X = 180f, Y = 566f });
            c.StarSpawns.Add(new PointDef { X = 3680f, Y = 566f });
            return c;
        }

        static Course Pipes()
        {
            var c = new Course
            {
                Id = "pipes", Name = "Röhrenland", Width = 3072f, Ice = false, Dark = false,
                SkyTop = "#5fb8ff", SkyBottom = "#d8f4ff",
                Ground = "#8a5a33", Top = "#37b24d", Hill = "#51cf66",
                Spawns = new float[] { 120f, 1660f }
            };
            c.Terrain.Add(new TerrainSeg { X1 = 0f, X2 = 3072f, Y1 = 648f, Y2 = 648f, Pit = false, Lava = false });
            c.Platforms.Add(new PlatformDef { X = 700f, Y = 360f, W = 210f, H = 24f });
            c.Platforms.Add(new PlatformDef { X = 1500f, Y = 300f, W = 240f, H = 24f });
            c.Platforms.Add(new PlatformDef { X = 2320f, Y = 360f, W = 210f, H = 24f });
            c.Solids.Add(new SolidDef { X = 240f, Y = 552f, W = 88f, H = 96f, Type = "pipe" });
            c.Solids.Add(new SolidDef { X = 520f, Y = 480f, W = 88f, H = 168f, Type = "pipe" });
            c.Solids.Add(new SolidDef { X = 880f, Y = 528f, W = 88f, H = 120f, Type = "pipe" });
            c.Solids.Add(new SolidDef { X = 1180f, Y = 432f, W = 88f, H = 216f, Type = "pipe" });
            c.Solids.Add(new SolidDef { X = 1520f, Y = 504f, W = 88f, H = 144f, Type = "pipe" });
            c.Solids.Add(new SolidDef { X = 1860f, Y = 456f, W = 88f, H = 192f, Type = "pipe" });
            c.Solids.Add(new SolidDef { X = 2200f, Y = 528f, W = 88f, H = 120f, Type = "pipe" });
            c.Solids.Add(new SolidDef { X = 2540f, Y = 480f, W = 88f, H = 168f, Type = "pipe" });
            c.Solids.Add(new SolidDef { X = 2840f, Y = 552f, W = 88f, H = 96f, Type = "pipe" });
            c.Solids.Add(new SolidDef { X = 700f, Y = 452f, W = 48f, H = 48f, Type = "question" });
            c.Solids.Add(new SolidDef { X = 748f, Y = 452f, W = 48f, H = 48f, Type = "brick" });
            c.Solids.Add(new SolidDef { X = 2320f, Y = 452f, W = 48f, H = 48f, Type = "question" });
            c.Solids.Add(new SolidDef { X = 2368f, Y = 452f, W = 48f, H = 48f, Type = "brick" });
            c.Coins.Add(new PointDef { X = 430f, Y = 470f });
            c.Coins.Add(new PointDef { X = 478f, Y = 430.4f });
            c.Coins.Add(new PointDef { X = 526f, Y = 414f });
            c.Coins.Add(new PointDef { X = 574f, Y = 430.4f });
            c.Coins.Add(new PointDef { X = 622f, Y = 470f });
            c.Coins.Add(new PointDef { X = 760f, Y = 302f });
            c.Coins.Add(new PointDef { X = 806f, Y = 302f });
            c.Coins.Add(new PointDef { X = 852f, Y = 302f });
            c.Coins.Add(new PointDef { X = 1080f, Y = 420f });
            c.Coins.Add(new PointDef { X = 1128f, Y = 380.4f });
            c.Coins.Add(new PointDef { X = 1176f, Y = 364f });
            c.Coins.Add(new PointDef { X = 1224f, Y = 380.4f });
            c.Coins.Add(new PointDef { X = 1272f, Y = 420f });
            c.Coins.Add(new PointDef { X = 1560f, Y = 242f });
            c.Coins.Add(new PointDef { X = 1606f, Y = 242f });
            c.Coins.Add(new PointDef { X = 1652f, Y = 242f });
            c.Coins.Add(new PointDef { X = 1698f, Y = 242f });
            c.Coins.Add(new PointDef { X = 1960f, Y = 440f });
            c.Coins.Add(new PointDef { X = 2008f, Y = 400.4f });
            c.Coins.Add(new PointDef { X = 2056f, Y = 384f });
            c.Coins.Add(new PointDef { X = 2104f, Y = 400.4f });
            c.Coins.Add(new PointDef { X = 2152f, Y = 440f });
            c.Coins.Add(new PointDef { X = 2380f, Y = 302f });
            c.Coins.Add(new PointDef { X = 2426f, Y = 302f });
            c.Coins.Add(new PointDef { X = 2472f, Y = 302f });
            c.Coins.Add(new PointDef { X = 120f, Y = 590f });
            c.Coins.Add(new PointDef { X = 166f, Y = 590f });
            c.Coins.Add(new PointDef { X = 212f, Y = 590f });
            c.Coins.Add(new PointDef { X = 2680f, Y = 590f });
            c.Coins.Add(new PointDef { X = 2726f, Y = 590f });
            c.Coins.Add(new PointDef { X = 2772f, Y = 590f });
            c.Coins.Add(new PointDef { X = 2818f, Y = 590f });
            c.Enemies.Add(new EnemyDef { Type = "walker", X = 700f });
            c.Enemies.Add(new EnemyDef { Type = "turtle", X = 1360f });
            c.Enemies.Add(new EnemyDef { Type = "walker", X = 2040f });
            c.Enemies.Add(new EnemyDef { Type = "turtle", X = 2680f });
            c.StarSpawns.Add(new PointDef { X = 564f, Y = 404f });
            c.StarSpawns.Add(new PointDef { X = 805f, Y = 288f });
            c.StarSpawns.Add(new PointDef { X = 1224f, Y = 356f });
            c.StarSpawns.Add(new PointDef { X = 1620f, Y = 228f });
            c.StarSpawns.Add(new PointDef { X = 1904f, Y = 380f });
            c.StarSpawns.Add(new PointDef { X = 2425f, Y = 288f });
            c.StarSpawns.Add(new PointDef { X = 2584f, Y = 404f });
            c.StarSpawns.Add(new PointDef { X = 140f, Y = 566f });
            c.StarSpawns.Add(new PointDef { X = 2920f, Y = 566f });
            return c;
        }

        static Course Castle()
        {
            var c = new Course
            {
                Id = "castle", Name = "Burg", Width = 3456f, Ice = false, Dark = true,
                SkyTop = "#2b2038", SkyBottom = "#57405e",
                Ground = "#6b5a6e", Top = "#9a8aa0", Hill = "#3d2f45",
                Spawns = new float[] { 160f, 2080f }
            };
            c.Terrain.Add(new TerrainSeg { X1 = 0f, X2 = 640f, Y1 = 648f, Y2 = 648f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 640f, X2 = 790f, Y1 = 0f, Y2 = 0f, Pit = true, Lava = true });
            c.Terrain.Add(new TerrainSeg { X1 = 790f, X2 = 1280f, Y1 = 648f, Y2 = 648f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 1280f, X2 = 1400f, Y1 = 648f, Y2 = 540f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 1400f, X2 = 1840f, Y1 = 540f, Y2 = 540f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 1840f, X2 = 1990f, Y1 = 0f, Y2 = 0f, Pit = true, Lava = true });
            c.Terrain.Add(new TerrainSeg { X1 = 1990f, X2 = 2460f, Y1 = 648f, Y2 = 648f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 2460f, X2 = 2580f, Y1 = 648f, Y2 = 552f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 2580f, X2 = 3020f, Y1 = 552f, Y2 = 552f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 3020f, X2 = 3140f, Y1 = 552f, Y2 = 648f, Pit = false, Lava = false });
            c.Terrain.Add(new TerrainSeg { X1 = 3140f, X2 = 3456f, Y1 = 648f, Y2 = 648f, Pit = false, Lava = false });
            c.Platforms.Add(new PlatformDef { X = 590f, Y = 512f, W = 300f, H = 24f });
            c.Platforms.Add(new PlatformDef { X = 1040f, Y = 440f, W = 210f, H = 24f });
            c.Platforms.Add(new PlatformDef { X = 1520f, Y = 392f, W = 210f, H = 24f });
            c.Platforms.Add(new PlatformDef { X = 1790f, Y = 512f, W = 300f, H = 24f });
            c.Platforms.Add(new PlatformDef { X = 2760f, Y = 404f, W = 210f, H = 24f });
            c.Solids.Add(new SolidDef { X = 320f, Y = 528f, W = 88f, H = 120f, Type = "pipe" });
            c.Solids.Add(new SolidDef { X = 2200f, Y = 528f, W = 88f, H = 120f, Type = "pipe" });
            c.Solids.Add(new SolidDef { X = 900f, Y = 500f, W = 48f, H = 48f, Type = "brick" });
            c.Solids.Add(new SolidDef { X = 948f, Y = 500f, W = 48f, H = 48f, Type = "question" });
            c.Solids.Add(new SolidDef { X = 996f, Y = 500f, W = 48f, H = 48f, Type = "brick" });
            c.Solids.Add(new SolidDef { X = 1620f, Y = 404f, W = 48f, H = 48f, Type = "brick" });
            c.Solids.Add(new SolidDef { X = 1668f, Y = 404f, W = 48f, H = 48f, Type = "question" });
            c.Solids.Add(new SolidDef { X = 1716f, Y = 404f, W = 48f, H = 48f, Type = "brick" });
            c.Solids.Add(new SolidDef { X = 2820f, Y = 456f, W = 48f, H = 48f, Type = "question" });
            c.Solids.Add(new SolidDef { X = 2868f, Y = 456f, W = 48f, H = 48f, Type = "brick" });
            c.Coins.Add(new PointDef { X = 120f, Y = 590f });
            c.Coins.Add(new PointDef { X = 166f, Y = 590f });
            c.Coins.Add(new PointDef { X = 212f, Y = 590f });
            c.Coins.Add(new PointDef { X = 258f, Y = 590f });
            c.Coins.Add(new PointDef { X = 620f, Y = 540f });
            c.Coins.Add(new PointDef { X = 664f, Y = 495.3f });
            c.Coins.Add(new PointDef { X = 708f, Y = 467.7f });
            c.Coins.Add(new PointDef { X = 752f, Y = 467.7f });
            c.Coins.Add(new PointDef { X = 796f, Y = 495.3f });
            c.Coins.Add(new PointDef { X = 840f, Y = 540f });
            c.Coins.Add(new PointDef { X = 860f, Y = 590f });
            c.Coins.Add(new PointDef { X = 906f, Y = 590f });
            c.Coins.Add(new PointDef { X = 952f, Y = 590f });
            c.Coins.Add(new PointDef { X = 998f, Y = 590f });
            c.Coins.Add(new PointDef { X = 1440f, Y = 482f });
            c.Coins.Add(new PointDef { X = 1486f, Y = 482f });
            c.Coins.Add(new PointDef { X = 1532f, Y = 482f });
            c.Coins.Add(new PointDef { X = 1578f, Y = 482f });
            c.Coins.Add(new PointDef { X = 1820f, Y = 540f });
            c.Coins.Add(new PointDef { X = 1864f, Y = 495.3f });
            c.Coins.Add(new PointDef { X = 1908f, Y = 467.7f });
            c.Coins.Add(new PointDef { X = 1952f, Y = 467.7f });
            c.Coins.Add(new PointDef { X = 1996f, Y = 495.3f });
            c.Coins.Add(new PointDef { X = 2040f, Y = 540f });
            c.Coins.Add(new PointDef { X = 2060f, Y = 590f });
            c.Coins.Add(new PointDef { X = 2106f, Y = 590f });
            c.Coins.Add(new PointDef { X = 2152f, Y = 590f });
            c.Coins.Add(new PointDef { X = 2198f, Y = 590f });
            c.Coins.Add(new PointDef { X = 2640f, Y = 494f });
            c.Coins.Add(new PointDef { X = 2686f, Y = 494f });
            c.Coins.Add(new PointDef { X = 2732f, Y = 494f });
            c.Coins.Add(new PointDef { X = 2778f, Y = 494f });
            c.Coins.Add(new PointDef { X = 3200f, Y = 590f });
            c.Coins.Add(new PointDef { X = 3246f, Y = 590f });
            c.Coins.Add(new PointDef { X = 3292f, Y = 590f });
            c.Coins.Add(new PointDef { X = 3338f, Y = 590f });
            c.Enemies.Add(new EnemyDef { Type = "walker", X = 480f });
            c.Enemies.Add(new EnemyDef { Type = "turtle", X = 1080f });
            c.Enemies.Add(new EnemyDef { Type = "walker", X = 1640f });
            c.Enemies.Add(new EnemyDef { Type = "walker", X = 2320f });
            c.Enemies.Add(new EnemyDef { Type = "turtle", X = 2920f });
            c.StarSpawns.Add(new PointDef { X = 364f, Y = 452f });
            c.StarSpawns.Add(new PointDef { X = 715f, Y = 440f });
            c.StarSpawns.Add(new PointDef { X = 1145f, Y = 368f });
            c.StarSpawns.Add(new PointDef { X = 1625f, Y = 320f });
            c.StarSpawns.Add(new PointDef { X = 1915f, Y = 440f });
            c.StarSpawns.Add(new PointDef { X = 2244f, Y = 452f });
            c.StarSpawns.Add(new PointDef { X = 2865f, Y = 332f });
            c.StarSpawns.Add(new PointDef { X = 160f, Y = 566f });
            c.StarSpawns.Add(new PointDef { X = 3300f, Y = 566f });
            return c;
        }
    }
}
