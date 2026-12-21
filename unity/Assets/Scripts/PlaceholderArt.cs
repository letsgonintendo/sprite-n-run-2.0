using System;
using System.Collections.Generic;
using UnityEngine;

namespace StarBattle
{
    /// <summary>
    /// Procedural placeholder sprites. Replace with real sprite sheets later:
    /// drop PNGs into Assets/Art and load them in <see cref="Get"/> by name.
    /// Names are the contract: hero1, hero2, walker, turtle, shell, star,
    /// coin, pipe, question, brick, block, fireball, powerup-*.
    /// </summary>
    public static class PlaceholderArt
    {
        static readonly Dictionary<string, Sprite> Cache = new Dictionary<string, Sprite>();

        public static Sprite Get(string name)
        {
            if (Cache.TryGetValue(name, out var cached)) return cached;
            var sprite = Build(name);
            Cache[name] = sprite;
            return sprite;
        }

        static Color Hex(string hex)
        {
            ColorUtility.TryParseHtmlString(hex, out var color);
            return color;
        }

        static Sprite Build(string name)
        {
            int size = name.StartsWith("hero") ? 96 : 64;
            var painter = new Painter(size);
            var tex = new Texture2D(size, size, TextureFormat.RGBA32, false);

            switch (name)
            {
                case "hero1": DrawHero(painter, Hex("#e63b32")); break;
                case "hero2": DrawHero(painter, Hex("#1faa4d")); break;
                case "hero1-fire": DrawHero(painter, Hex("#ffffff")); break;
                case "hero2-fire": DrawHero(painter, Hex("#ffffff")); break;
                case "walker":
                    painter.Circle(32, 34, 24, Hex("#c98a5a"));
                    painter.Circle(32, 22, 15, Hex("#ffe3c2"));
                    painter.Circle(24, 40, 5, Color.white); painter.Circle(40, 40, 5, Color.white);
                    painter.Circle(24, 39, 2.5f, Color.black); painter.Circle(40, 39, 2.5f, Color.black);
                    painter.Rect(8, 2, 24, 10, Hex("#8a5a33")); painter.Rect(40, 2, 56, 10, Hex("#8a5a33"));
                    break;
                case "turtle":
                    painter.Circle(48, 36, 11, Hex("#ffe3a3"));
                    painter.Circle(28, 30, 24, Hex("#1e9e46"));
                    painter.Circle(28, 32, 14, Color.white);
                    painter.Rect(12, 2, 26, 10, Hex("#f2c14e")); painter.Rect(36, 2, 50, 10, Hex("#f2c14e"));
                    break;
                case "shell":
                    painter.Circle(32, 26, 24, Hex("#1e9e46"));
                    painter.Circle(32, 28, 14, Color.white);
                    painter.Rect(8, 4, 56, 14, Hex("#0f6b2d"));
                    break;
                case "star":
                    painter.StarShape(32, 32, 29, Hex("#ffd83d"), Hex("#e07b00"));
                    painter.Circle(25, 34, 3, Hex("#7a4a00")); painter.Circle(39, 34, 3, Hex("#7a4a00"));
                    break;
                case "coin":
                    painter.Circle(32, 32, 20, Hex("#d98e00"));
                    painter.Circle(32, 32, 16, Hex("#ffd83d"));
                    painter.Circle(32, 32, 9, Hex("#ffe98a"));
                    break;
                case "pipe":
                    painter.Rect(10, 0, 54, 64, Hex("#1e9e46"));
                    painter.Rect(18, 0, 32, 64, Hex("#27c457"));
                    painter.Rect(2, 48, 62, 64, Hex("#1e9e46"));
                    painter.Rect(6, 56, 58, 62, Hex("#35d968"));
                    break;
                case "question":
                    painter.Rect(2, 2, 62, 62, Hex("#f5a623"));
                    painter.Rect(8, 8, 56, 56, Hex("#ffb84d"));
                    painter.Rect(26, 34, 38, 52, Color.white);
                    painter.Rect(26, 14, 38, 26, Color.white);
                    break;
                case "question-used":
                    painter.Rect(2, 2, 62, 62, Hex("#9b6a43"));
                    break;
                case "brick":
                    painter.Rect(0, 0, 64, 64, Hex("#b85c38"));
                    painter.Rect(0, 20, 64, 24, Hex("#7a3a20"));
                    painter.Rect(0, 42, 64, 46, Hex("#7a3a20"));
                    painter.Rect(30, 0, 34, 20, Hex("#7a3a20"));
                    painter.Rect(14, 24, 18, 42, Hex("#7a3a20"));
                    painter.Rect(46, 24, 50, 42, Hex("#7a3a20"));
                    break;
                case "fireball":
                    painter.Circle(32, 32, 20, Hex("#ff7a1a"));
                    painter.Circle(38, 38, 11, Hex("#ffd83d"));
                    break;
                default:
                    if (name.StartsWith("powerup-"))
                    {
                        string type = name.Substring("powerup-".Length);
                        if (type == "starman") painter.StarShape(32, 32, 27, Hex("#ffd83d"), Hex("#e07b00"));
                        else if (type == "shell")
                        {
                            painter.Circle(32, 26, 24, Hex("#2878e8"));
                            painter.Circle(32, 28, 14, Color.white);
                        }
                        else
                        {
                            var cap = type == "fire" ? Hex("#ff7a1a") : type == "mini" ? Hex("#2878e8") : Hex("#e63b32");
                            painter.Rect(18, 6, 46, 30, Hex("#ffe3c2"));
                            painter.Circle(32, 34, 24, cap);
                            painter.Circle(22, 42, 6, Color.white); painter.Circle(42, 46, 7, Color.white);
                            painter.Circle(26, 18, 3, Color.black); painter.Circle(38, 18, 3, Color.black);
                        }
                    }
                    else
                    {
                        painter.Rect(0, 0, size, size, Color.white);
                    }
                    break;
            }

            tex.SetPixels(painter.Pixels);
            tex.Apply();
            tex.filterMode = FilterMode.Bilinear;
            return Sprite.Create(tex, new Rect(0, 0, size, size), new Vector2(0.5f, 0.5f), size);
        }

