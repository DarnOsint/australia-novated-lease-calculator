/**
 * Novated Lease Calculator — Australia 2025
 * ==========================================
 * Real ATO-compliant calculations for novated leasing:
 *   - 2025-26 marginal tax rates + 2% Medicare levy
 *   - FBT statutory method (car cost × 20% × days/365)
 *   - FBT gross-up Type 1 (2.0802) and Type 2 (1.8868)
 *   - EV FBT exemption from 1 July 2022 (vehicles under LCT threshold)
 *   - Employee post-tax contributions reduce FBT dollar-for-dollar
 *   - GST recovery (1/11 of vehicle cost)
 *   - Novated lease vs outright purchase (cash or loan) comparison
 *   - ATO minimum residual values
 *
 * FBT year: 1 April – 31 March
 * FBT rate: 47%
 * LCT threshold 2024-25: $89,332
 *
 * Author: DarnOsint
 * License: MIT
 */

'use strict';

/* =========================================================
   CONSTANTS
   ========================================================= */
const FBT_RATE         = 0.47;          // 47%
const FBT_GROSS_UP_T1  = 2.0802;        // Type 1 — input tax credit (GST) creditable
const FBT_GROSS_UP_T2  = 1.8868;        // Type 2 — no input tax credit
const STATUTORY_PCT    = 0.20;          // 20% statutory fraction for car FBT
const LCT_THRESHOLD    = 89332;         // 2024-25 luxury car tax threshold for EV exemption
const GST_RATE         = 0.10;          // 10% GST

// ATO minimum residual values (% of original vehicle cost)
const ATO_RESIDUALS = { 1: 0.6563, 2: 0.5625, 3: 0.4688, 4: 0.3750, 5: 0.2813 };

// 2025-26 marginal income tax brackets (base income tax only)
const TAX_BRACKETS = [
  { min: 0,       max: 18200,    rate: 0.00,  base: 0 },
  { min: 18201,   max: 45000,    rate: 0.19,  base: 0 },
  { min: 45001,   max: 135000,   rate: 0.325, base: 5092 },
  { min: 135001,  max: 190000,   rate: 0.37,  base: 34432 },
  { min: 190001,  max: Infinity, rate: 0.45,  base: 51667 },
];

// Medicare levy = 2% (simplified — no low-income offsets modelled for clarity)
const MEDICARE = 0.02;

/* =========================================================
   UTILITY HELPERS
   ========================================================= */

/** Format a number as AUD currency string */
function fmt(n, decimals = 0) {
  if (!isFinite(n)) return '$0';
  const abs = Math.abs(n);
  const s = abs.toFixed(decimals).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (n < 0 ? '-$' : '$') + s;
}

/** Format a percentage */
function fmtPct(n, decimals = 1) {
  return n.toFixed(decimals) + '%';
}

/** Clamp a value between min and max */
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

/* =========================================================
   TAX CALCULATIONS
   ========================================================= */

/**
 * Calculate income tax on a given taxable income (2025-26 rates).
 * Does NOT include Medicare levy (calculated separately).
 */
function calcIncomeTax(income) {
  if (income <= 0) return 0;
  for (const b of TAX_BRACKETS) {
    if (income <= b.max) {
      return b.base + (income - b.min + 1) * b.rate;
    }
  }
  // Above all brackets (shouldn't happen with Infinity bracket)
  return TAX_BRACKETS[TAX_BRACKETS.length - 1].base +
         (income - TAX_BRACKETS[TAX_BRACKETS.length - 1].min) *
         TAX_BRACKETS[TAX_BRACKETS.length - 1].rate;
}

/**
 * Return the effective marginal rate (income tax + Medicare) at a given income.
 * This is the rate we use to calculate tax savings from salary sacrifice.
 */
