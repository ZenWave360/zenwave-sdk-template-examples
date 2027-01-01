# Not Alpine: Blood does not support musl. git: `blood pkg` fetches packages with it.
FROM ubuntu:24.04
ARG BLOOD_VERSION=0.0.29
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl git gzip tar clang lld \
 && rm -rf /var/lib/apt/lists/*
RUN curl -fsSL -o /tmp/install.sh \
      https://raw.githubusercontent.com/anomalyco/blood/v${BLOOD_VERSION}/tools/install/install.sh \
 && sh /tmp/install.sh --version ${BLOOD_VERSION} \
 && rm /tmp/install.sh
ENV PATH="/root/.blood/bin:${PATH}"
WORKDIR /app