        static void DrawHero(Painter painter, Color cap)
        {
            var skin = Hex("#ffcf9e");
            var overalls = Hex("#2456c8");
            var shoes = Hex("#6b3410");
            painter.Rect(24, 4, 42, 14, shoes); painter.Rect(54, 4, 72, 14, shoes);          // shoes
            painter.Rect(28, 12, 44, 34, overalls); painter.Rect(52, 12, 68, 34, overalls);  // legs
            painter.Rect(26, 30, 70, 56, overalls);                                  // body
            painter.Rect(20, 44, 32, 66, cap); painter.Rect(64, 44, 76, 66, cap);            // arms
            painter.Circle(24, 42, 8, Color.white); painter.Circle(72, 42, 8, Color.white);  // gloves
            painter.Circle(48, 68, 20, skin);                                        // head
            painter.Circle(66, 64, 7, skin);                                         // nose
            painter.Circle(54, 72, 3.5f, Color.black);                               // eye
            painter.Rect(26, 80, 70, 92, cap);                                       // cap
            painter.Rect(44, 74, 80, 82, cap);                                       // brim
            painter.Circle(48, 86, 7, Color.white);                                  // emblem
        }

        class Painter
        {
            readonly int size;
            public readonly Color[] Pixels;

            public Painter(int size)
            {
                this.size = size;
                Pixels = new Color[size * size];
                for (int i = 0; i < Pixels.Length; i++) Pixels[i] = Color.clear;
            }

            void Set(int x, int y, Color color)
            {
                if (x >= 0 && x < size && y >= 0 && y < size) Pixels[y * size + x] = color;
            }

            public void Rect(int x0, int y0, int x1, int y1, Color color)
            {
                for (int y = y0; y < y1; y++)
                    for (int x = x0; x < x1; x++) Set(x, y, color);
            }

            public void Circle(float cx, float cy, float r, Color color)
            {
                for (int y = 0; y < size; y++)
                    for (int x = 0; x < size; x++)
                        if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) Set(x, y, color);
            }

            public void StarShape(float cx, float cy, float r, Color fill, Color outline)
            {
                for (int y = 0; y < size; y++)
                for (int x = 0; x < size; x++)
                {
                    float dx = x - cx, dy = y - cy;
                    float dist = Mathf.Sqrt(dx * dx + dy * dy);
                    float angle = Mathf.Atan2(dy, dx);
                    float starR = r * (0.72f + 0.28f * Mathf.Cos(angle * 5f));
                    if (dist <= starR) Set(x, y, dist > starR - 4 ? outline : fill);
                }
            }
        }
    }
}
