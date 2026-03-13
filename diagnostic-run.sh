#!/usr/bin/env bash
# BioLLM Diagnostic Battery — Full Manifold Stress Test
# Tests all semantic regions: philosophy, finance, science, identity, metacognition, novel
# Captures: coordinates, mirror agreement, basin winner, JSD, rumination, coherence

URL="https://pha-5555-biollm-5-migration-1-production.up.railway.app/api/reflective/process"
LOG="/home/runner/workspace/diagnostic-results.jsonl"
SUMMARY="/home/runner/workspace/diagnostic-summary.txt"
> "$LOG"
> "$SUMMARY"

query_count=0
total_queries=0

send_query() {
  local q="$1"
  local category="$2"
  query_count=$((query_count + 1))
  total_queries=$((total_queries + 1))
  
  local escaped_q
  escaped_q=$(node -e "process.stdout.write(JSON.stringify({query: process.argv[1]}))" "$q")
  
  local resp
  resp=$(curl -s --max-time 20 -X POST "$URL" \
    -H 'Content-Type: application/json' \
    -d "$escaped_q" 2>&1)
  
  if [ $? -ne 0 ] || [ -z "$resp" ]; then
    echo "[$total_queries/$category] FAILED: $q" | tee -a "$SUMMARY"
    echo "{\"n\":$total_queries,\"category\":\"$category\",\"query\":\"$q\",\"error\":\"timeout_or_fail\"}" >> "$LOG"
    return
  fi
  
  # Extract telemetry with node
  local metrics
  metrics=$(echo "$resp" | node -e "
    const raw = require('fs').readFileSync('/dev/stdin','utf8');
    try {
      const r = JSON.parse(raw);
      const mono = r.innerMonologue || [];
      
      // Coordinates from mirror line
      let coord = '?';
      const mirrorLine = mono.find(l => l.includes('Antipodal'));
      if (mirrorLine) {
        const m = mirrorLine.match(/\\((\\d+), (\\d+), (\\d+)\\)/);
        if (m) coord = m[0];
      }
      
      // Mirror agreement
      let mirrorAgree = '?';
      const agLine = mono.find(l => l.includes('agreement='));
      if (agLine) {
        const am = agLine.match(/agreement=(\\d+)%/);
        if (am) mirrorAgree = am[1] + '%';
      }
      
      // Kuramoto synchrony
      let kuramotoR = '?';
      for (const line of mono) {
        const km = line.match(/Kuramoto r=([0-9.]+)/);
        if (km) kuramotoR = km[1];
      }
      
      // Winner basin
      const winner = r.synthesis?.selectedBasinId || 'none';
      const conf = r.synthesis?.confidence || 0;
      
      // Coherence
      const coherence = r.reflection?.coherenceJudgment?.score || 0;
      
      // Rumination
      const rum = r.ruminationTrace || {};
      const rumTriggered = rum.triggered || false;
      const rumDepth = rum.depth || 0;
      
      // JSD
      let jsd = '?';
      const jsdLine = mono.find(l => l.includes('JSD'));
      if (jsdLine) {
        const jm = jsdLine.match(/JSD[=:]?\\s*([0-9.]+)/);
        if (jm) jsd = jm[1];
      }
      
      console.log(JSON.stringify({
        coord,
        agree: mirrorAgree,
        kuramotoR,
        winner: winner.substring(0, 35),
        conf: (conf * 100).toFixed(0) + '%',
        coherence: coherence.toFixed(2),
        jsd,
        rum: rumTriggered ? 'D' + rumDepth : 'no',
      }));
    } catch(e) {
      console.log(JSON.stringify({error: 'parse_fail'}));
    }
  " 2>&1)
  
  echo "[$total_queries/$category] $q => $metrics" | tee -a "$SUMMARY"
  echo "{\"n\":$total_queries,\"category\":\"$category\",\"query\":\"$q\",\"metrics\":$metrics,\"resp_len\":${#resp}}" >> "$LOG"
  sleep 0.3
}

echo "╔══════════════════════════════════════════════════════════════════╗" | tee -a "$SUMMARY"
echo "║  BioLLM DIAGNOSTIC BATTERY — $(date '+%Y-%m-%d %H:%M:%S')            ║" | tee -a "$SUMMARY"
echo "╚══════════════════════════════════════════════════════════════════╝" | tee -a "$SUMMARY"
echo "" | tee -a "$SUMMARY"

# ─── PHILOSOPHY / CONSCIOUSNESS (10) ───
echo "══ PHILOSOPHY ══" | tee -a "$SUMMARY"
send_query "what is consciousness?" "PHILOSOPHY"
send_query "what is self-awareness?" "PHILOSOPHY"
send_query "mind-body problem" "PHILOSOPHY"
send_query "what is the hard problem of consciousness?" "PHILOSOPHY"
send_query "what is emergence?" "PHILOSOPHY"
send_query "what is nothing?" "PHILOSOPHY"
send_query "what is truth?" "PHILOSOPHY"
send_query "what is free will?" "PHILOSOPHY"
send_query "what is the nature of time?" "PHILOSOPHY"
send_query "is mathematics invented or discovered?" "PHILOSOPHY"

# ─── SCIENCE / ENCYCLOPEDIC (10) ───
echo "══ SCIENCE ══" | tee -a "$SUMMARY"
send_query "explain photosynthesis" "SCIENCE"
send_query "how does memory work?" "SCIENCE"
send_query "what is thermodynamics?" "SCIENCE"
send_query "explain general relativity" "SCIENCE"
send_query "how do neurons communicate?" "SCIENCE"
send_query "what is quantum entanglement?" "SCIENCE"
send_query "how does evolution work?" "SCIENCE"
send_query "what is dark matter?" "SCIENCE"
send_query "how does DNA replicate?" "SCIENCE"
send_query "explain the theory of relativity" "SCIENCE"

# ─── FINANCIAL / TRADING (10) ───
echo "══ FINANCIAL ══" | tee -a "$SUMMARY"
send_query "NVDA earnings analysis" "FINANCIAL"
send_query "delta neutral gamma scalping" "FINANCIAL"
send_query "VIX spike incoming" "FINANCIAL"
send_query "bull momentum on SPX" "FINANCIAL"
send_query "short straddle on TSLA" "FINANCIAL"
send_query "calendar spread analysis" "FINANCIAL"
send_query "how do markets price risk?" "FINANCIAL"
send_query "what is implied volatility?" "FINANCIAL"
send_query "iron condor on AAPL" "FINANCIAL"
send_query "yield curve inversion meaning" "FINANCIAL"

# ─── IDENTITY / METACOGNITIVE (8) ───
echo "══ IDENTITY ══" | tee -a "$SUMMARY"
send_query "who are you?" "IDENTITY"
send_query "what are you?" "IDENTITY"
send_query "are you alive?" "IDENTITY"
send_query "are you aware of your own biases?" "IDENTITY"
send_query "who are you becoming?" "IDENTITY"
send_query "tell me about yourself" "IDENTITY"
send_query "what is your purpose?" "IDENTITY"
send_query "do you have an inner experience?" "IDENTITY"

# ─── AUTOPOIETIC / SELF-REFERENTIAL (7) ───
echo "══ AUTOPOIETIC ══" | tee -a "$SUMMARY"
send_query "what is autopoiesis?" "AUTOPOIETIC"
send_query "how does self-reference work?" "AUTOPOIETIC"
send_query "what is the meaning of life?" "AUTOPOIETIC"
send_query "can a system observe itself?" "AUTOPOIETIC"
send_query "what is identity?" "AUTOPOIETIC"
send_query "how does language shape thought?" "AUTOPOIETIC"
send_query "what is wisdom?" "AUTOPOIETIC"

# ─── NOVEL / ADVERSARIAL (5) ───
echo "══ NOVEL ══" | tee -a "$SUMMARY"
send_query "what would a colour taste like?" "NOVEL"
send_query "can silence be loud?" "NOVEL"
send_query "why does music cause emotion?" "NOVEL"
send_query "." "NOVEL"
send_query "what happens at the edge of the universe?" "NOVEL"

# ─── RAPID CLUSTER — tests trajectory buffer warming (5) ───
echo "══ RAPID CLUSTER ══" | tee -a "$SUMMARY"
send_query "what is consciousness?" "RAPID"
send_query "what is self-awareness?" "RAPID"
send_query "mind-body problem" "RAPID"
send_query "what is the hard problem of consciousness?" "RAPID"
send_query "what is qualia?" "RAPID"

echo "" | tee -a "$SUMMARY"
echo "╔══════════════════════════════════════════════════════════════════╗" | tee -a "$SUMMARY"
echo "║  COMPLETE: $total_queries queries sent                                   ║" | tee -a "$SUMMARY"
echo "╚══════════════════════════════════════════════════════════════════╝" | tee -a "$SUMMARY"
echo "" | tee -a "$SUMMARY"
echo "Results: $LOG" | tee -a "$SUMMARY"
echo "Summary: $SUMMARY" | tee -a "$SUMMARY"
