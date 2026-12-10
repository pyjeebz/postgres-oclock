#!/usr/bin/env bash
# Deploy to production and point the public address (the one on the QR sheets) at it.
set -euo pipefail
url=$(vercel --prod --yes 2>/dev/null | grep -o 'https://postgres-oclock-[a-z0-9]*-[a-z0-9-]*\.vercel\.app' | tail -1)
vercel alias set "$url" postgres-oclock.vercel.app >/dev/null
echo "live: https://postgres-oclock.vercel.app → $url"
