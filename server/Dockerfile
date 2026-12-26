# TwoPeek feed server: Blood v0.0.22, built from source here, run on a slim
# image. Render builds linux/amd64; the arm64 archive is for local builds.
# Context is the repo root (the tests read tests/vectors):
#   docker build -f server/Dockerfile -t twopeek-feed .
FROM debian:trixie-slim AS build
ARG TARGETARCH
ARG BLOOD=0.0.22
RUN apt-get update && apt-get install -y --no-install-recommends clang lld ca-certificates curl git \
 && rm -rf /var/lib/apt/lists/*
RUN set -eu; \
    case "$TARGETARCH" in \
      amd64) host=linux-x86_64; sum=f2189452575967f00d754e8a9c67dc6a915f9d8e8110b65514dcf52547e20b7b ;; \
      arm64) host=linux-arm64; sum=2a40114ff137097ea3910351f8859762712af567d5d4387ccf92ed15071da468 ;; \
      *) echo "no Blood for $TARGETARCH" >&2; exit 1 ;; \
    esac; \
    curl -fsSL "https://github.com/anomalyco/blood/releases/download/v$BLOOD/blood-$BLOOD-$host.tar.gz" -o /tmp/blood.tgz; \
    echo "$sum  /tmp/blood.tgz" | sha256sum -c -; \
    mkdir -p /opt/blood && tar -xzf /tmp/blood.tgz -C /opt/blood && rm /tmp/blood.tgz
ENV PATH=/opt/blood:$PATH
WORKDIR /src/server
COPY tests/vectors /src/tests/vectors
COPY server/package.blood server/package.lock ./
COPY server/*.blood ./
RUN blood pkg fetch && blood test && blood build feed.main -o /feedsrv

FROM debian:trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates \
 && rm -rf /var/lib/apt/lists/* && useradd -r -u 10001 feed
COPY --from=build /feedsrv /usr/local/bin/feedsrv
USER feed
ENV PORT=8787
EXPOSE 8787
CMD ["feedsrv"]
