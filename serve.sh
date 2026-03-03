#!/usr/bin/env bash
# serve.sh — Launch a local HTTP server for Maya's portfolio and open the browser

PORT=8000
SITE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo ""
echo "  ╔══════════════════════════════════════╗"
echo "  ║   Maya Portfolio — Local Dev Server  ║"
echo "  ╚══════════════════════════════════════╝"
echo ""
echo "  Serving: $SITE_DIR"
echo "  URL:     http://localhost:$PORT"
echo ""

# Check for Python
if command -v python3 &>/dev/null; then
  PYTHON=python3
elif command -v python &>/dev/null; then
  PYTHON=python
else
  echo "  ERROR: Python is not installed. Please install Python 3 and retry."
  exit 1
fi

# Open browser (cross-platform)
open_browser() {
  local url="http://localhost:$PORT"
  if [[ "$OSTYPE" == "darwin"* ]]; then
    open "$url"
  elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
    xdg-open "$url" &>/dev/null &
  elif [[ "$OSTYPE" == "msys" || "$OSTYPE" == "cygwin" || "$OSTYPE" == "win32" ]]; then
    start "$url"
  fi
}

# Give the server a moment to start, then open the browser
(sleep 1 && open_browser) &

# Start server
cd "$SITE_DIR" && $PYTHON -m http.server $PORT
