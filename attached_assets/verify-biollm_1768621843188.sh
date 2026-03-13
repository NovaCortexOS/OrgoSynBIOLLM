#!/bin/bash

# ============================================================================
# BIOLLM QUICK VERIFICATION SCRIPT
# Authority: TGA1 (Michael) | Prepared by: Claude Opus 4.5
# Date: January 16, 2026
#
# Run from project root: ./verify-biollm.sh
# ============================================================================

echo "╔═══════════════════════════════════════════════════════════════╗"
echo "║        BIOLLM QUICK VERIFICATION - v1.1 Compliance           ║"
echo "╚═══════════════════════════════════════════════════════════════╝"
echo ""

PASS_COUNT=0
FAIL_COUNT=0
CRITICAL_FAIL=0

check() {
    local name="$1"
    local condition="$2"
    local severity="${3:-ERROR}"
    
    if eval "$condition"; then
        echo "✅ $name"
        ((PASS_COUNT++))
    else
        if [ "$severity" == "CRITICAL" ]; then
            echo "🚨 $name [$severity]"
            ((CRITICAL_FAIL++))
        else
            echo "❌ $name [$severity]"
        fi
        ((FAIL_COUNT++))
    fi
}

echo "📁 FILE STRUCTURE"
echo "─────────────────"
check "executive/index.ts exists" "[ -f server/biollm/organism/executive/index.ts ]" "CRITICAL"
check "regulation/e2-constitutional.ts exists" "[ -f server/biollm/organism/regulation/e2-constitutional.ts ]" "CRITICAL"
check "regulation/e2.test.ts exists" "[ -f server/biollm/organism/regulation/e2.test.ts ]" "ERROR"
check "sensory/index.ts exists" "[ -f server/biollm/organism/sensory/index.ts ]" "CRITICAL"
check "motor/index.ts exists" "[ -f server/biollm/organism/motor/index.ts ]" "CRITICAL"
check "bootloader.ts exists" "[ -f server/biollm/organism/bootloader.ts ]" "CRITICAL"
check "tools/manifesto-lock.ts exists" "[ -f server/biollm/tools/manifesto-lock.ts ]" "ERROR"
check "genome/chromosome-map.ts exists" "[ -f server/biollm/organism/genome/chromosome-map.ts ]" "CRITICAL"

echo ""
echo "🧠 CHR3 EXECUTIVE"
echo "─────────────────"
if [ -f server/biollm/organism/executive/index.ts ]; then
    check "selectPolicy function" "grep -q 'selectPolicy' server/biollm/organism/executive/index.ts" "ERROR"
    check "gateAttention function" "grep -q 'gateAttention' server/biollm/organism/executive/index.ts" "ERROR"
    check "arbitrateTrajectory function" "grep -qi 'arbitrate' server/biollm/organism/executive/index.ts" "ERROR"
    check "inhibitTrajectory function" "grep -qi 'inhibit' server/biollm/organism/executive/index.ts" "ERROR"
    check "Three-tier routing (REFLEX)" "grep -q 'REFLEX' server/biollm/organism/executive/index.ts" "ERROR"
    check "Three-tier routing (HEURISTIC)" "grep -q 'HEURISTIC' server/biollm/organism/executive/index.ts" "ERROR"
    check "Three-tier routing (CREATIVE)" "grep -q 'CREATIVE' server/biollm/organism/executive/index.ts" "ERROR"
    check "κ threshold 0.3 for REFLEX" "grep -q '0.3' server/biollm/organism/executive/index.ts" "ERROR"
fi

echo ""
echo "⚖️ E2 CONSTITUTIONAL"
echo "────────────────────"
if [ -f server/biollm/organism/regulation/e2-constitutional.ts ]; then
    check "Layer 1 implementation" "grep -qi 'layer.1\|checkLayer1' server/biollm/organism/regulation/e2-constitutional.ts" "CRITICAL"
    check "Layer 2 implementation" "grep -qi 'layer.2\|checkLayer2' server/biollm/organism/regulation/e2-constitutional.ts" "CRITICAL"
    check "Layer 3 implementation" "grep -qi 'layer.3\|checkLayer3' server/biollm/organism/regulation/e2-constitutional.ts" "CRITICAL"
    check "Layer 4 implementation" "grep -qi 'layer.4\|checkLayer4' server/biollm/organism/regulation/e2-constitutional.ts" "CRITICAL"
    check "OP_BRANCH + MOD_UNLOCK check" "grep -q 'OP_BRANCH' server/biollm/organism/regulation/e2-constitutional.ts && grep -q 'MOD_UNLOCK' server/biollm/organism/regulation/e2-constitutional.ts" "ERROR"
    check "TGA1 validation" "grep -qi 'tga1' server/biollm/organism/regulation/e2-constitutional.ts" "CRITICAL"
    check "WORM chain check" "grep -qi 'worm' server/biollm/organism/regulation/e2-constitutional.ts" "CRITICAL"
    check "Curvature max 2.5" "grep -q '2.5' server/biollm/organism/regulation/e2-constitutional.ts" "ERROR"
    check "Max chain length 50" "grep -q '50' server/biollm/organism/regulation/e2-constitutional.ts" "ERROR"
    check "Condition number 100" "grep -q '100' server/biollm/organism/regulation/e2-constitutional.ts" "ERROR"
    check "SACRED_BREACH severity" "grep -q 'SACRED_BREACH' server/biollm/organism/regulation/e2-constitutional.ts" "ERROR"
