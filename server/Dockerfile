FROM rust:slim-bookworm AS build
WORKDIR /work
COPY Cargo.toml Cargo.lock ./
COPY src ./src
RUN cargo build --release --locked
FROM debian:bookworm-slim
COPY --from=build /work/target/release/efir-server /usr/local/bin/efir-server
USER 65534:65534
ENTRYPOINT ["/usr/local/bin/efir-server"]