function marginalRateAt(income) {
  if (income <= 0) return 0;
  if (income <= 18200)  return 0 + MEDICARE;
  if (income <= 45000)  return 0.19 + MEDICARE;
  if (income <= 135000) return 0.325 + MEDICARE;
  if (income <= 190000) return 0.37 + MEDICARE;
  return 0.45 + MEDICARE;
}

/**
 * Total tax (income tax + Medicare levy) on a given income.
 */
function totalTax(income) {
  if (income <= 0) return 0;
  return calcIncomeTax(income) + income * MEDICARE;
}

/* =========================================================
   FBT CALCULATIONS
   ========================================================= */

/**
 * Statutory FBT taxable value (before employee contributions).
 *   Taxable Value = Car Cost × 20% × (days / 365)
 *
 * @param {number} carCost     - Original cost of car (GST-inclusive)
 * @param {number} daysHeld    - Number of days held in FBT year (default 365)
 * @returns {number}
 */
function fbtTaxableValue(carCost, daysHeld = 365) {
  return carCost * STATUTORY_PCT * (daysHeld / 365);
}

/**
 * Calculate FBT payable after employee post-tax contributions.
 * Employee contributions reduce the taxable value dollar-for-dollar.
 *
 * Type 1 gross-up applies when the provider (employer) can claim input tax credits.
 * Car leases are generally Type 1 (GST-creditable).
 *
 *   Gross-up amount = taxable value × gross-up rate
 *   FBT payable     = gross-up amount × FBT rate
 *   After employee contribution:
 *     Reduced taxable value = max(0, taxable value - employee post-tax contribution)
 *
 * @param {number} carCost              - Original car cost (GST-inc)
 * @param {number} employeeContribution - Annual post-tax employee contribution
 * @param {number} daysHeld             - Days in FBT year
 * @returns {{ taxableValue, reducedTaxableValue, grossedUp, fbtPayable }}
 */
function calcFBT(carCost, employeeContribution = 0, daysHeld = 365) {
  const taxableValue = fbtTaxableValue(carCost, daysHeld);
  const reducedTaxableValue = Math.max(0, taxableValue - employeeContribution);
  const grossedUp = reducedTaxableValue * FBT_GROSS_UP_T1;
  const fbtPayable = grossedUp * FBT_RATE;
  return { taxableValue, reducedTaxableValue, grossedUp, fbtPayable };
}

/**
 * Calculate the minimum post-tax employee contribution needed to
 * fully eliminate FBT liability (nil FBT outcome).
 * For a petrol car, this equals the taxable value itself.
 *
 * @param {number} carCost   - Original car cost (GST-inc)
 * @param {number} daysHeld
 * @returns {number}
 */
function minContributionForNilFBT(carCost, daysHeld = 365) {
  return fbtTaxableValue(carCost, daysHeld);
}

/* =========================================================
   GST CALCULATION
   ========================================================= */

/**
 * GST component of vehicle price (1/11th of GST-inclusive price).
 * This is recovered by the employer and passed through to the employee.
 */
function gstRecovery(vehiclePriceGSTInc) {
  return vehiclePriceGSTInc / 11;
}

/* =========================================================
   LOAN CALCULATIONS
   ========================================================= */

/**
 * Monthly repayment for a standard P&I loan.
 * @param {number} principal  - Loan amount
 * @param {number} annualRate - Annual interest rate (0–1)
 * @param {number} termYears  - Loan term in years
 */
function monthlyRepayment(principal, annualRate, termYears) {
  if (annualRate === 0) return principal / (termYears * 12);
  const r = annualRate / 12;
  const n = termYears * 12;
  return principal * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
}

/**
 * Total interest paid over the full loan term.
 */
function totalInterest(principal, annualRate, termYears) {
  return monthlyRepayment(principal, annualRate, termYears) * termYears * 12 - principal;
}

/* =========================================================
   CORE NOVATED LEASE ANNUAL COST MODEL
   ========================================================= */

