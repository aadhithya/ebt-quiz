DEV_IMAGE := ebt-quiz-dev
TOOLS_IMAGE := ebt-quiz-tools
RUN := docker run --rm -u $(shell id -u):$(shell id -g) -v "$(CURDIR)":/app $(DEV_IMAGE)

.PHONY: up down catalog dev-image lint fmt test check hooks

up:
	docker compose up -d --build

down:
	docker compose down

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
