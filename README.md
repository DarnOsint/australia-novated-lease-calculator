## 💖 Support This Free Tool — Donate to Keep It Running!
This tool is 100% free. If it saved you time or money, please consider a small donation:
- **Bitcoin (BTC):** `bc1pzwa89e05x3ym25729tdduc0t77ktpe2xf24mwlw6ryamx3dz6v9q478eul`
- **Solana (SOL):** `DScse4Skd1JpW3sc7RrdMeJdZVkUpXw6X98B28Uv9Gmp`

Your support keeps this project free for everyone. Thank you! 🙏

---

# Novated Lease Calculator Australia 2025 | Tax Savings vs Buying a Car

A free, accurate, and fully client-side novated lease calculator for Australian employees. Compare your true after-tax cost of a novated lease versus buying a car outright — including FBT, GST savings, salary sacrifice tax benefits, and the 2022 EV FBT exemption.

Or simply visit: https://DarnOsint.github.io/australia-novated-lease-calculator

---

## Features

- **2025-26 Marginal Tax Rates** — Accurate income tax + 2% Medicare levy across all brackets
- **FBT Statutory Method** — Car cost × 20% × days/365, correct FBT year (1 April – 31 March)
- **EV FBT Exemption** — Zero and low-emission vehicles under the LCT threshold ($89,332 for 2024-25) are fully FBT exempt from 1 July 2022; PHEV exempt only until 1 April 2025
- **Employee Contribution (Post-Tax)** — Dollar-for-dollar FBT liability reduction modelled correctly
- **GST Recovery** — 1/11th of vehicle cost recovered through employer for GST-registered entities
- **Pre-tax vs Post-tax Split** — See exactly how your contributions are structured
- **Full Running Costs** — Fuel, registration, insurance, tyres, and servicing included
- **5-Year Total Comparison** — Novated lease vs outright purchase over the full term
- **Net Annual Benefit** — Single-number summary of your yearly tax advantage
- **Dark Theme, Mobile-First UI** — Works on any device, no install required
- **100% Client-Side** — No data leaves your browser; no server, no tracking

---

## Install & Run Locally

```bash
git clone https://github.com/DarnOsint/australia-novated-lease-calculator.git
cd australia-novated-lease-calculator
open index.html
```

No build step, no dependencies, no npm. Just open `index.html` in any modern browser.

---

## How the Calculations Work

### FBT (Fringe Benefits Tax)
- **Rate:** 47% (income tax rate + Medicare levy gross-up)
- **Gross-up rate:** 2.0802 (Type 1 — GST-creditable) / 1.8868 (Type 2)
- **Taxable value (Statutory Method):** `Car Cost × 20% × (Days Held / 365)`
- **Employee contributions (post-tax)** reduce taxable value dollar-for-dollar
- **EV Exemption:** Eligible EVs and PHEVs (until 1 April 2025) are fully exempt

### Tax Savings via Salary Sacrifice
- Pre-tax lease payments reduce your taxable income
- Tax saved = pre-tax contribution × (marginal rate + 2% Medicare levy)
- Running costs packaged pre-tax also generate tax savings

### GST Saving
- Employer claims input tax credits on the vehicle purchase
- Employee recovers 1/11 of vehicle cost (GST component)

### Marginal Tax Rates 2025-26
| Taxable Income | Rate | + Medicare Levy |
|---|---|---|
| $0 – $18,200 | 0% | 0% |
| $18,201 – $45,000 | 19% | 21% |
| $45,001 – $135,000 | 32.5% | 34.5% |
| $135,001 – $190,000 | 37% | 39% |
| $190,001+ | 45% | 47% |

---

## Disclaimer

This calculator is for illustrative and educational purposes only. Results are estimates based on publicly available ATO rules and 2025-26 tax rates. Individual circumstances vary. Always consult a qualified tax adviser or novated lease provider before making financial decisions.

---

## License

MIT License — see [LICENSE](LICENSE)

Copyright (c) 2025 DarnOsint
