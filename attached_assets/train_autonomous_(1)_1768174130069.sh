#!/bin/bash

# ============================================================================
# AUTONOMOUS TRAINING SCRIPT
# ============================================================================
# 
# Usage:
#   chmod +x train_autonomous.sh
#   ./train_autonomous.sh
#
# Or run in background:
#   nohup ./train_autonomous.sh > training.log 2>&1 &
#
# ============================================================================

API_BASE="http://localhost:3000"
GENERATIONS_PER_SESSION=30
PAUSE_SECONDS=5
CORPUS_IDS=(20 1 2 3)  # Cycle through these corpora
MAX_SESSIONS=1000      # Stop after this many sessions (set to 0 for infinite)

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo "════════════════════════════════════════════════════════════════════"
echo "           BIOLLM AUTONOMOUS TRAINING"
echo "════════════════════════════════════════════════════════════════════"
echo "Corpora: ${CORPUS_IDS[*]}"
echo "Generations per session: $GENERATIONS_PER_SESSION"
echo "Press Ctrl+C to stop"
echo "════════════════════════════════════════════════════════════════════"
echo ""

session=0
corpus_index=0
sessions_on_corpus=0

# Trap Ctrl+C
trap 'echo -e "\n${YELLOW}Stopping training...${NC}"; exit 0' INT

while true; do
  session=$((session + 1))
  
  # Check max sessions
  if [ $MAX_SESSIONS -gt 0 ] && [ $session -gt $MAX_SESSIONS ]; then
    echo -e "${GREEN}Reached max sessions ($MAX_SESSIONS). Stopping.${NC}"
    break
  fi
  
  # Get current corpus
  corpus_id=${CORPUS_IDS[$corpus_index]}
  
  echo -e "${GREEN}[Session $session]${NC} Training on corpus $corpus_id..."
  
  # Run training
  response=$(curl -s -X POST "$API_BASE/api/biollm/train" \
    -H "Content-Type: application/json" \
    -d "{\"corpusId\": $corpus_id, \"generations\": $GENERATIONS_PER_SESSION}" \
    2>/dev/null)
  
  # Parse fitness from response
  fitness=$(echo "$response" | grep -o '"bestFitness":[0-9.]*' | cut -d':' -f2)
  
  if [ -n "$fitness" ]; then
    echo "  Fitness: $fitness"
  else
    echo -e "  ${RED}Training failed${NC}"
  fi
  
  # Get cache size
  cache_response=$(curl -s "$API_BASE/api/biollm/decoder/cache" 2>/dev/null)
  cache_size=$(echo "$cache_response" | grep -o '"size":[0-9]*' | cut -d':' -f2)
  if [ -n "$cache_size" ]; then
    echo "  Cache: $cache_size entries"
  fi
  
  # Save every 5 sessions
  if [ $((session % 5)) -eq 0 ]; then
    echo "  Saving checkpoint..."
    curl -s -X POST "$API_BASE/api/biollm/save" > /dev/null 2>&1
  fi
  
  # Rotate corpus every 10 sessions
  sessions_on_corpus=$((sessions_on_corpus + 1))
  if [ $sessions_on_corpus -ge 10 ]; then
    corpus_index=$(( (corpus_index + 1) % ${#CORPUS_IDS[@]} ))
    sessions_on_corpus=0
    echo -e "  ${YELLOW}→ Rotating to corpus ${CORPUS_IDS[$corpus_index]}${NC}"
  fi
  
  # Pause between sessions
  sleep $PAUSE_SECONDS
done

echo ""
echo "════════════════════════════════════════════════════════════════════"
echo "Training complete. Total sessions: $session"
echo "════════════════════════════════════════════════════════════════════"
