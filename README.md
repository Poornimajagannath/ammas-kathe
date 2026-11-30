# Amma's Kathe

A quiet picture-book story for Samaya. The phone fills with one painting at a time. She taps the picture to begin, drops three pebbles into the pot, watches the crow drink, and ends at a glass of water she can try for real.

No accounts, no server, and no analytics. Words typed in the parent corner stay in this phone's `localStorage`.

## Run it

```bash
npm install
npm run dev
```

Open [http://127.0.0.1:4731](http://127.0.0.1:4731). The page is plain HTML, CSS, and JavaScript, so it can be published as a static site with no build step.

```bash
npx playwright install chromium
npm test
```

## For Amma

The paintings are `img/crow-intro.webp`, `img/crow-drinking.webp`, and `img/crow-experiment.webp`.

Until you record, the story uses soft sounds. Put your voice in these files and keep the names:

- `audio/crow-intro.m4a`
- `audio/crow-ending.m4a`
- `audio/crow-experiment.m4a`

The ring in the top corner opens the parent corner. Press and hold it. A quick tap does nothing. From there you can see which recordings are ready, and keep a list of words she said (`ammas-kathe.words` on this phone).

Stories in `data/stories.json` take turns one per week. Weeks start on Sunday in America/Los_Angeles. Add `?on=YYYY-MM-DD` to preview a date.
