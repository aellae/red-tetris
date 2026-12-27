# What gets built. The server needs no build: Node.js runs its TypeScript directly.
NAME	= dist/client/bundle.js

# npm writes this file at the end of an install, so it tells if packages are up to date.
MODULES	= node_modules/.package-lock.json

SRCS	= $(shell find src -type f ! -name '*.test.*' ! -name '.DS_Store')
CONFIGS	= package.json vite.config.ts $(wildcard tsconfig*.json)

all: $(NAME)

$(NAME): $(MODULES) $(SRCS) $(CONFIGS)
	npm run build
	@touch $@

$(MODULES): package.json package-lock.json
	npm ci
	@touch $@

# Removes what the tools leave behind, but keeps the build.
clean:
	rm -rf coverage test-results playwright-report node_modules/.tmp

# Also removes the build and the packages. Saved scores (data/) and .env are kept.
fclean: clean
	rm -rf dist node_modules

re: fclean
	@$(MAKE) all

run: all
	npm start

dev: $(MODULES)
	npm run dev

lint: $(MODULES)
	npm run lint

test: $(MODULES)
	npm run coverage

e2e: $(MODULES)
	npx playwright install
	npm run e2e

up:
	docker compose up --build -d

down:
	docker compose down

.PHONY: all clean fclean re run dev lint test e2e up down
