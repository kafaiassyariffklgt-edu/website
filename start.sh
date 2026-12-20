#!/usr/bin/env bash
# Mulakan pelayan statik laman KAFAI As-Syariff Telok Datok di latar belakang.
#
# Penggunaan:
#   ./start.sh              # port lalai 6573
#   ./start.sh 7000         # port lain
#   ./start.sh --stop       # hentikan pelayan yang dimulakan skrip ini
#
# Log  : server.log
# PID  : .server.pid
set -euo pipefail

DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"

PORT="${2:-${PORT:-6573}}"
if [[ "${1:-}" == "--stop" ]]; then
    PORT="${PORT:-6573}"
    PID_FILE="$DIR/.server.pid"
    if [[ ! -f "$PID_FILE" ]]; then
        echo "Pelayan tidak berjalan (fail PID tiada)."
        exit 0
    fi
    pid="$(tr -d '[:space:]' < "$PID_FILE" || true)"
    if [[ ! "$pid" =~ ^[0-9]+$ ]] || ! kill -0 "$pid" 2>/dev/null; then
        rm -f "$PID_FILE"
        echo "Pelayan sudah berhenti (fail PID lama dibuang)."
        exit 0
    fi
    if [[ -r "/proc/$pid/cmdline" ]] && ! tr '\0' ' ' < "/proc/$pid/cmdline" | grep -q 'tools/serve\.mjs'; then
        echo "AMARAN: PID $pid bukan pelayan serve.mjs; tidak dihentikan." >&2
        rm -f "$PID_FILE"
        exit 1
    fi
    kill "$pid" 2>/dev/null || true
    for _ in {1..25}; do
        kill -0 "$pid" 2>/dev/null || break
        sleep 0.2
    done
    if kill -0 "$pid" 2>/dev/null; then
        kill -KILL "$pid" 2>/dev/null || true
    fi
    rm -f "$PID_FILE"
    echo "Pelayan dihentikan (PID $pid)."
    exit 0
fi

HOST="127.0.0.1"
URL="http://${HOST}:${PORT}/"
PID_FILE="$DIR/.server.pid"
LOG_FILE="$DIR/server.log"
SERVER="$DIR/tools/serve.mjs"

if ! command -v node >/dev/null 2>&1; then
    echo "Ralat: Node.js tidak dijumpai dalam PATH." >&2
    exit 1
fi
if [[ ! -f "$SERVER" ]]; then
    echo "Ralat: $SERVER tiada." >&2
    exit 1
fi
if [[ ! "$PORT" =~ ^[0-9]+$ ]] || (( PORT < 1 || PORT > 65535 )); then
    echo "Ralat: port tidak sah: $PORT" >&2
    exit 1
fi

proc_cmd() {
    local pid="$1"
    if [[ -r "/proc/$pid/cmdline" ]]; then
        tr '\0' ' ' < "/proc/$pid/cmdline"
    else
        ps -p "$pid" -o command= 2>/dev/null || true
    fi
}

is_our_server() {
    local pid="$1" cmd
    kill -0 "$pid" 2>/dev/null || return 1
    cmd="$(proc_cmd "$pid")"
    [[ "$cmd" == *"tools/serve.mjs"* && "$cmd" == *"$PORT"* ]]
}

port_open() {
    node -e 'const net=require("net");const s=net.connect({host:process.argv[1],port:+process.argv[2]});s.setTimeout(500);
s.on("connect",()=>process.exit(0));s.on("error",()=>process.exit(1));s.on("timeout",()=>process.exit(1));' \
        "$HOST" "$PORT" >/dev/null 2>&1
}

probe() {
    if command -v curl >/dev/null 2>&1; then
        curl -fsS --max-time 1 "$URL" >/dev/null 2>&1
    else
        node -e 'fetch(process.argv[1]).then(r=>process.exit(r.ok?0:1),()=>process.exit(1))' \
            "$URL" >/dev/null 2>&1
    fi
}

# Sudah berjalan melalui skrip ini?
if [[ -f "$PID_FILE" ]]; then
    old_pid="$(tr -d '[:space:]' < "$PID_FILE" || true)"
    if [[ "$old_pid" =~ ^[0-9]+$ ]] && is_our_server "$old_pid"; then
        echo "Pelayan sudah berjalan (PID $old_pid): $URL"
        exit 0
    fi
    echo "Fail PID lama tidak sah dibuang."
    rm -f "$PID_FILE"
fi

# Port sudah digunakan proses lain?
if port_open; then
    echo "Ralat: port $PORT sudah digunakan oleh proses lain." >&2
    echo "Hentikan proses itu dahulu, atau jalankan dengan port lain: ./start.sh <port>" >&2
    exit 1
fi

nohup node "$SERVER" "$PORT" >>"$LOG_FILE" 2>&1 &
pid=$!
printf '%s\n' "$pid" > "$PID_FILE"

for _ in {1..30}; do
    if ! kill -0 "$pid" 2>/dev/null; then
        echo "Ralat: pelayan mati sebaik sahaja dimulakan. Log terakhir:" >&2
        tail -n 20 "$LOG_FILE" >&2 || true
        rm -f "$PID_FILE"
        exit 1
    fi
    if probe; then
        echo "Pelayan dimulakan (PID $pid)"
        echo "  URL  : $URL"
        echo "  Log  : $LOG_FILE"
        echo "  Henti: ./start.sh --stop"
        exit 0
    fi
    sleep 0.2
done

echo "Ralat: pelayan tidak menjawab dalam 6 saat. Log terakhir:" >&2
tail -n 20 "$LOG_FILE" >&2 || true
kill "$pid" 2>/dev/null || true
rm -f "$PID_FILE"
exit 1
