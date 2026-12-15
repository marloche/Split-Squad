// The Guide tab. Every claim here is backed by a source checked in Split-Squad-Research (vault).
import { SPLITS } from '../data/splits.ts';
import { TARGETS } from '../data/targets.ts';

const cite = (n: number) => `<sup><a href="#src-${n}">[${n}]</a></sup>`;

export function guideHTML(): string {
  const rows = SPLITS.map((s) => `<tr><td>${s.name}</td><td>${s.perWeek}</td><td>${s.freq}</td><td>${s.level}</td></tr>`).join('');
  return `
  <article class="guide">
    <h2>What's the best split?</h2>
    <p class="lead">Short answer: <b>the one you can recover from and actually stick to.</b> Here's why.</p>

    <div class="card tip"><h3>1. Weekly sets matter most</h3>
      <p>More hard sets per muscle each week gives more growth, with diminishing returns ${cite(4)}. The same goes for strength ${cite(5)}.</p></div>

    <div class="card tip"><h3>2. How often matters less</h3>
      <p>When weekly sets are equal, training a muscle once a week or 2-3 times a week gives similar growth ${cite(2)}${cite(3)}. An earlier review leaned toward more often, but it had few volume-matched studies ${cite(1)}.</p></div>

    <div class="card tip"><h3>3. So why 2x a week?</h3>
      <p>Not magic, just practical. Fifteen hard sets split over two days are easier to do well than fifteen in one. Strength may like more frequent practice a bit more than size does, but that comes from a preprint, so it's not settled ${cite(6)}.</p></div>

    <div class="card tip"><h3>4. How many sets?</h3>
      <p>Split-Squad aims for <b>${TARGETS.low}-${TARGETS.high} hard sets per muscle per week</b>. Under ${TARGETS.low} is likely leaving gains behind ${cite(4)}. Past ${TARGETS.high}, the evidence is thin and recovery becomes the limit. A 2022 review suggests 12-20 for trained men ${cite(7)}. Treat this as a working range, not a law.</p>
      <p class="small">A "hard" set means about 0-4 reps left in the tank. Sets that hit a muscle indirectly (e.g. bench press for triceps) count as half, an assumption you can change in Settings.</p></div>

    <h3>The splits</h3>
    <table class="tbl"><thead><tr><th>Split</th><th>Days</th><th>Each muscle</th><th>Good for</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="small">Pick by days you can train: 3 days → Full Body. 4 → Upper/Lower. 5 → Hybrid or Bro (watch the volume). 6 → PPL x2.</p>

    <h3>Where the evidence is thin</h3>
    <ul class="small">
      <li>Women, older lifters and beginners are underrepresented in these studies.</li>
      <li>How much an indirect set really counts is an open question.</li>
      <li>Very high volumes (20+ sets) have few studies behind them.</li>
    </ul>

    <h3>Sources</h3>
    <ol class="sources small">
      <li id="src-1">Schoenfeld BJ, Ogborn D, Krieger JW (2016). Effects of resistance training frequency on measures of muscle hypertrophy: a systematic review and meta-analysis. <i>Sports Medicine</i> 46(11):1689-1697. <a href="https://pubmed.ncbi.nlm.nih.gov/27102172/" target="_blank" rel="noopener">PubMed</a></li>
      <li id="src-2">Schoenfeld BJ, Grgic J, Krieger J (2019). How many times per week should a muscle be trained to maximize muscle hypertrophy? A systematic review and meta-analysis. <i>Journal of Sports Sciences</i> 37(11):1286-1295.</li>
      <li id="src-3">Grgic J, Schoenfeld BJ, Latella C (2019). Resistance training frequency and skeletal muscle hypertrophy: a review of available evidence. <i>J Sci Med Sport</i>. <a href="https://pubmed.ncbi.nlm.nih.gov/30236847/" target="_blank" rel="noopener">PubMed</a></li>
      <li id="src-4">Schoenfeld BJ, Ogborn D, Krieger JW (2017). Dose-response relationship between weekly resistance training volume and increases in muscle mass. <i>Journal of Sports Sciences</i>. doi:10.1080/02640414.2016.1210197</li>
      <li id="src-5">Ralston GW et al. (2017). The effect of weekly set volume on strength gain: a meta-analysis. <i>Sports Medicine</i>. <a href="https://pubmed.ncbi.nlm.nih.gov/28755103/" target="_blank" rel="noopener">PubMed</a></li>
      <li id="src-6">Pelland JC et al. Resistance training dose-response: meta-regressions exploring volume and frequency. <i>SportRxiv preprint</i>, not peer-reviewed. <a href="https://sportrxiv.org/index.php/server/preprint/view/460" target="_blank" rel="noopener">SportRxiv</a></li>
      <li id="src-7">Systematic review of weekly set volume and hypertrophy (2022). <i>Journal of Human Kinetics</i>. <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8884877" target="_blank" rel="noopener">PMC</a></li>
    </ol>
  </article>`;
}
