DEV_IMAGE := ebt-quiz-dev
TOOLS_IMAGE := ebt-quiz-tools
RUN := docker run --rm -u $(shell id -u):$(shell id -g) -v "$(CURDIR)":/app $(DEV_IMAGE)

.PHONY: up down clean deploy deploy-latest catalog dev-image lint fmt test check hooks

up:
	COMMIT=$$(git rev-parse --short HEAD 2>/dev/null) docker compose up -d --build

down:
	docker compose down

# Publish the app to GitHub Pages. Forks: make deploy DOMAIN=your.domain
DOMAIN ?= ebt.asankar.de
deploy: check
	sh tools/deploy.sh $(DOMAIN)

# Fetch the newest catalogue, then publish. Stops if the catalogue changed anything, so
# that new wording and answers are checked and committed first.
deploy-latest:
	rm -f build/catalog.pdf
	$(MAKE) catalog
	$(MAKE) deploy

# Remove everything the other targets created: container, network, volumes, this project's
# images and downloaded or cached files. Source files, git and shared base images stay.
# Progress lives in your browser, out of reach of make: use Settings > Reset progress.
clean:
	docker compose down --volumes --rmi local --remove-orphans
	docker image rm -f $(DEV_IMAGE) $(TOOLS_IMAGE)
	rm -rf build .ruff_cache .pytest_cache node_modules
	find . -name __pycache__ -type d -prune -exec rm -rf {} +

# Download the official PDF (to build/) and extract questions and images from it.
# Delete build/catalog.pdf to fetch a newer edition.
catalog:
	docker build -q -t $(TOOLS_IMAGE) - < Dockerfile.tools
	docker run --rm -u $(shell id -u):$(shell id -g) -v "$(CURDIR)":/app $(TOOLS_IMAGE) \
		python tools/extract_catalog.py build/catalog.pdf .

dev-image:
	docker build -q -t $(DEV_IMAGE) - < Dockerfile.dev

lint: dev-image
	$(RUN) sh -c 'eslint . && prettier --check . && ruff check tools && ruff format --check tools'

fmt: dev-image
	$(RUN) sh -c 'prettier --write . && ruff check --fix tools && ruff format tools'

test: dev-image
	$(RUN) node --test

check: lint test

hooks:
	pre-commit install --hook-type pre-commit --hook-type commit-msg
