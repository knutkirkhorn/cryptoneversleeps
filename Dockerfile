FROM oven/bun:1.5.0-alpine AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun ci
COPY . .
RUN bun run build:aot

FROM alpine:3.24.4
RUN apk add --no-cache ca-certificates libstdc++
WORKDIR /usr/src/app
COPY --from=build /app/bin/cryptoneversleeps ./
ENTRYPOINT ["./cryptoneversleeps"]
