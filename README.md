# Ticker Monster

A Windows 98-style spreadsheet game. Tick **Delete?** on every `Deviant########` row, and leave the rows starting with `ZZ` alone. Every wrong tick adds +2s on the spot, and ticking the last row (always a `Deviant` row) stops the clock. Rows still wrong at that point lower your accuracy.

## Run locally
Open `index.html` in a browser.

## Publish on GitHub Pages
1. Create a new GitHub repository and push these files to it.
2. In the repository, go to **Settings → Pages**.
3. Under **Source**, choose **Deploy from a branch**, then pick `main` and `/ (root)`.
4. After about a minute the game is live at `https://<your-username>.github.io/<repo-name>/`.

## Updating
When you change `game.js` or `style.css`, bump the `?v=` number on their links in `index.html` (e.g. `?v=3` → `?v=4`) so players' browsers fetch the new files instead of an old cached copy.

## Tweaking
The settings at the top of `game.js` control row count, penalty, ticker list and team names.

## Leaderboard
Phones and tablets play 35 rows and desktops play 100, each with its own leaderboard tab. Scores are shared by everyone who plays, stored in a Supabase table called `scores`. Players can add scores and read the top 10, but can't edit or delete them. To remove a score or clear the board, use the Table Editor in the Supabase dashboard.
