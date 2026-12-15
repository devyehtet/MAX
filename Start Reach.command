#!/bin/zsh
set -e
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 22.13 or later is required. Install Node.js, then reopen this file."
  read -r "?Press Enter to close."
  exit 1
fi
node -e 'const [major,minor]=process.versions.node.split(".").map(Number);if(major<22||(major===22&&minor<13)){console.error("Use Node.js 22.13 or later.");process.exit(1)}'
if ! node -e 'require.resolve("vite/package.json");require.resolve("react/package.json")' >/dev/null 2>&1; then
  npm install
fi
npm run build
node server/index.mjs &
reach_server_pid=$!
node server/publisher.mjs &
reach_publisher_pid=$!
cleanup() {
  kill "$reach_server_pid" "$reach_publisher_pid" 2>/dev/null || true
}
trap cleanup EXIT INT TERM
node --input-type=module -e 'for(let attempt=0;attempt<50;attempt++){try{const r=await fetch("http://localhost:5191/health");if(r.ok)process.exit(0);}catch{}await new Promise(r=>setTimeout(r,100));}process.exit(1)'
open "http://localhost:5191/"
echo "Reach is running. Keep this window open. Press Ctrl+C to stop both services."
wait
