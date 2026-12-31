# online-142 – Restposen Neugenerierung Wikingerin/Magierin/Leon

- Wikingerin: kompletter Atlas (96 Frames) + Portrait neu generiert als Edit der
  Originalposen: geschlossene Teal/Bronze-Kriegsmaske nur Augenschlitz, kein
  Haar, keine Haut, segmentierte Rüstung/Tuch/Fellcape, Hörnerhelm, eine Axt.
  Normalisiert: 0 Kanten-Frames, Fußanker einheitlich.
- Magierin: 24 neue Posen (kurze Maske bis Hals statt Schleier bis Brust,
  kein Gesicht/Haut, nur Augen+Haare, Kristall-Rüstung sichtbar, echter
  Seitkick/Grab/Slide) auf alle 96 Atlas-Indizes gemappt, keine alten
  Schleier-Frames mehr; Sequenz-Overrides auf neue Indizes zurückgesetzt.
  Portrait aus neuer Idle-Pose.
- Leon: Slide 54-59 neu liegend (Kopf auf Arm, Beine gestreckt, kein
  eingebackener Bodenschatten), Drink 93-95 mit Dose in der Hand am
  Maskenrand. Neutralkick nutzt keine Slide-Pose mehr.
- CHAR_FRAME_BOX/CHAR_STATE_BOX für alle drei aus neuen Atlanten
  Alpha-gemessen (Hurtbox = gezeichneter Frame), Asset-Version online-142,
  SW-Asset-Cache v6.

Ehrlich: generierte Posen, kein Rig/Mesh, nicht frame-exakt. Magierin hat
24 Grundposen statt 96 eigener Zwischenposen (Wiederholung im Mapping),
Wikingerin dunkler/massiger als Original, einzelne Posen weiter schwach
(31/53/59/60/66/73/90). Kein iPhone-/Zwei-Geräte-Test; Leon-Playtest
entscheidet.
