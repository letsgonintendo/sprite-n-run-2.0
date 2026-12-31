# Bericht — online-132
- Hurtbox Frame: CHAR_FRAME_BOX Alpha>128 je einzelnem Frame (96x19), Draw und Hurtbox waehlen denselben Frame (frameForState, _frameT aus step). Keine Sequenz-Envelope mehr.
- Grab Waffen: GRAB_POSE_SPEC war nicht verdrahtet - jetzt zeichnet Grab je Charakter eigene Posen (Bogen/Saebel/Schwert/Katana/Aexte bleiben in Greifhand), Hurtbox folgt.
- Portraet Skalen: sichtbarer Inhalt auf 104 normiert statt Dateigroesse, Fussanker/Content-Mitte korrigiert.
- Bot9 Sprite Rennen A/B (16 Seeds je Stufe, 45s): Wegkosten Hoehe x2,2 = vs9 6-10, x1,55 = 8-5-3, Luftlinie = 11-5 (Sprites 61:28). Wegkosten verworfen. Luftlinie gesamt: vs9 11-5-0, vs8 9-5-2, vs7 7-5-4, vs5 7-8-1. Ehrlich: vs5 weiter hinten, Bot10 nicht unbesiegbar, hohe Seed-Varianz.
- Separation: Wurf-/Knock-Flight-Stun nicht mehr gegen Knockback geschoben (Rueckwurf/Air-Throw wieder exakt).
- Worker Deploy: wrangler deploy ok, Version 507df30b, /health 200. Online-131-Worker-Fixes (stale Same-Role, Rate 120) jetzt live.
- Tests 112/112 docs+web.
Ehrlich offen: Bot10 vs5, Frame-Phasen Recovery, Zwei-Geraete Voice.
