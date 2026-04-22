'use strict';

/* ─────────────────────────────────────────────
   WEIGHT CONFIGURATION
   Each category has a weight (must sum to 1.0).
   Factors within each category are averaged.
───────────────────────────────────────────── */
const WEIGHTS = {
  living:      0.12,   // housing, neighborhood, space, school proximity
  parenting:   0.22,   // bond, education, healthcare, nurturing, routine
  financial:   0.10,   // employment, income, flexibility, childcare
  safety:      0.22,   // physical/mental health, DV, substance, criminal
  support:     0.08,   // family network, community
  coparenting: 0.16,   // communication, alienation, compliance, willingness
  child_needs: 0.10,   // continuity, preference, special needs
};

/* ─────────────────────────────────────────────
   SCALE COMPONENT BUILDER
───────────────────────────────────────────── */
function buildScaleGroups() {
  document.querySelectorAll('.scale-group').forEach(el => {
    const name = el.dataset.name;
    el.innerHTML = `
      <div class="scale-row">
        ${[1,2,3,4,5].map(v => `
          <button type="button" class="scale-btn" data-name="${name}" data-val="${v}"
            onclick="App.setScale('${name}',${v},this)">${v}</button>
        `).join('')}
      </div>
      <div class="scale-labels"><span>Poor / Low</span><span>Average</span><span>Excellent / High</span></div>
    `;
  });

  // Inverse scale (high number = bad, so we flip the label)
  document.querySelectorAll('.scale-group-inverse').forEach(el => {
    const name = el.dataset.name;
    el.innerHTML = `
      <div class="scale-row">
        ${[1,2,3,4,5].map(v => `
          <button type="button" class="scale-btn" data-name="${name}" data-val="${v}"
            onclick="App.setScale('${name}',${v},this)">${v}</button>
        `).join('')}
      </div>
      <div class="scale-labels"><span>Very High Conflict</span><span>Moderate</span><span>Very Low Conflict</span></div>
    `;
  });
}

/* ─────────────────────────────────────────────
   APP STATE
───────────────────────────────────────────── */
const state = {};

