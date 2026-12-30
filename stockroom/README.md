# Stockroom

Private inventory, label and invoice app. **Milestone 1 of 6:** login, database and backup export.

## Run it on this computer

In this folder:

1. `npm install` (first time only)
2. Copy `.dev.vars.example` to `.dev.vars` and change the password in it to your own, 16 characters or more (first time only).
3. `npm run dev`, then open http://localhost:8790. Keep that window open while you use the app.

Only this computer can open it. `npm test` runs the checks on a separate, throwaway database.

**Where the records are:** in the hidden `.wrangler` folder here, only on this computer. They are never uploaded to GitHub,
so GitHub is a copy of the code, not a backup of the business. Don't delete `.wrangler`, and don't run `git clean -x`.

## Put it online later (optional)

Only needed to use it from a phone. The online database starts empty: records on this computer do not move over by themselves.
Step 3 also points the app here at a new, empty local database, so export a backup first.

1. `npx wrangler login` and approve it in the browser.
2. `npx wrangler d1 create stockroom`. If it offers to edit the config for you, say no.
3. Copy the `database_id` it prints into `wrangler.jsonc`, in place of `local-only`.
4. `npm run deploy`. It creates the tables, then prints the app's address.
5. `npx wrangler secret put PASSWORD` and type a password of 16 characters or more. Until you do, the app stays locked.
6. iPhone: open the address in Safari, then Share > Add to Home Screen.

## Update it

Export a backup first. On this computer, stop the app and run `npm run dev` again. Online, `npm run deploy`.

## Password

On this computer, edit `.dev.vars` and restart the app. Online, run step 5 again. Either way it logs out every device. A login lasts 30 days.

## Back up

**Export everything** saves a zip with `stockroom-backup.json` (the full copy) and a CSV per table that has data.
Keep it private, because it will hold customer details.

There is no restore button yet. It comes in milestone 6 with a full restore test, so don't rely on the export alone before then.
Once online, Cloudflare can also rewind the database up to 7 days: D1 > stockroom > Time Travel.
