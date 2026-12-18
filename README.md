# Kenobi Master League – Firebase-Testversion

GitHub-Pages-Website mit zentraler Firebase-Cloud-Firestore-Datenbank. Kein PHP und kein eigener Server erforderlich.

## Funktionen

- Öffentliche Anmeldung mit Fahrername, GT3-Fahrzeug und gewünschter Startnummer 2–99
- Gemeinsames, automatisch aktualisiertes Fahrerfeld
- Zentrale Reservierung einer Startnummer über eine Firestore-Transaktion
- Öffentliche Anzeige von Name, Fahrzeug, Nummer und Anmeldestatus
- E-Mail und Discord werden getrennt gespeichert und sind nur für Admins lesbar
- Admin-Login über Firebase Authentication (E-Mail/Passwort)
- Anmeldungen freigeben oder ablehnen (bei Ablehnung wird die Nummer wieder frei)
- Rennkalender und Ergebnisse zentral verwalten
- Meisterschaftspunkte werden aus den manuell eingegebenen Ergebnissen aufsummiert

## 1. Firebase-Projekt erstellen

1. Öffne https://console.firebase.google.com/
2. Erstelle ein Projekt, z. B. `kenobi-master-league`.
3. Füge unter **Projektübersicht > App hinzufügen > Web** eine Web-App hinzu.
4. Kopiere die angezeigte Firebase-Konfiguration.
5. Trage die Werte in `firebase-config.js` ein. Die Konfiguration darf im Frontend stehen; sie ist kein Passwort. Die Firestore-Sicherheitsregeln sind entscheidend.

## 2. Firestore aktivieren

1. In Firebase links **Datenbanken & Speicher > Firestore Database** öffnen.
2. Datenbank erstellen (Produktionsmodus ist in Ordnung).
3. Region auswählen. Für eine deutsche Community ist eine EU-Region sinnvoll.
4. Den Inhalt von `firestore.rules` in den Reiter **Regeln** kopieren und veröffentlichen.

**Wichtig:** Nicht die offenen Testmodus-Regeln `allow read, write: if true` verwenden.

## 3. Admin-Konten anlegen

1. Firebase > **Authentication > Sign-in method** öffnen.
2. **E-Mail/Passwort** aktivieren.
3. Unter **Users** die Admin-Konten hinzufügen (z. B. für die Rennleitung).
4. Für jedes Admin-Konto die UID kopieren.
5. In `firestore.rules` in `isAdmin()` die Platzhalter-Zeile `"ADMIN_UID_HIER_EINTRAGEN"` durch die echten UIDs ersetzen, z. B.:

```js
request.auth.uid in [
  "uid-von-admin-1",
  "uid-von-admin-2",
  "uid-von-admin-3"
];
```

6. Regeln erneut veröffentlichen.

Die Website zeigt den Admin-Login. Nur UIDs, die in den Regeln stehen, können Anmeldungen verwalten, Kontaktdaten lesen und Rennen/Ergebnisse bearbeiten.

## 4. Auf GitHub veröffentlichen

1. ZIP entpacken.
2. Alle Dateien in ein neues GitHub-Repository hochladen.
3. In GitHub **Settings > Pages** öffnen.
4. **Deploy from a branch** auswählen.
5. Branch `main`, Ordner `/ (root)` auswählen und speichern.
6. Die GitHub-Pages-Adresse öffnen.

`index.html`, `style.css`, `app.js` und `firebase-config.js` müssen im selben Verzeichnis liegen.

## 5. Testablauf

1. Website öffnen und eine Testanmeldung mit einer freien Nummer einreichen.
2. Website in einem zweiten Browser oder privaten Fenster öffnen. Die Anmeldung muss dort ebenfalls erscheinen.
3. Dieselbe Startnummer erneut anmelden. Das muss abgelehnt werden.
4. Als Admin einloggen und Anmeldung freigeben.
5. Eine Testanmeldung ablehnen. Die Startnummer wird damit wieder frei.
6. Testtermin und Ergebnis anlegen. Kalender und Tabelle müssen sich automatisch aktualisieren.

## Datenstruktur

- `registrations/{startnummer}` – öffentliche Fahrerangaben
- `registrationPrivate/{startnummer}` – private Kontaktangaben
- `events/{eventId}` – Renntermine
- `results/{resultId}` – Ergebnisse und manuell eingetragene Punkte

Startnummern sind Dokument-IDs (z. B. `12`). Die öffentliche und private Registrierung werden in einer atomaren Transaktion geschrieben. Dadurch kann eine Startnummer nicht gleichzeitig doppelt reserviert werden.

## Hinweise zur Testphase

- Nur Testdaten verwenden, bis Datenschutztexte, Impressum und Abläufe final geprüft sind.
- Die Firebase-Web-Konfiguration ist öffentlich sichtbar. Das ist normal. Niemals Service-Account-Schlüssel oder private Admin-Zugangsdaten in GitHub hochladen.
- Firestore-Abrechnung und Nutzung im Firebase-Konsolenbereich beobachten. Der kostenlose Spark-Tarif hat Nutzungsgrenzen.
- Für späteren Livebetrieb sind zusätzlich Missbrauchsschutz, Monitoring und eine geprüfte Datenschutz-/Impressumsseite sinnvoll.
- Die Punkteverteilung wird nicht erfunden: Die Rennleitung trägt die gemäß finalem Reglement vergebenen Punkte ein; die Website summiert sie.
- Bei Ablehnung löscht die Adminoberfläche den öffentlichen und privaten Registrierungsdatensatz und gibt so die Nummer frei.

## Fehlerbehebung

- **`Missing or insufficient permissions`:** Firestore-Regeln prüfen. Für Adminaktionen prüfen, ob die angemeldete UID in `isAdmin()` eingetragen und die Regel veröffentlicht ist.
- **Login nicht möglich:** E-Mail/Passwort-Anmeldung in Firebase Authentication aktivieren und Adminbenutzer anlegen.
- **`auth/unauthorized-domain`:** Die GitHub-Pages-Domain in Authentication > Settings > Authorized domains eintragen.
- **Website bleibt bei Firebase-Konfiguration stehen:** `firebase-config.js` auf vollständige Werte prüfen.
- **Anmeldung schlägt fehl:** Firestore Database muss aktiviert sein; Regeln müssen die beiden zusammengehörigen Dokumente erlauben.

## Projektstruktur

- `index.html` – Website
- `style.css` – Gestaltung
- `app.js` – Firebase-Anbindung und Funktionen
- `firebase-config.js` – Firebase-Webkonfiguration
- `firestore.rules` – Datenbank-Sicherheitsregeln
