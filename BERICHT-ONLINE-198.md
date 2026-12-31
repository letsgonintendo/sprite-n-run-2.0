# online-198 Map-Editor Rundung korrigiert

## Korrektur
- Leon: ganze Pixel ab .5 nach oben runden und
  darunter abrunden.
- online-197 hatte falsch `.5 immer nach unten`
  umgesetzt und im Bericht behauptet.
- `roundHalfDownPixel` wurde durch
  `roundHalfUpPixel` ersetzt.
- Gilt für manuelle Auflösung, gelockte
  Verhältnis-Rechnung und heruntergerechnete
  Anzeige in Breite und Höhe.
- Beispiele: 2,49 -> 2, 2,5 -> 3,
  801,5 -> 802, 388,5 -> 389.
- Test `online197.mjs` auf die korrekten
  Grenzfälle angepasst; docs und web synchron.
