# Year Jar

One moment a day, dropped into a jar you share with your friends. On New Year's Eve, you open it together.

Live at https://jordankyee-star.github.io/year-jar/ (GitHub Pages). Phones can add it to the Home Screen.

## What's where

| Path | What it is |
| --- | --- |
| `index.html`, `css/`, `js/` | The app. Plain JavaScript modules, no build step. |
| `js/logic.js`, `js/prompts.js` | Dates, streaks, recaps, and the daily sparks. |
| `js/api.js`, `js/config.js` | Talking to Supabase. The key in `config.js` is the public one. |
| `js/demo.js` | The made-up crew behind "Look inside a demo jar". |
| `sql/001_init.sql` | The database: tables, privacy rules, photo storage. |
| `sw.js` | Offline support. |

## Trying it on a computer

```
node serve.js            # http://localhost:8775, add ?demo=1 for the demo jar
npm install              # once, for the database tests
npm test                 # rules, sparks and database privacy checks
npm run backend          # a stand-in for Supabase, then open ?backend=http://localhost:54321
```

`?as=name` keeps a second test person apart in the same browser. `?demo=1&on=2027-12-31` stands on another day.

## Changing it

1. Edit, then run `npm test`.
2. Bump `CACHE` in `sw.js` so installed copies pick up the change.
3. Commit and push; GitHub Pages updates in a minute or two.

Setting up the database from scratch: make a Supabase project, run `sql/001_init.sql` in its SQL editor, turn on
anonymous sign-ins (Authentication, Sign In / Providers), and put the project URL and publishable key in `js/config.js`.