const App = {
  /* ── init ── */
  init() {
    buildScaleGroups();
  },

  setScale(name, val, btn) {
    state[name] = val;
    const row = btn.closest('.scale-row');
    row.querySelectorAll('.scale-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
  },

  /* ── navigation ── */
  start() {
    this._show('screen-1');
    document.getElementById('assessment-header').classList.remove('hidden');
    this._updateProgress(1);
  },
  goWelcome() {
    this._show('screen-welcome');
    document.getElementById('assessment-header').classList.add('hidden');
  },

  next(fromStep) {
    const missing = this._collectStep(fromStep);
    if (missing.length) {
      alert('Please answer all questions before continuing:\n• ' + missing.join('\n• '));
      return;
    }
    const nextStep = fromStep + 1;
    if (nextStep === 7) this._buildReviewChecklist();
    this._show('screen-' + nextStep);
    this._updateProgress(nextStep);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },
  back(fromStep) {
    const prev = fromStep - 1;
    this._show(prev === 0 ? 'screen-welcome' : 'screen-' + prev);
    if (prev === 0) document.getElementById('assessment-header').classList.add('hidden');
    else this._updateProgress(prev);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  _updateProgress(step) {
    const pct = Math.round(((step - 1) / 7) * 100);
    document.getElementById('progress-fill').style.width = pct + '%';
    document.getElementById('progress-label').textContent = `Step ${step} of 7`;
  },

  _show(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
  },

  /* ── collect form data ── */
  _collectStep(step) {
    const screen = document.getElementById('screen-' + step);
    const missing = [];

    /* Radio groups */
    screen.querySelectorAll('.radio-group').forEach(group => {
      const inputs = group.querySelectorAll('input[type="radio"]');
      if (!inputs.length) return;
      const name = inputs[0].name;
      const checked = group.querySelector('input:checked');
      if (!checked) {
        const label = group.closest('.field-group')?.querySelector('label')?.textContent?.trim()?.split('\n')[0] || name;
        missing.push(label.substring(0, 60));
      } else {
        state[name] = checked.value;
      }
    });

    /* Selects */
    screen.querySelectorAll('select').forEach(sel => {
      if (!sel.value) {
        const label = sel.closest('.field-group')?.querySelector('label')?.textContent?.trim() || sel.name;
        missing.push(label.substring(0, 60));
      } else {
        state[sel.name] = sel.value;
      }
    });

    /* Scale buttons (data-name) — check required ones */
    const requiredScales = {
      2: ['p1_housing','p1_neighborhood','p1_school_prox','p1_bond','p1_education_inv',
          'p1_health_inv','p1_nurturing','p1_routine','p1_financial','p1_schedule_flex',
          'p1_childcare','p1_phys_health','p1_mental_health','p1_family_support','p1_community'],
      3: ['p2_housing','p2_neighborhood','p2_school_prox','p2_bond','p2_education_inv',
          'p2_health_inv','p2_nurturing','p2_routine','p2_financial','p2_schedule_flex',
          'p2_childcare','p2_phys_health','p2_mental_health','p2_family_support','p2_community'],
      4: ['co_communication','co_conflict'],
      5: ['cw_emotional','cw_academic','cw_p1_extended','cw_p2_extended'],
    };
    if (requiredScales[step]) {
      requiredScales[step].forEach(name => {
        if (!state[name]) {
          const el = screen.querySelector(`[data-name="${name}"]`);
          const label = el?.closest('.field-group')?.querySelector('label')?.textContent?.trim() || name;
          missing.push(label.substring(0, 60));
        }
      });
    }

    /* Textarea (optional) */
    screen.querySelectorAll('textarea').forEach(t => {
      if (t.name) state[t.name] = t.value.trim();
    });

    return missing;
  },

  /* ── review checklist ── */
  _buildReviewChecklist() {
    const sections = [
      { title: 'Child Information', keys: ['num_children','youngest_age','special_needs','in_school','social_ties','child_pref','siblings_together'] },
      { title: 'Parent 1 Profile', keys: ['p1_housing','p1_bond','p1_financial','p1_substance','p1_dv','p1_criminal'] },
      { title: 'Parent 2 Profile', keys: ['p2_housing','p2_bond','p2_financial','p2_substance','p2_dv','p2_criminal'] },
      { title: 'Co-Parenting', keys: ['co_communication','co_conflict','co_alienation','co_compliance','co_distance'] },
      { title: 'Child Wellbeing', keys: ['cw_emotional','cw_academic','cw_therapy'] },
      { title: 'Risk Factors', keys: ['risk_cps','risk_restraining','risk_gatekeeping'] },
    ];
    let html = '';
    sections.forEach(sec => {
      html += `<div class="review-section">
        <div class="review-section-title">${sec.title}</div>`;
      sec.keys.forEach(k => {
        const val = state[k];
        const icon = val ? '✅' : '⚠️';
        const cls  = val ? 'check' : 'miss';
        html += `<div class="review-item"><span class="${cls}">${icon}</span> <span>${k.replace(/_/g,' ')}: ${val || 'Not answered'}</span></div>`;
      });
      html += '</div>';
    });
    document.getElementById('review-checklist').innerHTML = html;
  },

  /* ────────────────────────────────────────────
     SCORING ENGINE
  ──────────────────────────────────────────── */
  calculate() {
    this._collectStep(7);
    const scores = this._computeScores();
    const result = this._determineVerdict(scores);
    this._renderResults(scores, result);
    this._show('screen-results');
    document.getElementById('assessment-header').classList.add('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  _s(key) { return parseFloat(state[key]) || 3; },

  _computeScores() {
    const s = state;

    // ── LIVING ENVIRONMENT (scale 1-5 each)
    const p1_living = avg([
      this._s('p1_housing'),
      this._s('p1_neighborhood'),
      this._s('p1_own_room'),
      this._s('p1_school_prox'),
    ]);
    const p2_living = avg([
      this._s('p2_housing'),
      this._s('p2_neighborhood'),
      this._s('p2_own_room'),
      this._s('p2_school_prox'),
    ]);

    // ── PARENTING CAPACITY
    const p1_parenting = avg([
      this._s('p1_bond'),
      this._s('p1_education_inv'),
      this._s('p1_health_inv'),
      this._s('p1_nurturing'),
      this._s('p1_routine'),
    ]);
    const p2_parenting = avg([
      this._s('p2_bond'),
      this._s('p2_education_inv'),
      this._s('p2_health_inv'),
      this._s('p2_nurturing'),
      this._s('p2_routine'),
    ]);

    // ── FINANCIAL & EMPLOYMENT
    const p1_financial = avg([
      this._s('p1_financial'),
      this._s('p1_schedule_flex'),
      this._s('p1_childcare'),
    ]);
    const p2_financial = avg([
      this._s('p2_financial'),
      this._s('p2_schedule_flex'),
      this._s('p2_childcare'),
    ]);

    // ── SAFETY (DV/criminal are already pre-scored as integers)
    const p1_safety = avg([
      this._s('p1_phys_health'),
      this._s('p1_mental_health'),
      this._s('p1_substance'),
      this._s('p1_dv'),
      this._s('p1_criminal'),
    ]);
    const p2_safety = avg([
      this._s('p2_phys_health'),
      this._s('p2_mental_health'),
      this._s('p2_substance'),
      this._s('p2_dv'),
      this._s('p2_criminal'),
    ]);

    // ── SUPPORT NETWORK
    const p1_support = avg([
      this._s('p1_family_support'),
      this._s('p1_community'),
    ]);
    const p2_support = avg([
      this._s('p2_family_support'),
      this._s('p2_community'),
    ]);

    // ── CO-PARENTING (affects both, but alienation/compliance favours one)
    let co_p1 = avg([
      this._s('co_communication'),
      this._s('co_conflict'),          // already inverse scale (5=low conflict)
      this._s('co_p1_support_p2'),
    ]);
    let co_p2 = avg([
      this._s('co_communication'),
      this._s('co_conflict'),
      this._s('co_p2_support_p1'),
    ]);

    // Alienation penalty
    if (s.co_alienation === 'mild_p1')    co_p1 -= 0.5;
    if (s.co_alienation === 'serious_p1') co_p1 -= 1.5;
    if (s.co_alienation === 'mild_p2')    co_p2 -= 0.5;
    if (s.co_alienation === 'serious_p2') co_p2 -= 1.5;

    // Compliance
    if (s.co_compliance === 'p1_issues')   co_p1 -= 0.5;
    if (s.co_compliance === 'p2_issues')   co_p2 -= 0.5;
    if (s.co_compliance === 'both_issues') { co_p1 -= 0.5; co_p2 -= 0.5; }

    co_p1 = clamp(co_p1, 1, 5);
    co_p2 = clamp(co_p2, 1, 5);

    // ── CHILD NEEDS (how well each parent meets them)
    // Extended family relationships count towards the parent's side
    const cw_p1_extended = this._s('cw_p1_extended');
    const cw_p2_extended = this._s('cw_p2_extended');

    // Child preference
    let pref_p1 = 3, pref_p2 = 3;
    const age = s.youngest_age;
    const prefWeight = age === 'teen' ? 1.0 : age === 'tween' ? 0.7 : 0.3;
    if (s.child_pref === 'parent1') { pref_p1 = 5; pref_p2 = 2; }
    if (s.child_pref === 'parent2') { pref_p1 = 2; pref_p2 = 5; }

    const p1_child_needs = avg([
      cw_p1_extended,
      3 + (pref_p1 - 3) * prefWeight,  // weighted by age
    ]);
    const p2_child_needs = avg([
      cw_p2_extended,
      3 + (pref_p2 - 3) * prefWeight,
    ]);

    // ── WEIGHTED TOTALS
    const p1_total =
      p1_living    * WEIGHTS.living    +
      p1_parenting * WEIGHTS.parenting +
      p1_financial * WEIGHTS.financial +
      p1_safety    * WEIGHTS.safety    +
      p1_support   * WEIGHTS.support   +
      co_p1        * WEIGHTS.coparenting +
      p1_child_needs * WEIGHTS.child_needs;

    const p2_total =
      p2_living    * WEIGHTS.living    +
      p2_parenting * WEIGHTS.parenting +
      p2_financial * WEIGHTS.financial +
      p2_safety    * WEIGHTS.safety    +
      p2_support   * WEIGHTS.support   +
      co_p2        * WEIGHTS.coparenting +
      p2_child_needs * WEIGHTS.child_needs;

    return {
      p1: {
        total: p1_total,
        living: p1_living, parenting: p1_parenting, financial: p1_financial,
        safety: p1_safety, support: p1_support, coparenting: co_p1, child_needs: p1_child_needs,
      },
      p2: {
        total: p2_total,
        living: p2_living, parenting: p2_parenting, financial: p2_financial,
        safety: p2_safety, support: p2_support, coparenting: co_p2, child_needs: p2_child_needs,
      },
    };
  },

  _determineVerdict(scores) {
    const s = state;
    const diff = scores.p1.total - scores.p2.total;
    const maxScore = 5;
    const pct1 = (scores.p1.total / maxScore) * 100;
    const pct2 = (scores.p2.total / maxScore) * 100;

    // ── HARD OVERRIDES (safety critical) ──
    // Active DV
    if (s.p1_dv === '0') return { type: 'sole2', forced: true, reason: 'Active domestic violence concern for Parent 1 is a critical safety override.' };
    if (s.p2_dv === '0') return { type: 'sole1', forced: true, reason: 'Active domestic violence concern for Parent 2 is a critical safety override.' };
    // Founded CPS
    if (s.risk_cps === 'founded_p1') return { type: 'sole2', forced: true, reason: 'Founded CPS finding involving Parent 1 is a critical safety override.' };
    if (s.risk_cps === 'founded_p2') return { type: 'sole1', forced: true, reason: 'Founded CPS finding involving Parent 2 is a critical safety override.' };
    // Restraining order
    if (s.risk_restraining === 'against_p1') return { type: 'sole2', forced: true, reason: 'Active protection order against Parent 1 requires primary placement with Parent 2.' };
    if (s.risk_restraining === 'against_p2') return { type: 'sole1', forced: true, reason: 'Active protection order against Parent 2 requires primary placement with Parent 1.' };

    // Distance modifier
    const distanceJointOK = ['close','moderate'].includes(s.co_distance);

    // Geography penalty on joint if very far
    const canJoint = distanceJointOK && s.co_distance !== 'very_far';

    // Relocation penalty
    let reloPenalty = 0;
    if (s.co_relocation === 'p1') reloPenalty = -0.3;   // disfavor sole P1 if they're moving
    if (s.co_relocation === 'p2') reloPenalty = 0.3;

    const adjustedDiff = diff + reloPenalty;
    const absDiff = Math.abs(adjustedDiff);

    // Confidence
    const confidence = Math.min(100, Math.round(30 + absDiff * 30));

    if (absDiff < 0.25 && canJoint) {
      return { type: 'joint', diff: adjustedDiff, pct1, pct2, confidence,
        label: 'Joint / Equal Custody (50/50)',
        verdictClass: 'verdict-joint',
        description: 'Both parents show comparable strengths across all assessed categories. A shared parenting plan with equal time-sharing is recommended, provided both parents can communicate effectively and live in reasonable proximity.' };
    }

    if (adjustedDiff > 0) {
      if (absDiff >= 0.9 || !canJoint) {
        return { type: 'sole1', diff: adjustedDiff, pct1, pct2, confidence,
          label: 'Primary Custody — Parent 1 (Sole or Majority)',
          verdictClass: 'verdict-primary1',
          description: 'Parent 1 demonstrates significantly stronger overall suitability across safety, parenting, and stability factors. Primary or sole physical custody with structured visitation for Parent 2 is suggested.' };
      }
      return { type: 'primary1', diff: adjustedDiff, pct1, pct2, confidence,
        label: 'Primary Custody — Parent 1 with Liberal Visitation',
        verdictClass: 'verdict-primary1',
        description: 'Parent 1 shows a meaningful edge across multiple categories. Primary physical custody with Parent 1 and generous, regular visitation for Parent 2 (e.g., every other weekend plus one weeknight) is recommended.' };
    } else {
      const d = -adjustedDiff;
      if (d >= 0.9 || !canJoint) {
        return { type: 'sole2', diff: adjustedDiff, pct1, pct2, confidence,
          label: 'Primary Custody — Parent 2 (Sole or Majority)',
          verdictClass: 'verdict-primary2',
          description: 'Parent 2 demonstrates significantly stronger overall suitability across safety, parenting, and stability factors. Primary or sole physical custody with structured visitation for Parent 1 is suggested.' };
      }
      return { type: 'primary2', diff: adjustedDiff, pct1, pct2, confidence,
        label: 'Primary Custody — Parent 2 with Liberal Visitation',
        verdictClass: 'verdict-primary2',
        description: 'Parent 2 shows a meaningful edge across multiple categories. Primary physical custody with Parent 2 and generous, regular visitation for Parent 1 is recommended.' };
    }
  },

  /* ────────────────────────────────────────────
     RENDER RESULTS
  ──────────────────────────────────────────── */
  _renderResults(scores, verdict) {
    const s = state;
    const cats = [
      { key: 'living',     label: 'Living Environment' },
      { key: 'parenting',  label: 'Parenting Capacity' },
      { key: 'financial',  label: 'Financial Stability' },
      { key: 'safety',     label: 'Health & Safety' },
      { key: 'support',    label: 'Support Network' },
      { key: 'coparenting',label: 'Co-Parenting' },
      { key: 'child_needs',label: "Child's Needs" },
    ];

    const renderBar = (val, cls, maxVal = 5) => {
      const pct = Math.round((val / maxVal) * 100);
      return `<div class="cat-bar-wrap"><div class="cat-bar ${cls}" style="width:${pct}%"></div></div>`;
    };

    const factorsList = this._buildFactorsList(scores, verdict);

    const p1pct = Math.round((scores.p1.total / 5) * 100);
    const p2pct = Math.round((scores.p2.total / 5) * 100);

    const notesHtml = s.notes
      ? `<div class="results-section-title">Additional Notes</div>
         <p style="font-size:.9rem;color:var(--slate-700);background:var(--slate-50);border-radius:8px;padding:1rem;">${escHtml(s.notes)}</p>`
      : '';

    document.getElementById('results-content').innerHTML = `
      <div class="result-hero">
        <div style="font-size:.8rem;text-transform:uppercase;letter-spacing:.1em;color:var(--slate-400);margin-bottom:.5rem;">RECOMMENDED ARRANGEMENT</div>
        <div class="result-verdict ${verdict.verdictClass}">${verdict.label}</div>
        <p class="result-subtitle">${verdict.description}</p>
        ${verdict.forced ? `<div style="background:#fee2e2;border-left:4px solid #dc2626;border-radius:8px;padding:.85rem 1.1rem;margin-top:1rem;font-size:.88rem;color:#7f1d1d;max-width:520px;margin-left:auto;margin-right:auto;text-align:left;">
          <strong>⚠ Safety Override Active:</strong> ${verdict.reason}
        </div>` : ''}
      </div>

      <div class="confidence-bar-wrap">
        <div class="confidence-label">Assessment Confidence: <strong>${verdict.confidence || 70}%</strong></div>
        <div class="c-bar"><div class="c-fill" style="width:${verdict.confidence || 70}%;background:${confColor(verdict.confidence||70)}"></div></div>
        <div style="font-size:.75rem;color:var(--slate-400);">Based on score margin and completeness of answers</div>
      </div>

      <div class="results-section-title">Score Comparison</div>
      <div style="display:flex;gap:1rem;margin-bottom:1.5rem;flex-wrap:wrap;">
        <div style="flex:1;min-width:140px;background:var(--blue-lt);border-radius:12px;padding:1.2rem;text-align:center;">
          <div style="font-size:2.2rem;font-weight:800;color:var(--blue-dk);">${p1pct}%</div>
          <div style="font-size:.82rem;color:var(--blue-dk);font-weight:600;">Parent 1 Overall</div>
        </div>
        <div style="flex:1;min-width:140px;background:#ede9fe;border-radius:12px;padding:1.2rem;text-align:center;">
          <div style="font-size:2.2rem;font-weight:800;color:#4c1d95;">${p2pct}%</div>
          <div style="font-size:.82rem;color:#4c1d95;font-weight:600;">Parent 2 Overall</div>
        </div>
      </div>

      <div class="breakdown-grid">
        <div class="breakdown-card">
          <h4>Parent 1 — by Category</h4>
          ${cats.map(c => `
            <div class="cat-row">
              <span class="cat-name">${c.label}</span>
              ${renderBar(scores.p1[c.key], 'p1')}
              <span class="cat-score p1">${fmt(scores.p1[c.key])}</span>
            </div>`).join('')}
        </div>
        <div class="breakdown-card">
          <h4>Parent 2 — by Category</h4>
          ${cats.map(c => `
            <div class="cat-row">
              <span class="cat-name">${c.label}</span>
              ${renderBar(scores.p2[c.key], 'p2')}
              <span class="cat-score p2">${fmt(scores.p2[c.key])}</span>
            </div>`).join('')}
        </div>
      </div>

      <div class="results-section-title">Key Factors That Shaped This Recommendation</div>
      <ul class="factors-list">
        ${factorsList.map(f => `<li><span class="fi">${f.icon}</span><span>${f.text}</span></li>`).join('')}
      </ul>

      <div class="results-section-title">Suggested Next Steps</div>
      <ul class="factors-list">
        <li><span class="fi">⚖️</span><span>Consult a licensed family law attorney to review these findings in the context of your state's specific laws.</span></li>
        <li><span class="fi">🧑‍⚕️</span><span>Consider a neutral child psychologist or guardian ad litem evaluation if there are contested areas.</span></li>
        <li><span class="fi">🤝</span><span>Explore mediation to build a co-parenting plan that both parents agree to, reducing court conflict.</span></li>
        <li><span class="fi">📋</span><span>Document a parenting plan that specifies holiday schedules, decision-making authority, and communication protocols.</span></li>
        ${s.co_distance === 'very_far' ? '<li><span class="fi">✈️</span><span>Given the geographic distance, establish a detailed travel/transportation plan and define how virtual parenting time will work.</span></li>' : ''}
        ${(s.special_needs === 'moderate' || s.special_needs === 'significant') ? '<li><span class="fi">♿</span><span>Ensure the parenting plan specifically addresses the child\'s special needs, including medical appointments, therapy, and educational IEPs/504 plans.</span></li>' : ''}
        ${s.cw_therapy === 'needed_not_getting' ? '<li><span class="fi">💬</span><span>The child appears to need mental health support. Connecting them with a child therapist should be a priority regardless of the custody outcome.</span></li>' : ''}
      </ul>

      ${notesHtml}

      <div style="text-align:center;margin-top:2rem;font-size:.8rem;color:var(--slate-400);">
        Assessment completed ${new Date().toLocaleDateString('en-US', {year:'numeric',month:'long',day:'numeric'})}
      </div>
    `;
  },

  /* ── key factors narrative ── */
  _buildFactorsList(scores, verdict) {
    const s = state;
    const factors = [];
    const diff = scores.p1.total - scores.p2.total;

    // Parenting capacity
    const pdiff = scores.p1.parenting - scores.p2.parenting;
    if (Math.abs(pdiff) >= 0.5) {
      factors.push({ icon: '👨‍👧', text: `Parent ${pdiff > 0 ? 1 : 2} scored notably higher in parenting capacity (bond, education involvement, nurturing, and routine consistency).` });
    }

    // Safety
    const sdiff = scores.p1.safety - scores.p2.safety;
    if (Math.abs(sdiff) >= 0.5) {
      factors.push({ icon: '🛡️', text: `Parent ${sdiff > 0 ? 1 : 2} has a stronger health and safety profile (physical health, mental health, and absence of abuse/criminal history).` });
    }

    // DV flags
    if (s.p1_dv === '2') factors.push({ icon: '⚠️', text: 'Parent 1 has a history of domestic violence incidents — this significantly affects the safety score.' });
    if (s.p2_dv === '2') factors.push({ icon: '⚠️', text: 'Parent 2 has a history of domestic violence incidents — this significantly affects the safety score.' });

    // Substance
    if (s.p1_substance === '1') factors.push({ icon: '⚠️', text: 'Active substance abuse concern for Parent 1 has negatively affected their safety score.' });
    if (s.p2_substance === '1') factors.push({ icon: '⚠️', text: 'Active substance abuse concern for Parent 2 has negatively affected their safety score.' });

    // Child preference
    if (s.child_pref === 'parent1' && ['tween','teen'].includes(s.youngest_age)) {
      factors.push({ icon: '🧒', text: "The child has expressed a preference for Parent 1, which carries meaningful weight given their age." });
    }
    if (s.child_pref === 'parent2' && ['tween','teen'].includes(s.youngest_age)) {
      factors.push({ icon: '🧒', text: "The child has expressed a preference for Parent 2, which carries meaningful weight given their age." });
    }

    // Alienation
    if (s.co_alienation === 'serious_p1') factors.push({ icon: '🚩', text: 'Serious parental alienation attempts by Parent 1 significantly reduce their co-parenting score.' });
    if (s.co_alienation === 'serious_p2') factors.push({ icon: '🚩', text: 'Serious parental alienation attempts by Parent 2 significantly reduce their co-parenting score.' });

    // Co-parenting
    const cdiff = scores.p1.coparenting - scores.p2.coparenting;
    if (Math.abs(cdiff) >= 0.5) {
      factors.push({ icon: '🤝', text: `Parent ${cdiff > 0 ? 1 : 2} demonstrates greater willingness to support the child's relationship with the other parent.` });
    }

    // Distance
    if (s.co_distance === 'very_far') {
      factors.push({ icon: '📍', text: 'The significant geographic distance between households limits the feasibility of true equal time-sharing.' });
    }

    // Financial
    const fdiff = scores.p1.financial - scores.p2.financial;
    if (Math.abs(fdiff) >= 0.7) {
      factors.push({ icon: '💼', text: `Parent ${fdiff > 0 ? 1 : 2} demonstrates greater financial stability and schedule flexibility for caregiving.` });
    }

    // Special needs
    if (s.special_needs === 'significant') {
      factors.push({ icon: '🏥', text: "The child's significant special needs place extra importance on the parent who is more involved in healthcare and has greater schedule flexibility." });
    }

    // Siblings
    if (s.siblings_together === 'no') {
      factors.push({ icon: '👫', text: 'Siblings being separated is a concern — courts strongly prefer keeping siblings together when possible.' });
    }

    // Relocation
    if (s.co_relocation === 'p1') factors.push({ icon: '📦', text: "Parent 1's planned relocation is a significant factor that may affect their ability to maintain school continuity and the other parent's access." });
    if (s.co_relocation === 'p2') factors.push({ icon: '📦', text: "Parent 2's planned relocation is a significant factor that may affect their ability to maintain school continuity and the other parent's access." });

    // CPS
    if (s.risk_cps?.startsWith('unfounded')) {
      factors.push({ icon: 'ℹ️', text: 'An unfounded CPS investigation is noted. While not sustained, it is part of the record courts may review.' });
    }

    // Gatekeeping
    if (s.risk_gatekeeping === 'p1') factors.push({ icon: '🚪', text: 'Parent 1 has engaged in gatekeeping behavior, which courts view negatively as it harms the child\'s relationship with the other parent.' });
    if (s.risk_gatekeeping === 'p2') factors.push({ icon: '🚪', text: 'Parent 2 has engaged in gatekeeping behavior, which courts view negatively as it harms the child\'s relationship with the other parent.' });

    // Close scores = joint
    if (Math.abs(diff) < 0.25) {
      factors.push({ icon: '⚖️', text: 'Both parents scored very similarly overall, indicating both are reasonably capable and supportive co-parents — a hallmark of successful joint custody candidates.' });
    }

    if (!factors.length) {
      factors.push({ icon: 'ℹ️', text: 'Both parents scored comparably across all categories. The recommendation is based on the aggregate weighted score.' });
    }

    return factors;
  },

  restart() {
    // Reset state
    Object.keys(state).forEach(k => delete state[k]);
    // Reset all form inputs
    document.querySelectorAll('input[type="radio"]').forEach(r => r.checked = false);
    document.querySelectorAll('select').forEach(s => s.selectedIndex = 0);
    document.querySelectorAll('textarea').forEach(t => t.value = '');
    document.querySelectorAll('.scale-btn').forEach(b => b.classList.remove('selected'));
    this.goWelcome();
  },
};

/* ─────────────────────────────────────────────
   HELPERS
───────────────────────────────────────────── */
function avg(arr) {
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}
function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }
function fmt(v) { return v.toFixed(1); }
function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
function confColor(pct) {
  if (pct >= 75) return '#16a34a';
  if (pct >= 50) return '#d97706';
  return '#dc2626';
}

/* ─────────────────────────────────────────────
   BOOT
───────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => App.init());
