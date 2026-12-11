# EBT Trainer

Practise for the German naturalisation test (**Einbürgerungstest**) or the **Leben in
Deutschland** test at **<https://ebt.asankar.de>**. Free, no account, no ads, and your answers never
leave your device.

This is a private project, not an official one. It is not connected to the BAMF or any
authority.

![The home screen, with practice modes and topics](docs/screenshot.png)

## What you can do

- **Go through all 300 general questions** in order, and the 10 for your federal state
- **Take a mock test** like the real one: 33 questions in 60 minutes
- **Save questions** you find hard
- **Repeat your mistakes** until you have got each one right twice in a row
- **See your weak topics** on the home screen, with a countdown to your test date
- **Read an explanation** in English or German after answering

The questions are in German, as in the real test. The buttons and menus are in English.

## About the real test

- 33 questions, each with four answers, one of them correct
- 30 are general questions and 3 are about your federal state
- You have 60 minutes
- **Einbürgerungstest:** 17 correct to pass
- **Leben in Deutschland:** 15 correct to pass

Rules can change, so check your invitation letter or ask your test centre.

## Use it

Open **<https://ebt.asankar.de>** on your computer or phone. Choose your federal state and
start. There is nothing to download.

## Privacy

Your name, test date and progress stay on your device. There is no account, no ads and no
tracking. The site is hosted on GitHub Pages which, like any web host, sees your IP address when
it loads
([GitHub's privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement)).

## Install it as an app (optional)

Where your browser allows it, the app offers an **Add** button on its home screen. Otherwise:

Installed, it has its own icon and also works without internet.

- **Chrome or Edge (Windows, Mac):** click the install icon at the right of the address bar.
- **Safari on Mac:** menu **File** → **Add to Dock**.
- **iPhone or iPad:** in Safari, tap **Share** → **Add to Home Screen**.
- **Android:** in Chrome, open the menu → **Install app** or **Add to Home screen**.

Install before you start studying: on some devices the installed app keeps its own progress,
separate from the browser.

## Run it on your own computer instead

If you prefer not to use the website, install
[Docker Desktop](https://www.docker.com/products/docker-desktop/), download this project
(green **Code** button → **Download ZIP**), open a terminal in the unzipped folder and run:

    docker compose up -d --build

Then open <http://localhost:8080>. Stop it with `docker compose down`.

## Your progress

Progress is saved in the browser you use. It is lost if you clear that browser's data.

- **Back it up or move it:** Settings → **Export progress**, then **Import progress** in the
  other browser.
- **Start over:** Settings → **Reset progress**.

## Tips

- Change your name, test date, state, or dark and light mode in **Settings**.
- On a keyboard: `1`–`4` choose an answer, `←` `→` move between questions, `b` saves the question.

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
