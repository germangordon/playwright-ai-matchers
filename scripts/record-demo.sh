#!/bin/bash
set -e

echo "🎬 Playwright AI Matchers — LinkedIn Demo Recorder"
echo "=================================================="
echo ""

cd "$(dirname "$0")/.."

echo "📦 Building library..."
npm run build

echo ""
echo "🎥 Running demo tests (headless: false, video: on)..."
echo "   Watch the browser — it will run 7 AI-powered tests!"
echo ""

npx playwright test tests/demo/linkedin-demo.spec.ts \
  --config=tests/demo/playwright.demo.config.ts \
  --retries=0

echo ""
echo "📹 Extracting videos..."

mkdir -p demo-output

for video in test-results/**/*.webm; do
  if [ -f "$video" ]; then
    basename=$(basename "$video" .webm)
    cp "$video" "demo-output/${basename}.webm"
    echo "   ✅ Copied: ${basename}.webm"
  fi
done

echo ""
echo "🎬 Demo complete! Videos saved to: demo-output/"
echo ""
echo "To convert to MP4 for LinkedIn:"
echo "  brew install ffmpeg"
echo "  for f in demo-output/*.webm; do ffmpeg -i \"\$f\" -c:v libx264 -preset fast -crf 23 \"\${f%.webm}.mp4\"; done"
echo ""
echo "Or upload .webm directly to most platforms."
