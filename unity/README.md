# Star Battle – Unity Edition

Star Battle als **Unity-Projekt** (C#), gebaut für **WebGL im Browser**
und später iOS/Android/PC aus derselben Codebasis.

## Warum Unity statt Unreal?

- **Unreal** hat den HTML5-/Browser-Export vor Jahren eingestellt;
  Browser-Spiele sind damit praktisch nicht mehr möglich. Unreal ist
  auf große 3D-Spiele ausgelegt und für ein 2D-Battle-Spiel überdimensioniert.
- **Unity** exportiert offiziell nach WebGL (Browser), iOS, Android und PC.
  Für ein 2D-Jump-’n’-Run mit Online-PvP-Plänen ist das die passende Engine.

## Projektstruktur

```
Assets/
  Scenes/Main.unity        Leere Szene mit Bootstrap-Komponente
  Scripts/
    GameConfig.cs          Physik-Tuning + Match-Optionen
    CourseData.cs          5 Kurse (Grasland, Untergrund, Eis, Röhren, Burg)
    Simulation.cs          Spielregeln & Physik (ohne Unity-Abhängigkeit,
                           120-Hz-fixed-step, später online-fähig)
    PlaceholderArt.cs      Prozedurale Platzhalter-Sprites (austauschbar)
    Bootstrap.cs           Baut alles zur Laufzeit: Kameras, Welt, HUD,
                           Menü, Minimap, Touch-Controls, Sound
  Editor/BuildScript.cs    Headless-WebGL-Build für CI
.github/workflows/         GitHub Actions: WebGL-Build + GitHub Pages
```

Es werden keine Prefabs oder externen Assets gebraucht: Die Szene startet
`Bootstrap`, das den Rest erzeugt. Eigene Grafiken später in
`PlaceholderArt.Get(name)` per Name einhängen (`hero1`, `walker`, `star`, …).

## Im Browser spielen (WebGL-Build)

Der Build braucht einmalig die Unity-Engine (kostenlose Personal-Lizenz).
Zwei Wege:

### A) Lokal mit Unity Hub
1. Unity Hub installieren, Editor **6000.0 LTS** mit Modul **WebGL Build Support**.
2. Dieses Projekt in Unity Hub öffnen („Add project from disk“).
3. File → Build Settings → Plattform **WebGL** → Switch Platform → Build.
4. Den Build-Ordner über einen lokalen Server öffnen
   (z. B. `npx serve Builds/WebGL`), nicht per `file://`.

### B) Automatisch per GitHub Actions (empfohlen)
Der Workflow `.github/workflows/unity-webgl.yml` baut bei jedem Push
die WebGL-Version und veröffentlicht sie auf GitHub Pages.
Einmalige Einrichtung:

1. Kostenloses Unity-Konto + Personal-Lizenz aktivieren.
2. Im GitHub-Repo unter Settings → Secrets → Actions anlegen:
   `UNITY_LICENSE` (Inhalt der `.ulf`-Lizenzdatei), `UNITY_EMAIL`,
   `UNITY_PASSWORD`. Anleitung: https://game.ci/docs/github/activation
3. Settings → Pages → Source: **GitHub Actions**.

Danach ist das Spiel unter `https://<user>.github.io/<repo>/` im Browser
spielbar, auf PC und Handy.

## Steuerung

| Aktion | Spieler 1 | Spieler 2 |
| --- | --- | --- |
| Laufen | `A` / `D` | `←` / `→` |
| Springen | `W` | `↑` |
| Ducken / Ground Pound | `S` | `↓` |
| Rennen | `Shift` links | `Shift` rechts |
| Aktion (Feuerball/Panzer-Dash) | `F` | `L` |
| Item benutzen | `G` | `K` |

Touch-Buttons erscheinen auf Mobilgeräten. `P`/`Esc` = Pause, `R` = Neustart.

## Regeln

Wie im DS-Battle-Mode: Sterne 3/5/10, Rundensiege 1/2/3, Leben 3/5/∞,
nächster großer Stern nach 10 Sekunden, Münzen/`?`-Blöcke resetten,
Item-Slot, Stomp −1 Stern, Ground Pound −3, Körperkontakt beide −1.
Custom Moves (Long Jump + Backflip) im Menü zuschaltbar.