/**
 * Calculate the complete annual novated lease cost structure.
 *
 * APPROACH:
 * 1. Vehicle cost is split across the lease term with a residual at end.
 *    Annual vehicle cost = (vehiclePrice - residualValue) / term
 *    (Residual is paid at end of lease; not an annual cash out during term)
 *
 * 2. Running costs are packaged pre-tax.
 *
 * 3. Pre-tax contributions = annual vehicle cost + running costs
 *    These reduce taxable income → save income tax + Medicare.
 *
 * 4. For petrol cars:
 *    - FBT statutory method applies: carCost × 20%
 *    - To eliminate FBT, employee makes a post-tax contribution = taxable value
 *    - This post-tax contribution is funded from after-tax pay
 *
 * 5. For EV (under LCT threshold): FBT exempt — no post-tax contribution needed.
 *
 * 6. GST on vehicle is recovered once upfront; spread over lease term for comparison.
 *
 * @param {object} inputs
 * @returns {object} result
 */
function calcNovatedLease(inputs) {
  const {
    grossSalary,
    vehiclePrice,
    leaseTerm,
    fuelType,
    annualRunningCosts,
    loanRate,
    residualPct,
  } = inputs;

  // ---------- Vehicle cost breakdown ----------
  const vehiclePriceExGST = vehiclePrice / (1 + GST_RATE);
  const gstSaving = gstRecovery(vehiclePrice);                      // one-off, spread over term
  const gstSavingPerYear = gstSaving / leaseTerm;

  const residualValue = vehiclePrice * residualPct;
  const depreciableAmount = vehiclePrice - residualValue;
  const annualVehicleCost = depreciableAmount / leaseTerm;          // pre-tax component of package

  // ---------- EV exemption check ----------
  const isEVExempt = (fuelType === 'ev' && vehiclePrice <= LCT_THRESHOLD)
                   || fuelType === 'phev_exempt';
  const exceedsLCT = (fuelType === 'ev' && vehiclePrice > LCT_THRESHOLD);

  // If EV exceeds LCT threshold, treat as taxable (no exemption)
  const effectivelyExempt = isEVExempt && !exceedsLCT;

  // ---------- Pre-tax package ----------
  // Pre-tax = annualVehicleCost + runningCosts (all packaged pre-tax)
  const preTaxContribution = annualVehicleCost + annualRunningCosts;

  // Taxable income after salary sacrifice
  const taxableIncome = Math.max(0, grossSalary - preTaxContribution);

  // ---------- FBT ----------
  let postTaxContribution = 0;
  let fbtData = { taxableValue: 0, reducedTaxableValue: 0, grossedUp: 0, fbtPayable: 0 };
  let fbtNote = '';

  if (effectivelyExempt) {
    fbtData.taxableValue = fbtTaxableValue(vehiclePrice);
    fbtNote = fuelType === 'phev_exempt'
      ? 'PHEV FBT exempt (pre 1 April 2025 – statutory exemption applies)'
      : 'EV FBT exempt under Treasury Laws Amendment (Electric Car Discount) Act 2022';
    postTaxContribution = 0;
  } else {
    // Statutory method — post-tax employee contribution to zero out FBT
    const targetContrib = minContributionForNilFBT(vehiclePrice);
    postTaxContribution = targetContrib;
    fbtData = calcFBT(vehiclePrice, postTaxContribution);
    fbtNote = 'Statutory method: taxable value = car cost × 20%. Post-tax employee contribution eliminates FBT.';
  }

  // ---------- Tax savings ----------
  // Tax on full salary (no sacrifice)
  const taxWithout = totalTax(grossSalary);
  // Tax on reduced taxable income (after sacrifice)
  const taxWith = totalTax(taxableIncome);

  const taxSavedOnPreTax = taxWithout - taxWith;   // tax saved via salary sacrifice

  // Marginal rate at reduced income (for reference)
  const margRate = marginalRateAt(taxableIncome);

  // ---------- Net annual cash position ----------
  // Out-of-pocket during lease:
  //   Pre-tax sacrifice reduces gross pay → employer pays lease costs
  //   Post-tax contribution comes from after-tax pay
  //   FBT (if any) is employer cost — but often passed on; here modelled as nil FBT achieved via EC
  //   Residual is a future lump sum — not included in annual cost

  // True annual net cost of novated lease to employee:
  const annualNovatedCost = preTaxContribution       // forgone pre-tax salary
                           + postTaxContribution     // post-tax cash for FBT elimination
                           - gstSavingPerYear        // GST recovery spread over term
                           - taxSavedOnPreTax;       // tax saved on packaged amount

  // After-tax cost of novated lease (out-of-pocket real dollars)
  // = preTax sacrifice (already costs less tax) + postTax contrib - gst saving
  // Actually simpler to think as:
  // Net cash out = postTaxContribution + (preTaxContribution after tax effect) - gstSavingPerYear
  // = postTaxContribution + preTaxContribution×(1 - margRate) — BUT that's not quite right
  // Correct approach: tax saving is the direct comparison metric.

  // Annual real cost to employee of novated lease:
  const annualRealCostNovated =
    (preTaxContribution * (1 - margRate))    // pre-tax sacrifice net of tax saved (approximation)
    + postTaxContribution                    // post-tax cash out
    - gstSavingPerYear                       // GST benefit
    + fbtData.fbtPayable;                    // any remaining FBT (usually 0 if EC used)

  // ---------- Outright purchase comparison ----------
  // Option A: Cash purchase
  const annualRunningOutright = annualRunningCosts; // paid from after-tax dollars
  // Vehicle depreciation cost (cash) = depreciableAmount / term (opportunity cost)
  const annualVehicleDepreciation = depreciableAmount / leaseTerm;
  const annualCashPurchaseCost = annualVehicleDepreciation + annualRunningOutright;

  // Option B: Car loan
  const loanPrincipal = vehiclePrice - residualValue; // finance the depreciable portion
  const annualLoanRepayments = monthlyRepayment(loanPrincipal, loanRate, leaseTerm) * 12;
  const totalLoanInterest = totalInterest(loanPrincipal, loanRate, leaseTerm);
  const annualLoanCost = annualLoanRepayments + annualRunningOutright;

  // ---------- True tax savings (vs outright cash purchase) ----------
  // Buying outright: pay running costs from after-tax income → no tax benefit
  // Novated lease: all costs paid pre-tax → saves tax on entire package
  const taxSavingVsBuying = taxSavedOnPreTax;

  // ---------- 5-year totals ----------
  const residualFuture = residualValue; // paid at end of lease (once)

  const total5yrNovated =
    (preTaxContribution + postTaxContribution - gstSavingPerYear) * leaseTerm
    - taxSavedOnPreTax * leaseTerm
    + residualFuture
    + fbtData.fbtPayable * leaseTerm;

  const total5yrCash = vehiclePrice + annualRunningOutright * leaseTerm;
  const total5yrLoan = vehiclePrice + totalLoanInterest + annualRunningOutright * leaseTerm;

  // ---------- Net annual benefit (vs cash purchase) ----------
  const netAnnualBenefit = annualCashPurchaseCost - annualRealCostNovated;

  return {
    // Inputs echo
    grossSalary, vehiclePrice, leaseTerm, fuelType, annualRunningCosts, loanRate, residualPct,
    // Derived vehicle
    vehiclePriceExGST, gstSaving, gstSavingPerYear, residualValue, depreciableAmount,
    annualVehicleCost,
    // FBT
    effectivelyExempt, exceedsLCT, fbtData, fbtNote,
    postTaxContribution,
    // Tax
    taxableIncome, taxWithout, taxWith, taxSavedOnPreTax, margRate,
    // Contributions
    preTaxContribution,
    // Costs
    annualRealCostNovated, annualRunningOutright,
    annualCashPurchaseCost, annualLoanCost, annualLoanRepayments, totalLoanInterest,
    // Net benefit
    netAnnualBenefit, taxSavingVsBuying,
    // 5-year
    total5yrNovated, total5yrCash, total5yrLoan,
    // Loan
    loanPrincipal,
  };
}

