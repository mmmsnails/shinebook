# Shinebook

A scheduling, jobs, bids and invoicing app for a cleaning business. It runs in the browser on iPhone and iPad.

- `docs/` is the built site. GitHub Pages serves this folder.
- Source is in the top folder and `web/`. After a change, run `npm install`, `npm test`, then `npm run build`.
- `firestore.rules` protects the data. After changing it, publish it in Firebase under Firestore Database, Rules.

No job or customer data is stored in this repository. The Firebase values in `web/firebase-config.js` are public identifiers, not passwords.

Crew logins read only a filtered copy of their jobs (`books/*/sites`), kept up to date by the owner's devices. `L.crewJob` and `L.crewVisit` in `logic.js` list the fields that are copied. Leave a field off those lists to keep it private.

Alarm codes, entry details, customer contacts and files are kept apart in `sites/*/parts`, and the rules release each one only to people whose role allows it (`can` on their crew record). `L.ROLES` lists the roles.
