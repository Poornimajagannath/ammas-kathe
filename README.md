# Amma's Kathe

A quiet picture book for Samaya. Twelve stories take turns, one each week. The phone fills with one painting at a time. She taps the picture to begin, touches three things in the scene, watches the ending, and lands on something she can try in the kitchen or the garden.

No accounts, no server, and no analytics. Words typed in the parent corner stay in this phone's `localStorage`.

## Run it

```bash
npm install
npm run dev
```

Open [http://127.0.0.1:4731](http://127.0.0.1:4731). The page is plain HTML, CSS, and JavaScript. `npm run build` writes a static site to `dist/` with the GitHub Pages base `/ammas-kathe/`. After the Pages workflow is on `main`, the book is at [https://poornimajagannath.github.io/ammas-kathe/](https://poornimajagannath.github.io/ammas-kathe/).

```bash
npx playwright install chromium
npm test
```

## For Amma

Press and hold the ring in the top corner. A quick tap does nothing. The parent corner lists all 36 recordings, three for each story, with the line to say in Kannada and then in English. Until a file is in the audio folder, the story uses soft sounds. Keep the file names shown there.

`contact-sheet.html` lays the 36 paintings out in weekly order so you can check that they belong to one book. It is not part of Samaya's story.

Stories in `data/stories.json` take turns one per week. Weeks start on Sunday in America/Los_Angeles. Add `?on=YYYY-MM-DD` to preview a date. Words she said stay on this phone (`ammas-kathe.words`).
