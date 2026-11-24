#!/bin/sh
set -eu
port="${PORT:-8080}"
wget -q -O /dev/null "http://127.0.0.1:${port}/healthz"