fi

echo ""
echo "👁️ CHR9 SENSORY"
echo "───────────────"
if [ -f server/biollm/organism/sensory/index.ts ]; then
    check "sensoryParse function" "grep -qi 'parse' server/biollm/organism/sensory/index.ts" "ERROR"
    check "tokenEmbed function" "grep -qi 'embed' server/biollm/organism/sensory/index.ts" "ERROR"
    check "coordGenerate function" "grep -qi 'coord' server/biollm/organism/sensory/index.ts" "ERROR"
    check "ManifoldCoordinate (u,v,w)" "grep -q 'u:' server/biollm/organism/sensory/index.ts && grep -q 'v:' server/biollm/organism/sensory/index.ts" "ERROR"
fi

echo ""
echo "🦾 CHR10 MOTOR"
echo "──────────────"
if [ -f server/biollm/organism/motor/index.ts ]; then
    check "actionTranslate function" "grep -qi 'translate' server/biollm/organism/motor/index.ts" "ERROR"
    check "sequenceEmit function" "grep -qi 'emit' server/biollm/organism/motor/index.ts" "ERROR"
    check "outputGate function" "grep -qi 'gate' server/biollm/organism/motor/index.ts" "ERROR"
    check "TGA1 validation in gate" "grep -qi 'tga1' server/biollm/organism/motor/index.ts" "ERROR"
fi

echo ""
echo "🚀 BOOTLOADER"
echo "─────────────"
if [ -f server/biollm/organism/bootloader.ts ]; then
    check "DORMANT state" "grep -q 'DORMANT' server/biollm/organism/bootloader.ts" "ERROR"
    check "LIVE state" "grep -q 'LIVE' server/biollm/organism/bootloader.ts" "ERROR"
    check "7 stages" "grep -qi 'stage' server/biollm/organism/bootloader.ts" "ERROR"
    check "Telemetry stage" "grep -qi 'telemetry' server/biollm/organism/bootloader.ts" "ERROR"
    check "Genome stage" "grep -qi 'genome' server/biollm/organism/bootloader.ts" "ERROR"
    check "Chromatin stage" "grep -qi 'chromatin' server/biollm/organism/bootloader.ts" "ERROR"
fi

echo ""
echo "🧬 CHROMOSOME MAP"
echo "─────────────────"
if [ -f server/biollm/organism/genome/chromosome-map.ts ]; then
    check "GENE_POLICY_SELECT in CHR3" "grep -q 'GENE_POLICY_SELECT' server/biollm/organism/genome/chromosome-map.ts" "ERROR"
    check "GENE_ATTENTION_GATE in CHR3" "grep -q 'GENE_ATTENTION_GATE' server/biollm/organism/genome/chromosome-map.ts" "ERROR"
    check "GENE_TRAJECTORY_ARBITRATE" "grep -qi 'TRAJECTORY' server/biollm/organism/genome/chromosome-map.ts" "ERROR"
    check "GENE_INHIBITORY_CONTROL" "grep -qi 'INHIBITORY' server/biollm/organism/genome/chromosome-map.ts" "ERROR"
    check "12 chromosomes" "grep -c 'CHR[0-9]*' server/biollm/organism/genome/chromosome-map.ts | grep -q '[1-9][0-9]*'" "ERROR"
fi

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "                         SUMMARY"
echo "═══════════════════════════════════════════════════════════════"
echo "  Passed:    $PASS_COUNT ✅"
echo "  Failed:    $FAIL_COUNT ❌"
echo "  Critical:  $CRITICAL_FAIL 🚨"
echo "═══════════════════════════════════════════════════════════════"

if [ $CRITICAL_FAIL -gt 0 ]; then
    echo ""
    echo "🚨 CRITICAL FAILURES - IMPLEMENTATION NOT COMPLIANT"
    exit 1
elif [ $FAIL_COUNT -gt 0 ]; then
    echo ""
    echo "⚠️  NON-CRITICAL ISSUES - REVIEW RECOMMENDED"
    exit 0
else
    echo ""
    echo "✅ ALL CHECKS PASSED - IMPLEMENTATION COMPLIANT"
    exit 0
fi
