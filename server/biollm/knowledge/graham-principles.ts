/**
 * FOUNDATIONAL INVESTMENT PHILOSOPHY
 *
 * Structured knowledge entries derived from Graham, Buffett, and classical
 * value investing frameworks. These are conceptual frameworks formalized
 * as structured entries -- not copyrighted text.
 *
 * Fed through the gastric system once at boot to create high-mass basins
 * in the manifold. These basins become gravitational attractors that shape
 * how the organism interprets SEC filings, market events, and financial news.
 */

import { knowledgeDigester } from '../learning/ingest/gastric-broth';
import type { DigestRequest } from '../learning/ingest/gastric-broth';

export interface KnowledgePrinciple {
  category: 'INVESTMENT_PHILOSOPHY' | 'VALUATION' | 'RISK_MANAGEMENT' | 'MACRO' | 'BEHAVIORAL';
  headline: string;
  content: string;
  source: string;
  confidence: number;
  tags: string[];
}

const PRINCIPLES: KnowledgePrinciple[] = [
  {
    category: 'INVESTMENT_PHILOSOPHY',
    headline: 'Margin of Safety',
    content: 'The margin of safety is the difference between intrinsic value and market price. A security purchased at a significant discount to intrinsic value provides a buffer against errors in analysis and unforeseen adverse developments. The margin of safety principle is the foundation of defensive investment. When the gap between price and value is wide, the investor has room for error. When the gap is narrow or negative, the investor is speculating on continued momentum rather than investing on demonstrated value.',
    source: 'Graham Framework',
    confidence: 0.99,
    tags: ['graham', 'margin-of-safety', 'defensive', 'valuation'],
  },
  {
    category: 'BEHAVIORAL',
    headline: 'Mr. Market Metaphor',
    content: 'The market is a voting machine in the short run and a weighing machine in the long run. Mr. Market offers prices daily driven by emotion, not analysis. The intelligent investor exploits Mr. Market mood swings rather than being guided by them. This is the reflexivity principle: market participants collective emotion creates the mispricing that disciplined investors exploit. The key insight is that the market is a counterparty offering prices, not an authority declaring values.',
    source: 'Graham Framework',
    confidence: 0.99,
    tags: ['graham', 'mr-market', 'reflexivity', 'behavioral'],
  },
  {
    category: 'INVESTMENT_PHILOSOPHY',
    headline: 'Investment vs Speculation',
    content: 'An investment operation is one which, upon thorough analysis, promises safety of principal and an adequate return. Operations not meeting these requirements are speculative. The distinction matters because it determines position sizing, risk tolerance, and governance constraints. Defensive investors restrict themselves to high-grade bonds and leading common stocks at reasonable prices. Enterprising investors may venture further but must apply proportionally more rigorous analysis.',
    source: 'Graham Framework',
    confidence: 0.99,
    tags: ['graham', 'investment', 'speculation', 'governance'],
  },
  {
    category: 'VALUATION',
    headline: 'Intrinsic Value Computation',
    content: 'Intrinsic value is the present value of all future cash flows discounted at an appropriate rate. It is not a precise number but a range. The analyst estimates future earnings power, applies a capitalization factor reflecting growth and stability, and compares the result to market price. When market price is significantly below the lower bound of the intrinsic value range, a margin of safety exists. The discount rate must reflect the risk-free rate plus a premium for business risk, financial risk, and liquidity risk.',
    source: 'Graham-Dodd Framework',
    confidence: 0.95,
    tags: ['valuation', 'intrinsic-value', 'dcf', 'discount-rate'],
  },
  {
    category: 'RISK_MANAGEMENT',
    headline: 'Defensive vs Enterprising Investor',
    content: 'The defensive investor seeks safety and freedom from bother. The enterprising investor is willing to devote time and care to security selection. The defensive investor holds a balanced portfolio of high-grade bonds and diversified common stocks. The enterprising investor may pursue special situations, undervalued securities, and bargain issues, but must apply rigorous analysis. The key governance principle: the level of analysis must match the level of risk taken.',
    source: 'Graham Framework',
    confidence: 0.99,
    tags: ['graham', 'defensive', 'enterprising', 'risk-level'],
  },
  {
    category: 'VALUATION',
    headline: 'Earnings Quality Analysis',
    content: 'Reported earnings are not necessarily true earnings. The intelligent analyst examines: consistency of earnings over multiple years, relationship between earnings and dividends, quality of accounting methods, presence of non-recurring items, and trend of profit margins. A company reporting steadily rising earnings through aggressive accounting is less reliable than one reporting moderate but conservatively measured earnings. Earnings quality is the foundation of valuation accuracy.',
    source: 'Graham-Dodd Framework',
    confidence: 0.95,
    tags: ['earnings', 'accounting', 'quality', 'analysis'],
  },
  {
    category: 'INVESTMENT_PHILOSOPHY',
    headline: 'Economic Moats',
    content: 'A durable competitive advantage, or economic moat, protects a business from competition and allows it to earn above-average returns on capital over long periods. Moats come from network effects, switching costs, intangible assets like brands and patents, cost advantages from scale or process, and efficient scale in niche markets. The width of the moat determines how long the company can sustain above-average returns. Narrow moats erode within 5-10 years. Wide moats persist for decades.',
    source: 'Buffett Framework',
    confidence: 0.95,
    tags: ['buffett', 'moat', 'competitive-advantage', 'durability'],
  },
  {
    category: 'INVESTMENT_PHILOSOPHY',
    headline: 'Circle of Competence',
    content: 'Every investor has a circle of competence defined by their knowledge and experience. The size of the circle matters less than knowing its boundaries. Investing within the circle produces informed decisions. Investing outside it produces speculation disguised as analysis. The disciplined investor says no to opportunities outside their circle, even when they appear attractive. Expanding the circle requires genuine study, not casual familiarity.',
    source: 'Buffett Framework',
    confidence: 0.99,
    tags: ['buffett', 'competence', 'discipline', 'self-awareness'],
  },
  {
    category: 'RISK_MANAGEMENT',
    headline: 'Capital Allocation Discipline',
    content: 'Capital allocation is the most important job of management and the most important evaluation criterion for investors. Every dollar of retained earnings should generate at least one dollar of market value. Companies that retain earnings without generating adequate returns are destroying shareholder value. The best capital allocators invest in high-return projects, buy back shares when undervalued, pay dividends when no better use exists, and avoid empire-building acquisitions.',
    source: 'Buffett Framework',
    confidence: 0.95,
    tags: ['buffett', 'capital-allocation', 'management', 'returns'],
  },
  {
    category: 'BEHAVIORAL',
    headline: 'Fear and Greed Cycles',
    content: 'Markets oscillate between fear and greed. When others are greedy, prices exceed intrinsic value and the intelligent investor is cautious. When others are fearful, prices fall below intrinsic value and the intelligent investor is aggressive. This contrarian principle requires emotional discipline: buying when the market is panicking feels wrong but is mathematically correct when prices are below value. The cycle repeats because human psychology does not change.',
    source: 'Buffett Framework',
    confidence: 0.99,
    tags: ['buffett', 'fear', 'greed', 'contrarian', 'behavioral'],
  },
  {
    category: 'VALUATION',
    headline: 'Balance Sheet Fortress',
    content: 'A strong balance sheet provides survival insurance. Current ratio above 2, debt-to-equity below 1, and adequate working capital mean the company can survive economic downturns without dilutive financing. The balance sheet is the foundation on which earnings power rests. A company with strong earnings but a weak balance sheet is vulnerable. A company with moderate earnings but a fortress balance sheet can wait out adversity and emerge stronger.',
    source: 'Graham-Dodd Framework',
    confidence: 0.95,
    tags: ['graham', 'balance-sheet', 'financial-strength', 'survival'],
  },
  {
    category: 'MACRO',
    headline: 'Mean Reversion to Fair Value',
    content: 'Prices revert to intrinsic value over time. Overvalued securities decline. Undervalued securities appreciate. The mechanism is competition: high returns attract capital, increasing supply and reducing returns. Low returns repel capital, reducing supply and increasing returns. Mean reversion is the gravitational force of financial markets. It operates slowly and unevenly but inexorably. The investor who understands mean reversion has patience as an ally.',
    source: 'Classical Value Theory',
    confidence: 0.90,
    tags: ['mean-reversion', 'valuation', 'competition', 'patience'],
  },
  {
    category: 'RISK_MANAGEMENT',
    headline: 'Diversification as Ignorance Hedge',
    content: 'Diversification protects against ignorance. The investor who knows exactly what they own needs few positions. The investor who is uncertain needs many. Adequate diversification for the defensive investor means 10-30 securities across multiple industries. Over-diversification dilutes returns without meaningfully reducing risk. Under-diversification concentrates risk in ways the investor may not understand. The right level depends on the depth of analysis applied to each position.',
    source: 'Graham-Buffett Synthesis',
    confidence: 0.95,
    tags: ['diversification', 'risk', 'portfolio', 'concentration'],
  },
  {
    category: 'MACRO',
    headline: 'Interest Rate Gravity',
    content: 'Interest rates act as gravity on asset valuations. When rates are low, the present value of future cash flows increases, pulling asset prices higher. When rates rise, present values decrease and asset prices fall. The Federal Reserve controls short-term rates; the market sets long-term rates based on inflation expectations and risk appetite. Every valuation model is implicitly a bet on the future path of interest rates. The intelligent investor stress-tests valuations across a range of rate scenarios.',
    source: 'Buffett-Munger Framework',
    confidence: 0.90,
    tags: ['interest-rates', 'fed', 'valuation', 'gravity', 'macro'],
  },
  {
    category: 'VALUATION',
    headline: 'Owner Earnings',
    content: 'Owner earnings equal reported earnings plus depreciation and amortization, minus average annual capital expenditure required to maintain competitive position. This is the true cash flow available to the owner. Reported earnings include non-cash charges and exclude maintenance capital expenditure, making them unreliable for valuation. Owner earnings reveal what the business actually generates for its owners after maintaining its productive capacity.',
    source: 'Buffett Framework',
    confidence: 0.95,
    tags: ['buffett', 'owner-earnings', 'cash-flow', 'capex'],
  },
  {
    category: 'INVESTMENT_PHILOSOPHY',
    headline: 'Management Quality Assessment',
    content: 'Management quality is assessed through capital allocation track record, candor in communications, alignment of incentives with shareholders, and demonstrated ability to operate within a circle of competence. The best managers are rational capital allocators who treat shareholders as partners. Red flags include excessive compensation, empire-building acquisitions, aggressive accounting, and promotional language in shareholder communications. SEC filings reveal management quality through consistency, specificity, and honesty about challenges.',
    source: 'Buffett Framework',
    confidence: 0.90,
    tags: ['management', 'governance', 'alignment', 'sec-filings'],
  },
  {
    category: 'MACRO',
    headline: 'Monetary Policy Transmission',
    content: 'Federal Reserve policy changes transmit through the economy via multiple channels: the interest rate channel affects borrowing costs, the wealth channel affects asset prices, the credit channel affects lending standards, and the expectations channel affects business and consumer confidence. FOMC statements, meeting minutes, and Fed speeches signal policy direction before formal rate changes. The intelligent observer reads Fed communications for changes in language, emphasis, and dissent patterns.',
    source: 'Macro Framework',
    confidence: 0.85,
    tags: ['fed', 'monetary-policy', 'transmission', 'fomc'],
  },
  {
    category: 'BEHAVIORAL',
    headline: 'Anchoring and Recency Bias',
    content: 'Investors anchor to recent prices and extrapolate recent trends. A stock that has risen feels safe; one that has fallen feels dangerous. This is backwards: a stock that has risen is more expensive and offers less margin of safety. A stock that has fallen may offer more margin of safety if intrinsic value has not changed. The intelligent investor anchors to intrinsic value, not market price. Every price change is an invitation to reassess value, not a signal to follow the crowd.',
    source: 'Behavioral Finance',
    confidence: 0.90,
    tags: ['behavioral', 'anchoring', 'recency', 'bias', 'psychology'],
  },
  {
    category: 'RISK_MANAGEMENT',
    headline: 'Position Sizing and Kelly Criterion',
    content: 'Position size should reflect conviction level and edge magnitude. The Kelly criterion provides the mathematically optimal bet size: fraction = edge / odds. Overbetting leads to ruin even with positive expected value. Underbetting leaves returns on the table. In practice, half-Kelly or quarter-Kelly provides a margin of safety against estimation errors in edge and odds. The key insight: how much you bet matters as much as what you bet on.',
    source: 'Kelly-Thorp Framework',
    confidence: 0.85,
    tags: ['kelly', 'position-sizing', 'risk', 'bet-sizing'],
  },
  {
    category: 'VALUATION',
    headline: 'SEC Filing Analysis Framework',
    content: 'SEC filings are primary source documents filed under legal obligation. 10-K annual reports contain audited financials, risk factors, and management discussion. 10-Q quarterly reports provide interim updates. 8-K material event reports signal significant developments: earnings, acquisitions, executive changes, and material agreements. The intelligent analyst reads filings for what management emphasizes, what they minimize, changes in risk factor language between periods, and divergence between narrative and numbers.',
    source: 'Analytical Framework',
    confidence: 0.95,
    tags: ['sec', 'filings', '10-K', '10-Q', '8-K', 'analysis'],
  },
];

