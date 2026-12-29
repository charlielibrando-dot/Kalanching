# Kalanching

Offline-first na digital logbook para sa totoong alkansya. Hindi ito e-wallet o bangko.

**Stack:** Ionic 9, Angular 22, TypeScript, Capacitor 9, SQLite.

## Status
| Item | Estado |
|---|---|
| Logic tests (`npm test`) | 11/11 pasado |
| Browser end-to-end (SQLite via sql.js) | pasado |
| Android project | na-generate |
| APK build | **hindi pa nasusubukan** (walang access sa Android SDK noong ginawa) |
| Native SQLite, notifications, share sheet, icon at splash sa device | **hindi pa nasusubukan** |

## Kailangan
- Node.js **24** o mas bago
- Android Studio (latest) at JDK 21
- Android 8.0 (API 26) pataas na phone

## I-run sa computer
    npm install
    npm start          # http://localhost:4200
    npm test
    npm run build && python3 tests/e2e/flow.py   # kailangan: pip install playwright && playwright install chromium

## I-run sa Android phone
1. Sa phone: Settings > About phone > i-tap ang Build number nang 7 beses, tapos i-on ang USB debugging.
2. `npm install`
3. `npm run android` (build, sync, bubukas ang Android Studio)
4. Ikabit ang phone, piliin sa device list, pindutin ang Run.

APK lang: `npm run sync`, tapos `cd android && ./gradlew assembleDebug` (Windows: `gradlew.bat assembleDebug`).

**Walang Android Studio:** i-push ang folder na ito (bilang root) sa isang GitHub repo. Sa Actions tab, hintayin ang "Android debug APK" at i-download ang artifact.

**iOS (sa susunod):** `npm i @capacitor/ios && npx cap add ios` sa Mac. Kailangan pa ng sariling icon at splash.

## Folder structure
    src/app/core/        models, money, repository (business logic)
    src/app/core/db/     schema, Capacitor SQLite driver, sql.js driver
    src/app/services/    store, ui feedback, reminders, backup files
    src/app/shared/      money pipe, progress, empty state, history row
    src/app/pages/       screens
    src/assets/          branding, illustrations, currency, sounds
    scripts/             make_assets.py (gumagawa ng lahat ng assets)
    tests/               core.test.ts, e2e/flow.py
    android/             Capacitor Android project

## Mga desisyon
- **Pera:** buong piso, integers lang.
- **Pangalan:** optional, naka-save lang sa phone (kasama sa backup). May offline register: PIN (4 hanggang 6 na numero) at security question, isang user kada phone. May Logout at Exit sa Settings (Android lang nagsasara ang Exit).
- **Balance:** laging kinukuwenta mula sa denomination inventory, sa loob ng parehong SQLite transaction. May CHECK constraints laban sa negative.
- **Doble tap:** may ID ang bawat submission kaya isang beses lang mase-save.
- **Undo/Delete:** binabaligtad ang eksaktong items; nananatili ang record bilang "binawi". Hindi puwede sa saradong cycle.
- **Delete ng alkansya:** puwede lang kung walang records. Kung meron, archive.
- **Completed:** automatic kapag naabot ang target.
- **Hide Balance:** naka-mask ang naka-save na halaga, pati dami ng bawat barya/bill. Kita pa rin ang tina-type mo sa Hulog/Bawas/Harvest.
- **Web vs phone:** native SQLite sa phone; sql.js (SQLite din) sa browser. Walang localStorage para sa records.
- **Android auto backup:** naka-off para walang records na napupunta sa cloud.

## Checklist
Tested sa browser/tests: maraming alkansya, create/edit, Hulog, Bawas at validation, undo, breakdown, progress, harvest (sakto/sobra/kulang), new cycle, archive only, history at type/date filters, themes, hide balance, backup/restore, persistence, 320px layout.

Ginawa pero kailangang i-test sa phone: reminders, sounds, share sheet ng backup, custom photo, app icon, splash.

Testing sa phone:
- [ ] Gumawa ng alkansya, mag-Hulog at Bawas, isara ang app, buksan ulit
- [ ] Mag-set ng reminder 2 minuto mula ngayon
- [ ] Export (i-save sa Drive/Files), tapos Restore
- [ ] Tunog, custom photo, icon, splash, light at dark

## Known limitations
- Hindi naka-encrypt ang database at backup file. Ang PIN ay pang-lock ng screen lang; hindi kasama sa backup.
- Nagla-lock ulit kapag 30 segundo o higit na wala sa app. Puwedeng makita ang huling screen sa recent apps.
- Walang recovery kapag nakalimutan ang PIN at ang sagot sa security question.
- Debug APK lang; kailangan ng signing key para sa Play Store.
- Ang reminders ay puwedeng ma-delay ng battery saver ng phone.
- Walang PNG/WebP o animation files: SVG at CSS ang gamit. Fonts galing sa `@fontsource/nunito` (SIL OFL). Icons: Ionicons (MIT). Ang ibang assets ay original para sa project na ito.
- `src/assets/branding/app-icon/icon.svg` ang source ng Android icons.
