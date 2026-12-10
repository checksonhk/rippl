# syntax=docker/dockerfile:1

# Stage 1: Build static Next.js frontend
FROM node:22-alpine AS frontend-builder
WORKDIR /frontend

COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend/ ./
ENV NEXT_PUBLIC_API_URL=""
ENV NEXT_PUBLIC_TWILIO_WA_NUMBER="14155238886"
ENV NEXT_PUBLIC_USE_MOCK="false"
RUN npm run build

# Stage 2: Build Go backend
FROM golang:1.22-alpine AS backend-builder
WORKDIR /backend

COPY backend/go.mod backend/go.sum* ./
RUN go mod download

COPY backend/ ./
RUN CGO_ENABLED=0 GOOS=linux go build -o /rippl-server ./cmd/server

# Stage 3: Minimal runtime serving both Go API + Next.js static UI
FROM alpine:3.20
RUN apk add --no-cache ca-certificates tzdata
WORKDIR /app

COPY --from=backend-builder /rippl-server /app/rippl-server
COPY --from=frontend-builder /frontend/out /app/static

ENV PORT=8080
ENV STATIC_DIR=/app/static
EXPOSE 8080

ENTRYPOINT ["/app/rippl-server"]
