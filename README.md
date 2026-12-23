# Shinebook

A scheduling, jobs, bids and invoicing app for a cleaning business. It runs in the browser on iPhone and iPad.

- `docs/` is the built site. GitHub Pages serves this folder.
- Source is in the top folder and `web/`. After a change, run `npm install`, `npm test`, then `npm run build`.
- `firestore.rules` protects the data. After changing it, publish it in Firebase under Firestore Database, Rules.

No job or customer data is stored in this repository. The Firebase values in `web/firebase-config.js` are public identifiers, not passwords.
