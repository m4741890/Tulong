.PHONY: test build optimize lint clean

test:
	cargo test

build:
	cargo build --release --target wasm32-unknown-unknown

optimize:
	stellar contract optimize --wasm target/wasm32-unknown-unknown/release/grant_pool.wasm

lint:
	cargo clippy -- -D warnings

clean:
	cargo clean