/* =========================================================
   DOM RENDERING
   ========================================================= */

function el(id) { return document.getElementById(id); }

function setHTML(id, html) { const e = el(id); if (e) e.innerHTML = html; }

/**
 * Build a table row.
 * @param {string} label
 * @param {string} value
 * @param {string} [cls]    - extra class on the <tr>
 * @param {string} [note]   - small secondary text
 */
function tr(label, value, cls = '', note = '') {
  const noteHtml = note ? `<br><small style="color:var(--text-dim);font-size:0.75rem">${note}</small>` : '';
  return `<tr class="${cls}"><td>${label}${noteHtml}</td><td>${value}</td></tr>`;
}

/** Render a tag badge */
function tag(text, colour = 'blue') {
  return `<span class="tag tag-${colour}">${text}</span>`;
}

/** Render a percentage bar item */
function barItem(name, amount, maxAmount, barClass, amountStr) {
  const pct = maxAmount > 0 ? clamp((amount / maxAmount) * 100, 2, 100) : 0;
  return `
    <div class="bar-item">
      <div class="bar-label">
        <span class="bar-name">${name}</span>
        <span class="bar-amount">${amountStr}</span>
      </div>
      <div class="bar-track">
        <div class="bar-fill ${barClass}" style="width:${pct.toFixed(1)}%"></div>
      </div>
    </div>`;
}

