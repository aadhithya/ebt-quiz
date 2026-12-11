# Einbürgerungstest trainer

A small local web app to prepare for the German naturalisation test (Einbürgerungstest) and
the "Leben in Deutschland" test. Unofficial.

- All 300 general questions in order, plus the 10 for your federal state
- Mock tests in the real format: 30 general + 3 state questions, 60 minutes
- Bookmarks, and a list of the questions you got wrong
- Statistics by topic
- An optional explanation in English or German after each answer and in the mock test review
- Asks for your federal state on the first visit
- All 16 states, dark (default) and light themes, works on phones

## Run

Needs Docker.

    make up      # or: docker compose up -d --build

Open http://localhost:8080. Stop with `make down`. Choose your state under Settings
(you are asked on first visit). If the port is taken: `PORT=8090 make up`.

### On your phone

    HOST=0.0.0.0 make up

Then open `http://<your computer's IP>:8080` on a phone in the same network. This makes the
app visible to everyone on that network.

Progress is stored in each browser separately. Use Settings → Export / Import to move it.

### Clean up

    make clean

Removes the app container, this project's Docker images, and downloaded or cached files.
It cannot touch your progress, which is in the browser: use Settings → Reset progress.

## Develop

    make hooks   # once per clone: installs the pre-commit hooks
    make check   # lint, format check and tests, all in Docker
    make fmt

## Updating the questions

BAMF revises the catalogue from time to time (for example after elections).

    rm -f build/catalog.pdf
    make catalog   # downloads the PDF and extracts questions and images, in Docker

It warns about questions whose wording changed or that have no answer yet. Check those in
`data/answer-key.json` (0 is the first option), run `make catalog` again, then `make up`.
`tools/make_topics.py` writes the topic grouping and `tools/import_explanations.py` imports
the explanations; `make catalog` runs neither.

See [NOTICE.md](NOTICE.md) for sources and licences.
