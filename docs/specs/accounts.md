# Accounts: signing in, people and who did what

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

A small team shares one Accountable. Everyone signs in, sees the same data and can do everything: there are no roles or permissions.

## People

- People are added in Supabase's dashboard, with an email and a password. There's no sign-up page, and sign-ups are turned off in Supabase, so nobody can make their own account.
- **A person's name** is the display name set on their user in Supabase's dashboard, read from the user's metadata as `display_name`, then `full_name`, then `name`. Without any of them, it's the part of their email before the @, as it's written, such as `priya.shah`.
- **Initials** come from the name: the first letter of its first and last parts, in capitals, where parts are split at spaces, dots, hyphens and underscores. "Priya Shah" and `priya.shah` are both "PS". A name of one part gives one letter: `priya` is "P".
- A name changed in Supabase shows everywhere after Accountable receives a refreshed token with the new name. An older token cannot replace the newer name, even if it is still valid.
- Someone removed from Supabase can't sign in any more, but their name stays on the records they added or changed. A session they already have keeps working until its token expires (Supabase's default is an hour), because the backend checks each token itself rather than asking Supabase on every request.
- To cut off old tokens sooner, rotate the Supabase signing key and revoke the previous key. Accountable's key list expires after five minutes and is fetched again on the next key lookup. Supabase's endpoint can also return a cached list. To clear Accountable's cache sooner, restart the service after the Supabase JWKS endpoint stops listing the revoked key. Tokens signed with the replacement key can still work.

## Signing in

- Signed out, every address shows the sign-in screen, and every API route refuses with a 401 and "Sign in to continue". The only routes open to anyone are the health check and the settings the browser needs to sign in (the Supabase address and the publishable key, which are public by design), and, only when signing in locally, the route that gives a made-up teammate's token.
- The sign-in screen asks for an email and a password, with a "Sign in" button. Its look is in `look-and-feel.md`.
- A wrong email or password shows "That email and password don't match." under the form, without saying which one was wrong. The password field is cleared and the email is kept.
- Signing in goes to the address that was asked for, or to the dashboard.
- **Staying signed in:** a reload, a new tab or reopening the browser keeps you signed in until you sign out. Supabase renews the session on its own while you use the app. A temporary renewal failure shows a retryable connection error and keeps the session available for retry.
- **When a session ends anyway**, such as when a removed person's last token expires, the next request is refused, and the sign-in screen shows with "Your session has ended. Sign in again." Signing in goes back to the same page.
- **Signing out** in the user menu ends the session, clears in-memory CRM data in every open tab sharing the session, and shows the sign-in screen.
- **The token:** the browser holds only the publishable key and sends the person's session token with every protected API request. The backend checks the token before reading the request body and takes the person's identity from verified token claims.

## Who added it and who last changed it

- Every organization, contact, deal and activity records who added it and who last changed it, with when, as Accountable keeps its created and updated times.
- **A change** is any save to the record: editing it, moving a deal on the pipeline (between or within columns), marking a follow-up done, or a change made by a rule. When a won deal makes its main contact a customer, the contact was last changed by the person who won the deal. When deleting an organization or contact removes a link from a surviving record, the person who deleted it is the surviving record's last editor.
- Stage changes don't record who made them. A deal's last change does.
- Where it shows is in `tables-and-pages.md`: on each record page, and on each activity in a timeline.

## The user menu

- Every page's header ends with a round button showing your initials. Its accessible name is "Account: Priya Shah".
- It opens a menu with:
  1. Your name, with your email under it.
  2. **Theme:** Light, Dark and System, with a tick on the current one. Choosing one applies it at once and keeps the menu open. How each looks is in `look-and-feel.md`.
  3. **Sign out.**
- The menu works with the keyboard like the other menus: Enter, Space or the arrow keys open it, the arrow keys move through it, Escape closes it and gives the focus back to the button.

## Signing in locally, for development and the tests

`npm run dev` and the tests never touch Supabase and need no password:

- **Made-up teammates:** the local database has three: Priya Shah, Tom Ellis and Ana Costa, with emails at `example.com`. The sample data is added and changed by them (see `sample-data.md`).
- **The local sign-in screen** shows "Sign in as" with a button for each teammate, and the line "Local sign-in for development. No password needed." It looks like the real sign-in screen otherwise.
- Local sign-in gives a token that the local backend checks on every request, the same as a Supabase token, so a request without one is refused there too. Its key is kept next to the local database file, so you stay signed in when `npm run dev` restarts.
- **It's only ever on when `npm run dev` or the tests start the app.** `npm start` and Render always sign in with Supabase, and refuse to start without the three Supabase settings. Local sign-in itself refuses to start with a database address set, or on Render, so it can never reach the web.
- **If Supabase's signing keys can't be fetched** to check a token, the request gets a 503 with "Can't check your sign-in right now. Try again in a moment.", not a 401, so a passing network problem never signs anyone out.
- The end-to-end tests and ui-check sign in this way, so they need nobody's real password and CI needs no secrets.