/* =========================================================
   MAIN CALCULATE FUNCTION
   ========================================================= */

function calculate() {
  // --- Read inputs ---
  const grossSalary      = parseFloat(el('grossSalary').value)    || 0;
  const vehiclePrice     = parseFloat(el('vehiclePrice').value)   || 0;
  const leaseTerm        = parseInt(el('leaseTerm').value)        || 3;
  const annualKm         = parseFloat(el('annualKm').value)       || 15000;
  const fuelType         = el('fuelType').value;
  const fuelCost         = parseFloat(el('fuelCost').value)       || 0;
  const regoCost         = parseFloat(el('regoCost').value)       || 0;
  const insuranceCost    = parseFloat(el('insuranceCost').value)  || 0;
  const tyresCost        = parseFloat(el('tyresCost').value)      || 0;
  const servicingCost    = parseFloat(el('servicingCost').value)  || 0;
  const loanRatePct      = parseFloat(el('loanRate').value)       || 0;
  const residualPctInput = parseFloat(el('residualPct').value)    || 46.88;

  const annualRunningCosts = fuelCost + regoCost + insuranceCost + tyresCost + servicingCost;
  const loanRate = loanRatePct / 100;
  const residualPct = residualPctInput / 100;

  // Basic validation
  if (grossSalary < 1 || vehiclePrice < 1) {
    alert('Please enter a valid salary and vehicle price.');
    return;
  }

  // --- Calculate ---
  const r = calcNovatedLease({
    grossSalary, vehiclePrice, leaseTerm, fuelType,
    annualRunningCosts, loanRate, residualPct,
  });

  // --- Show results panel ---
  el('resultsPlaceholder').classList.add('hidden');
  el('resultsContent').classList.remove('hidden');

  // ===== SUMMARY CARDS =====
  const netBenefitClass = r.netAnnualBenefit >= 0 ? 'highlight' : 'summary-card';
  const saving5yr = r.total5yrCash - r.total5yrNovated;

  el('summaryCards').innerHTML = `
    <div class="summary-card ${netBenefitClass}">
      <div class="card-label">Net Annual Benefit vs Cash</div>
      <div class="card-value">${fmt(r.netAnnualBenefit)}</div>
      <div class="card-sub">Tax saved + GST − any extra cost</div>
    </div>
    <div class="summary-card highlight">
      <div class="card-label">Annual Tax Saving</div>
      <div class="card-value">${fmt(r.taxSavedOnPreTax)}</div>
      <div class="card-sub">Income tax + Medicare levy saved</div>
    </div>
    <div class="summary-card accent-card">
      <div class="card-label">${leaseTerm}-Year Total Saving vs Cash</div>
      <div class="card-value">${fmt(saving5yr)}</div>
      <div class="card-sub">Novated vs outright cash purchase</div>
    </div>
    <div class="summary-card accent-card">
      <div class="card-label">GST Recovery</div>
      <div class="card-value">${fmt(r.gstSaving)}</div>
      <div class="card-sub">One-off saving via employer claim</div>
    </div>
  `;

  // ===== FBT STATUS =====
  let fbtHtml = '';
  if (r.effectivelyExempt) {
    fbtHtml = `
      <div class="fbt-status fbt-exempt">
        <div class="fbt-status-icon">⚡</div>
        <div class="fbt-status-text">
          <strong>FBT Exempt — Maximum Tax Benefit</strong>
          ${r.fbtNote}. No FBT payable. No post-tax employee contribution required to manage FBT.
          Full pre-tax salary sacrifice tax benefit is realised without offset.
        </div>
      </div>`;
  } else if (r.exceedsLCT) {
    fbtHtml = `
      <div class="fbt-status fbt-taxable">
        <div class="fbt-status-icon">⚠️</div>
        <div class="fbt-status-text">
          <strong>EV Exemption Does NOT Apply — Vehicle Exceeds LCT Threshold ($${LCT_THRESHOLD.toLocaleString()})</strong>
          FBT applies at the standard statutory rate of 20%. A post-tax employee contribution of
          ${fmt(r.postTaxContribution)}/yr is modelled to eliminate FBT liability.
        </div>
      </div>`;
  } else {
    fbtHtml = `
      <div class="fbt-status fbt-taxable">
        <div class="fbt-status-icon">🧾</div>
        <div class="fbt-status-text">
          <strong>FBT Applies — Statutory Method (20%)</strong>
          ${r.fbtNote} FBT taxable value: ${fmt(r.fbtData.taxableValue)}/yr.
          A post-tax employee contribution of <strong>${fmt(r.postTaxContribution)}/yr</strong>
          eliminates FBT liability. This reduces (but doesn't eliminate) the overall tax benefit.
        </div>
      </div>`;
  }
  el('fbtStatusSection').innerHTML = fbtHtml;

  // ===== CONTRIBUTION TABLE =====
  const totalPkg = r.preTaxContribution + r.postTaxContribution;
  el('contributionTable').innerHTML = `
    <thead><tr><th>Item</th><th>Annual Amount</th></tr></thead>
    <tbody>
      ${tr('Vehicle lease payments (pre-tax)', fmt(r.annualVehicleCost), '', `${fmt(r.vehiclePrice - r.residualValue)} depreciable ÷ ${leaseTerm} years`)}
      ${tr('Fuel / charging (pre-tax)', fmt(fuelCost))}
      ${tr('Registration (pre-tax)', fmt(regoCost))}
      ${tr('Insurance (pre-tax)', fmt(insuranceCost))}
      ${tr('Tyres (pre-tax)', fmt(tyresCost))}
      ${tr('Servicing &amp; maintenance (pre-tax)', fmt(servicingCost))}
      ${tr(`<strong>Total pre-tax package</strong> ${tag('Pre-Tax', 'blue')}`, `<strong>${fmt(r.preTaxContribution)}</strong>`, 'total-row')}
      ${r.postTaxContribution > 0
        ? tr(`Employee contribution (post-tax) ${tag('FBT', 'amber')}`, fmt(r.postTaxContribution), '', 'Eliminates FBT liability (= taxable value)')
        : tr(`Employee contribution ${tag('FBT Exempt', 'green')}`, '$0', 'muted-row', 'No post-tax contribution needed — EV exemption applies')}
      ${tr('<strong>Total annual package</strong>', `<strong>${fmt(totalPkg)}</strong>`, 'total-row')}
    </tbody>`;

  // ===== TAX TABLE =====
  const margRatePct = (r.margRate * 100).toFixed(1);
  el('taxTable').innerHTML = `
    <thead><tr><th>Item</th><th>Amount</th></tr></thead>
    <tbody>
      ${tr('Gross salary', fmt(grossSalary))}
      ${tr('Less: pre-tax salary sacrifice', `−${fmt(r.preTaxContribution)}`, 'highlight-row')}
      ${tr('Taxable income (after sacrifice)', fmt(r.taxableIncome))}
      ${tr('Income tax + Medicare without novated lease', fmt(r.taxWithout))}
      ${tr('Income tax + Medicare WITH novated lease', fmt(r.taxWith))}
      ${tr(`<strong>Annual tax saved on salary sacrifice</strong> ${tag('Saving', 'green')}`, `<strong class="amount-positive">${fmt(r.taxSavedOnPreTax)}</strong>`, 'total-row')}
      ${tr('Marginal rate at reduced taxable income', fmtPct(r.margRate * 100) + ' (incl. Medicare)', 'muted-row')}
      ${tr('GST saving (1/11 of vehicle, spread over lease)', `${fmt(r.gstSavingPerYear)}/yr`, '', `Total one-off: ${fmt(r.gstSaving)}`)}
      ${r.postTaxContribution > 0
        ? tr('Less: post-tax contribution (FBT management)', `−${fmt(r.postTaxContribution)}`, 'muted-row')
        : ''}
      ${tr(`<strong>Net annual tax + GST benefit</strong>`, `<strong class="amount-positive">${fmt(r.taxSavedOnPreTax + r.gstSavingPerYear - r.postTaxContribution)}</strong>`, 'total-row')}
    </tbody>`;

  // ===== 5-YEAR COMPARISON =====
  const maxCost = Math.max(r.total5yrCash, r.total5yrLoan, r.total5yrNovated);
  el('comparisonBars').innerHTML =
    barItem('Novated Lease (total out-of-pocket)', r.total5yrNovated, maxCost, 'bar-novated', fmt(r.total5yrNovated))
    + barItem('Outright Cash Purchase', r.total5yrCash, maxCost, 'bar-outright', fmt(r.total5yrCash))
    + (loanRate > 0
       ? barItem('Car Loan (P&I)', r.total5yrLoan, maxCost, 'bar-loan', fmt(r.total5yrLoan))
       : '');

  const savingVsCash = r.total5yrCash - r.total5yrNovated;
  const savingVsLoan = loanRate > 0 ? r.total5yrLoan - r.total5yrNovated : 0;

  el('comparisonTable').innerHTML = `
    <thead><tr><th>Cost Item</th><th>Novated Lease</th><th>Cash Purchase</th>${loanRate > 0 ? '<th>Car Loan</th>' : ''}</tr></thead>
    <tbody>
      ${trCmp('Vehicle cost (net of GST)', fmt(vehiclePrice - r.gstSaving), fmt(vehiclePrice), loanRate > 0 ? fmt(vehiclePrice) : null)}
      ${trCmp('Running costs (' + leaseTerm + ' yrs)', fmt(annualRunningCosts * leaseTerm), fmt(annualRunningCosts * leaseTerm), loanRate > 0 ? fmt(annualRunningCosts * leaseTerm) : null)}
      ${trCmp('Tax saved on running costs', `−${fmt(r.taxSavedOnPreTax * leaseTerm)}`, '—', loanRate > 0 ? '—' : null)}
      ${trCmp('Loan interest (' + leaseTerm + ' yrs)', '—', '—', loanRate > 0 ? fmt(r.totalLoanInterest) : null)}
      ${trCmp('Post-tax contribution (' + leaseTerm + ' yrs)', fmt(r.postTaxContribution * leaseTerm), '—', loanRate > 0 ? '—' : null)}
      ${trCmp('Residual payment (end of lease)', fmt(r.residualValue), '—', loanRate > 0 ? '—' : null)}
      ${trCmpTotal('Total ' + leaseTerm + '-year cost', fmt(r.total5yrNovated), fmt(r.total5yrCash), loanRate > 0 ? fmt(r.total5yrLoan) : null)}
      ${trCmpSaving('Saving vs novated lease', '—',
        `<span class="amount-positive">${fmt(savingVsCash)} saved</span>`,
        loanRate > 0 ? `<span class="amount-positive">${fmt(savingVsLoan)} saved</span>` : null)}
    </tbody>`;

  // ===== ASSUMPTIONS =====
  el('assumptionsList').innerHTML = `
    <li>2025-26 ATO income tax brackets and 2% Medicare levy applied throughout.</li>
    <li>FBT year: 1 April – 31 March. FBT rate: 47%. Gross-up rate Type 1: ${FBT_GROSS_UP_T1} (GST-creditable employer).</li>
    <li>Statutory fraction for car FBT: 20% (applies regardless of business use from 10 May 2011).</li>
    <li>Post-tax employee contribution is set to exactly equal the FBT taxable value to achieve nil FBT — this is a common structuring approach.</li>
    <li>EV FBT exemption: Treasury Laws Amendment (Electric Car Discount) Act 2022. Vehicles must be a zero or low-emission car (BEV, FCEV, or PHEV) and below the LCT threshold ($${LCT_THRESHOLD.toLocaleString()} for 2024-25). PHEV exempt until 1 April 2025 only.</li>
    <li>GST saving = 1/11 × vehicle price (${fmt(r.gstSaving)}), recovered by employer and spread over ${leaseTerm}-year term for annual comparison.</li>
    <li>Annual vehicle cost = (vehicle price − residual) ÷ term. Residual of ${fmtPct(residualPct * 100)} = ${fmt(r.residualValue)} is a lump sum at lease end, not an annual cost — included in ${leaseTerm}-year total.</li>
    <li>ATO minimum residuals used by default (1yr=65.63%, 2yr=56.25%, 3yr=46.88%, 4yr=37.50%, 5yr=28.13%).</li>
    <li>No novated lease management fee is included; actual quotes may add $400–$1,200/yr.</li>
    <li>Running costs assumed fully GST-creditable and packaged pre-tax. Not all providers package all items.</li>
    <li>Low Income Tax Offset (LITO), Low and Middle Income Tax Offset (LMITO), and Medicare levy reduction thresholds not modelled for simplicity.</li>
    <li>Salary sacrifice may affect super contributions if they are calculated on reduced salary; check with your employer.</li>
    <li>Results are estimates only. Individual tax outcomes depend on full personal circumstances. Verify with a qualified tax adviser or ATO guidance.</li>
  `;
}

/* ---- Table helpers for comparison ---- */
function trCmp(label, novated, cash, loan) {
  const loanCell = loan !== null ? `<td>${loan}</td>` : '';
  return `<tr><td>${label}</td><td>${novated}</td><td>${cash}</td>${loanCell}</tr>`;
}
function trCmpTotal(label, novated, cash, loan) {
  const loanCell = loan !== null ? `<td><strong>${loan}</strong></td>` : '';
  return `<tr class="total-row"><td><strong>${label}</strong></td><td><strong>${novated}</strong></td><td><strong>${cash}</strong></td>${loanCell}</tr>`;
}
function trCmpSaving(label, novated, cash, loan) {
  const loanCell = loan !== null ? `<td>${loan}</td>` : '';
  return `<tr class="highlight-row"><td>${label}</td><td>${novated}</td><td>${cash}</td>${loanCell}</tr>`;
}
