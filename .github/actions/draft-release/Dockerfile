FROM node:24-trixie

RUN apt-get update \
    && apt-get install -y --no-install-recommends jq uuid-runtime \
    && rm -rf /var/lib/apt/lists/*

COPY entrypoint.sh /entrypoint.sh

ENTRYPOINT ["/entrypoint.sh"]
