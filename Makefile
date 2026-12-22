.PHONY: build install test test-race lint vet clean init-localnet start-localnet stop-localnet status

VERSION := $(shell git describe --tags --always --dirty 2>/dev/null || echo "0.1.0-dev")
COMMIT  := $(shell git rev-parse --short HEAD 2>/dev/null || echo "local")

LDFLAGS := -X github.com/cosmos/cosmos-sdk/version.Name=xpl \
           -X github.com/cosmos/cosmos-sdk/version.AppName=xpld \
           -X github.com/cosmos/cosmos-sdk/version.Version=$(VERSION) \
           -X github.com/cosmos/cosmos-sdk/version.Commit=$(COMMIT)

BUILD_DIR := ./bin

build:
	@mkdir -p $(BUILD_DIR)
	go build -mod=readonly -ldflags "$(LDFLAGS)" -o $(BUILD_DIR)/xpld ./cmd/xpld
	@ln -sf xpld $(BUILD_DIR)/xpl
	@echo "Built $(BUILD_DIR)/xpld (alias: $(BUILD_DIR)/xpl)"

install:
	go install -mod=readonly -ldflags "$(LDFLAGS)" ./cmd/xpld

test:
	go test -v ./app/... ./cmd/...

test-race:
	go test -race -v ./app/... ./cmd/...

vet:
	go vet ./...

tidy:
	go mod tidy

clean:
	rm -rf $(BUILD_DIR)

init-localnet: build
	./scripts/init-localnet.sh multi

start-localnet:
	./scripts/start-localnet.sh multi

stop-localnet:
	./scripts/stop-localnet.sh

status:
	./scripts/status.sh