let hasIngested = false;

/**
 * Feed foundational investment principles through the gastric system.
 * Guarded against re-ingestion on redeploy.
 */
export async function ingestFoundationalKnowledge(): Promise<number> {
  if (hasIngested) {
    console.log('[GRAHAM] Foundational knowledge already ingested this session');
    return 0;
  }

  hasIngested = true;
  let ingested = 0;

  console.log(`[GRAHAM] Ingesting ${PRINCIPLES.length} foundational investment principles...`);

  for (const principle of PRINCIPLES) {
    const documentId = `graham_${principle.tags[0]}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const title = `[${principle.category}] ${principle.headline}`;
    const text = `${principle.headline}\n\n${principle.content}\n\nSource: ${principle.source}. Tags: ${principle.tags.join(', ')}.`;

    const request: DigestRequest = {
      documentId,
      title,
      text,
      sourceType: 'TEXT',
      metadata: { author: principle.source },
    };

    try {
      knowledgeDigester.digestDocument(request).catch(err => {
        console.error(`[GRAHAM] Digestion failed for ${principle.headline}:`, err);
      });
      ingested++;
    } catch (err) {
      console.error(`[GRAHAM] Error queuing ${principle.headline}:`, err);
    }
  }

  console.log(`[GRAHAM] Queued ${ingested}/${PRINCIPLES.length} principles for digestion`);
  return ingested;
}

export function getPrinciples(): KnowledgePrinciple[] {
  return [...PRINCIPLES];
}
