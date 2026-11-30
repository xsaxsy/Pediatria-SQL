FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production

RUN --mount=type=bind,from=oracle_client,source=instantclient-basic-linux.x64-12.1.0.2.0.zip,target=/tmp/oracle-client.zip \
    echo "c4e1b7201f23bc855782157ebeaaa3635eb6f5f01189bc1d3335bbdadfcb1fbb  /tmp/oracle-client.zip" | sha256sum -c - \
    && apt-get update \
    && apt-get install -y --no-install-recommends libaio1 unzip \
    && unzip -q /tmp/oracle-client.zip -d /opt/oracle \
    && echo /opt/oracle/instantclient_12_1 > /etc/ld.so.conf.d/oracle.conf \
    && ldconfig \
    && apt-get purge -y unzip \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY api ./api
COPY src ./src
COPY database ./database
COPY docs ./docs
COPY tests ./tests
COPY ["README.md", "Fuentes de pruebas.pdf", "./"]
COPY docker/server.mjs docker/routes.json ./docker/

USER node
EXPOSE 3000
CMD ["node", "docker/server.mjs"]
