# Sprite n Run als native App (iOS & Android)

Das Spiel ist mit [Capacitor](https://capacitorjs.com) als native App
vorbereitet. Derselbe Code läuft im Browser, als PWA und als echte App.

## Was schon eingerichtet ist

- Capacitor-Projekte für **iOS** (`ios/`) und **Android** (`android/`)
- App-Name „Sprite n Run“, App-ID `com.leon.starbattle`
  (vor Store-Veröffentlichung ggf. eigene Domain verwenden)
- **Querformat** erzwungen, Statusleiste versteckt, Vollbild
- **Haptik** bei Stomp, Ground Pound, Stern und Sieg
  (`src/native.js`, im Browser automatisch deaktiviert)
- App-Icon und Splash-Screen (`resources/icon.png`, `resources/splash.png`)
- Offline spielbar, Touch-Controls, 16:9

## Nach jeder Code-Änderung

```bash
npm install        # einmalig
npm run cap:sync   # Web-Code in die nativen Projekte kopieren
```

## Auf Leons iPhone installieren

Apple erlaubt iOS-Builds nur über einen Mac mit Xcode:

1. Projekt auf einen Mac kopieren (oder per GitHub klonen).
2. `npm install && npm run cap:sync`
3. `npm run cap:ios` öffnet Xcode.
4. iPhone per Kabel verbinden, in Xcode als Ziel wählen.
5. Unter „Signing & Capabilities“ die eigene Apple-ID als Team wählen.
6. ▶ Run drücken – die App landet auf dem iPhone.

Mit kostenloser Apple-ID läuft die App 7 Tage, danach erneut aus Xcode
installieren. Für TestFlight/App Store braucht es den Apple Developer
Program Account (99 $/Jahr).

Ohne Mac geht es über Cloud-Build-Dienste (z. B. Codemagic, Ionic
Appflow) oder GitHub Actions mit macOS-Runner – dafür muss das Projekt
zuerst auf GitHub liegen.

## Android

1. Android Studio installieren.
2. `npm run cap:android` öffnet das Projekt.
3. Handy per USB (USB-Debugging) oder Emulator wählen, ▶ Run.
4. Für eine teilbare APK: Build → Build App Bundle(s)/APK(s).

## Vor der Store-Veröffentlichung

- [ ] Eigene finale Assets statt Platzhalter (`assets/README.md`)
- [ ] App-ID final festlegen, Version erhöhen (`package.json`)
- [ ] Screenshots, Beschreibung, Datenschutzangaben
- [ ] Apple Developer / Google Play Console Account
