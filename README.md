# Einbürgerungstest trainer

Practise for the German naturalisation test (**Einbürgerungstest**) or the **Leben in
Deutschland** test, on your own computer. Free, no account, no ads, and your answers never
leave your device.

This is a private project, not an official one. It is not connected to the BAMF or any
authority.

![The home screen, with practice modes and topics](docs/screenshot.png)

## What you can do

- **Go through all 300 general questions** in order, and the 10 for your federal state
- **Take a mock test** like the real one: 33 questions in 60 minutes
- **Bookmark** questions you find hard
- **Repeat your mistakes** until you have got each one right twice in a row
- **See your weak topics** in the statistics
- **Read an explanation** in English or German after answering

The questions are in German, as in the real test. The buttons and menus are in English.

## About the real test

- 33 questions, each with four answers, one of them correct
- 30 are general questions and 3 are about your federal state
- You have 60 minutes
- **Einbürgerungstest:** 17 correct to pass
- **Leben in Deutschland:** 15 correct to pass

Rules can change, so check your invitation letter or ask your test centre.

## Install and start

You do this once and it takes about ten minutes.

1. **Install Docker Desktop** from <https://www.docker.com/products/docker-desktop/> and open
   it. It is free for personal use. Docker runs the app for you.
2. **Download this project:** on this page, click the green **Code** button, then
   **Download ZIP**. Unzip the file.
3. **Open a terminal in the unzipped folder** (usually called `ebt-quiz-main`).
   - Mac: right-click the folder in Finder and choose **New Terminal at Folder**.
   - Windows: open the folder, right-click an empty space and choose **Open in Terminal**.
4. **Type this and press Enter:**

       docker compose up -d --build

5. **Open <http://localhost:8080>** in your browser. Choose your federal state and start.

## Next time

Open Docker Desktop, then go to <http://localhost:8080>. The app normally starts together
with Docker. If the page does not load, repeat steps 3 and 4.

To stop the app, run this in the same folder:

    docker compose down

## Use it on your phone

Your computer must be on, and the phone on the same Wi-Fi. Only do this on a network you
trust, because everyone on it can then open the app.

1. In the project folder, run:
   - Mac or Linux: `HOST=0.0.0.0 docker compose up -d`
   - Windows: `$env:HOST="0.0.0.0"; docker compose up -d`
2. Find your computer's IP address (in its Wi-Fi or network settings).
3. On the phone, open `http://THAT-ADDRESS:8080`, for example `http://192.168.1.20:8080`.

The phone keeps its own progress, separate from your computer.

## Your progress

Progress is saved in the browser you use. It is lost if you clear that browser's data.

- **Back it up or move it:** Settings → **Export progress**, then **Import progress** in the
  other browser.
- **Start over:** Settings → **Reset progress**.

## Tips

- Change your state or switch between dark and light in **Settings**.
- On a keyboard: `1`–`4` choose an answer, `←` `→` move between questions, `b` bookmarks.

## If something goes wrong

| Problem                                | What to do                                                           |
| -------------------------------------- | -------------------------------------------------------------------- |
| `docker: command not found` or similar | Install Docker Desktop, open it, then open a new terminal            |
| "Cannot connect to the Docker daemon"  | Docker Desktop is not running. Open it and wait a moment             |
| "Port is already allocated"            | Another program uses port 8080. See [DEVELOPMENT.md](DEVELOPMENT.md) |
| The page looks old after an update     | Reload with `Ctrl`+`Shift`+`R` (Mac: `Cmd`+`Shift`+`R`)              |

## How reliable is the content?

- **Questions and pictures** come from the official BAMF question catalogue dated 07.05.2025.
- **Correct answers are not official.** The BAMF catalogue does not include them. They come
  from community projects.
- **Explanations are not official** either, and have not all been checked.

If something looks wrong, please
[open an issue](https://github.com/aadhithya/ebt-quiz/issues). Before your test, compare with
the [official BAMF information](https://www.bamf.de).

## For developers

See [DEVELOPMENT.md](DEVELOPMENT.md). Sources and licences are in [NOTICE.md](NOTICE.md); the
code is [MIT licensed](LICENSE).
