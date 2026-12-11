# Development

Plain HTML, CSS and JavaScript in `public/`, served by nginx. Quiz logic is in
`public/js/core.js`. Python is only used by the data tools in `tools/`. Everything runs in
Docker.

| Command        | What it does                                           |
| -------------- | ------------------------------------------------------ |
| `make up`      | Build and start the app on http://localhost:8080       |
| `make down`    | Stop it                                                |
| `make deploy`  | Run the checks and publish to https://ebt.asankar.de   |
| `make hooks`   | Install the pre-commit hooks (once per clone)          |
| `make check`   | Lint, format check and tests                           |
| `make fmt`     | Format the code                                        |
| `make catalog` | Download the BAMF PDF and extract questions and images |
| `make clean`   | Remove containers, this project's images and caches    |

If port 8080 is taken: `PORT=8090 make up`. Progress is stored per address, so export it
first if you already have some.

## Updating the questions

BAMF revises the catalogue from time to time (for example after elections).

    rm -f build/catalog.pdf
    make catalog

It warns about questions whose wording changed or that have no answer yet. Check those in
`data/answer-key.json` (0 is the first option), run `make catalog` again, then `make up`.
`tools/make_topics.py` writes the topic grouping and `tools/import_explanations.py` imports
the explanations; `make catalog` runs neither.
