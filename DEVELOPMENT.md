# Development

Plain HTML, CSS and JavaScript in `public/`, served by nginx. Quiz logic is in
`public/js/core.js`. Python is only used by the data tools in `tools/`. Everything runs in
Docker.

| Command              | What it does                                           |
| -------------------- | ------------------------------------------------------ |
| `make up`            | Build and start the app on http://localhost:8080       |
| `make down`          | Stop it                                                |
| `make deploy`        | Run the checks and publish to https://ebt.asankar.de   |
| `make hooks`         | Install the pre-commit hooks (once per clone)          |
| `make check`         | Lint, format check and tests                           |
| `make fmt`           | Format the code                                        |
| `make deploy-latest` | Fetch the newest catalogue, then deploy                |
| `make catalog`       | Download the BAMF PDF and extract questions and images |
| `make clean`         | Remove containers, this project's images and caches    |

If port 8080 is taken: `PORT=8090 make up`. Progress is stored per address, so export it
first if you already have some.

## Version

The About section shows the version from `public/js/version.js` (raise it for each release)
and the date the site was built.

## Updating the questions

BAMF revises the catalogue from time to time (for example after elections). To fetch the
newest one and publish:

    make deploy-latest

If nothing changed, it publishes straight away. If something did, it stops:

1. Look at `git diff`. For each question it names, check `data/answer-key.json` (0 is the
   first option) and the explanation.
2. Run `make catalog` again to apply the answer key.
3. Commit, then `make deploy`.

`make catalog` does the extraction without publishing. `tools/make_topics.py` writes the
topic grouping and `tools/import_explanations.py` imports the explanations; neither runs
automatically.

Installed apps pick up a new version the next time they are opened with internet.
