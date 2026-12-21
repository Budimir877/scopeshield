/* ScopeShield — Calculation Engine, Proposal Studio, Chart.js & jsPDF Generator */
(function () {
  'use strict';

  const STORAGE_KEY = 'scopeshield_workspace_v1';
  const SNAPSHOTS_KEY = 'scopeshield_snapshots_v1';

  const CURRENCIES = {
    USD: { symbol: '$', pdfSymbol: '$', code: 'USD' },
    GBP: { symbol: '£', pdfSymbol: '£', code: 'GBP' },
    EUR: { symbol: '€', pdfSymbol: 'EUR ', code: 'EUR' },
    CAD: { symbol: 'C$', pdfSymbol: 'C$', code: 'CAD' },
    AUD: { symbol: 'A$', pdfSymbol: 'A$', code: 'AUD' }
  };

  const ROLE_PRESETS = {
    designer: {
      label: 'Web Designer',
      targetNet: 95000,
      currentRate: 55,
      taxRate: 28,
      monthlyOverhead: 650,
      weeksOff: 6,
      hoursPerWeek: 40,
      utilization: 60,
      buffer: 15
    },
    developer: {
      label: 'Software Developer',
      targetNet: 135000,
      currentRate: 75,
      taxRate: 30,
      monthlyOverhead: 750,
      weeksOff: 5,
      hoursPerWeek: 40,
      utilization: 65,
      buffer: 12
    },
    copywriter: {
      label: 'Copywriter / Marketer',
      targetNet: 85000,
      currentRate: 50,
      taxRate: 26,
      monthlyOverhead: 450,
      weeksOff: 6,
      hoursPerWeek: 35,
      utilization: 55,
      buffer: 15
    },
    video: {
      label: 'Video Editor',
      targetNet: 80000,
      currentRate: 45,
      taxRate: 26,
      monthlyOverhead: 900,
      weeksOff: 5,
      hoursPerWeek: 40,
      utilization: 60,
      buffer: 15
    },
    consultant: {
      label: 'Strategy Consultant',
      targetNet: 160000,
      currentRate: 110,
      taxRate: 32,
      monthlyOverhead: 950,
      weeksOff: 6,
      hoursPerWeek: 38,
      utilization: 50,
      buffer: 15
    }
  };

  function getDefaultValidDate() {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().split('T')[0];
  }

  function getDefaultState() {
    return {
      activeTab: 'rate',
      currency: 'USD',
      rate: {
        targetNet: 95000,
        currentRate: 55,
        taxRate: 28,
        monthlyOverhead: 650,
        weeksOff: 6,
        hoursPerWeek: 40,
        utilization: 60,
        buffer: 15
      },
      proposal: {
        studioName: 'Northstar Digital Studio',
        studioContact: 'alex@northstardigital.co',
        clientName: 'Meridian Commerce Co.',
        projectTitle: 'Conversion-Focused Website Redesign',
        quoteRef: 'SS-2026-014',
        validUntil: getDefaultValidDate(),
        projectSummary:
          "Redesign and rebuild Meridian Commerce's primary marketing and product pages to lift demo-booking conversions, tighten mobile performance, and give your internal team a clean modular design system.",
        baseRate: 140,
        urgencyMultiplier: 1,
        timelineWeeks: 4,
        includeDiscovery: true,
        discoveryFee: 1250,
        discoveryCredit: 'credit100',
        paymentTerms: '50% deposit to reserve start date, 50% prior to final handoff/launch.',
        revisionRounds: 2,
        clauseRevisions: true,
        clauseChangeOrder: true,
        clausePause: true,
        clauseIpTransfer: true,
        deliverables: [
          { id: 'd1', name: 'Conversion Audit & Information Architecture', hours: 8, ess: true, rec: true, pro: true },
          { id: 'd2', name: 'Responsive UI Design (Homepage + 4 Core Pages)', hours: 16, ess: true, rec: true, pro: true },
          { id: 'd3', name: 'Clean Front-End Build + Mobile QA', hours: 14, ess: true, rec: true, pro: true },
          { id: 'd4', name: 'CRO Copy Polish, Analytics & Event Tracking', hours: 10, ess: false, rec: true, pro: true },
          { id: 'd5', name: 'Component Library + 30-Day Priority Support', hours: 14, ess: false, rec: false, pro: true }
        ]
      }
    };
  }

  let state = loadState();
  let breakdownChart = null;
  let comparisonChart = null;
  let toastTimer = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return getDefaultState();
      const parsed = JSON.parse(raw);
      const def = getDefaultState();
      return {
        ...def,
        ...parsed,
        rate: { ...def.rate, ...(parsed.rate || {}) },
        proposal: {
          ...def.proposal,
          ...(parsed.proposal || {}),
          deliverables:
            Array.isArray(parsed.proposal && parsed.proposal.deliverables) && parsed.proposal.deliverables.length
              ? parsed.proposal.deliverables
              : def.proposal.deliverables
        }
      };
    } catch (e) {
      return getDefaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // Ignore storage quota / private mode errors
    }
  }

  function loadSnapshots() {
    try {
      const raw = localStorage.getItem(SNAPSHOTS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveSnapshots(list) {
    try {
      localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(list));
    } catch (e) {
      // Ignore
    }
  }

  function cur() {
    return CURRENCIES[state.currency] || CURRENCIES.USD;
  }

  function fmtMoney(val, decimals = 0, forPdf = false) {
    const num = Number.isFinite(val) ? val : 0;
    const sym = forPdf ? cur().pdfSymbol : cur().symbol;
    const sign = num < 0 ? '-' : '';
    const formatted = Math.abs(num).toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
    return `${sign}${sym}${formatted}`;
  }

  function fmtCompact(val) {
    const num = Number.isFinite(val) ? val : 0;
    const sym = cur().symbol;
    if (Math.abs(num) >= 1000) {
      return `${sym}${(num / 1000).toFixed(num >= 100000 ? 0 : 1)}k`;
    }
    return fmtMoney(num, 0);
  }

  function cleanPdfText(str) {
    return String(str || '')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2013\u2014]/g, '-')
      .replace(/\u2022/g, '*')
      .replace(/\u20AC/g, 'EUR ')
      .replace(/[^\x20-\x7E\xA3\n]/g, '');
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    const txt = document.getElementById('toastText');
    if (!el || !txt) return;
    txt.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove('show');
    }, 2600);
  }

  /* =========================================================
     RATE ENGINE MATH
     ========================================================= */
  function computeRates() {
    const r = state.rate;
    const targetNet = Math.max(0, Number(r.targetNet) || 0);
    const currentRate = Math.max(1, Number(r.currentRate) || 1);
    const taxPct = Math.min(60, Math.max(0, Number(r.taxRate) || 0)) / 100;
    const annualOverhead = Math.max(0, Number(r.monthlyOverhead) || 0) * 12;
    const workingWeeks = Math.max(1, 52 - Math.min(50, Math.max(0, Number(r.weeksOff) || 0)));
    const totalWorkHours = workingWeeks * Math.max(1, Number(r.hoursPerWeek) || 1);
    const utilization = Math.min(100, Math.max(10, Number(r.utilization) || 60)) / 100;
    const billableHours = Math.max(1, Math.round(totalWorkHours * utilization));
    const bufferPct = Math.min(50, Math.max(0, Number(r.buffer) || 0)) / 100;

    // Pre-tax profit needed to achieve targetNet after taxPct
    const preTaxProfitNeeded = targetNet / (1 - taxPct);
    const annualTaxes = preTaxProfitNeeded - targetNet;
    const baseGrossNeeded = preTaxProfitNeeded + annualOverhead;
    const bufferAmount = baseGrossNeeded * bufferPct;
    const totalGrossTarget = baseGrossNeeded + bufferAmount;

    const minHourly = Math.ceil(totalGrossTarget / billableHours);
    const dayRate = minHourly * 8;
    const weekRate = dayRate * 4; // 4 billable days/week sprint
    const targetValueRate = Math.ceil(minHourly * 1.35);

    // Reality check at user's CURRENT billed hourly rate
    const currentGrossAnnual = currentRate * billableHours;
    const currentPreTaxProfit = currentGrossAnnual - annualOverhead;
    const currentNetAnnual = currentPreTaxProfit > 0 ? currentPreTaxProfit * (1 - taxPct) : currentPreTaxProfit;
    const effectiveRealizedHourly = currentNetAnnual / totalWorkHours; // True take-home per TOTAL hour worked
    const annualGap = targetNet - currentNetAnnual;

    return {
      targetNet,
      currentRate,
      taxPct,
      annualOverhead,
      workingWeeks,
      totalWorkHours,
      billableHours,
      annualTaxes,
      bufferAmount,
      totalGrossTarget,
      minHourly,
      dayRate,
      weekRate,
      targetValueRate,
      quarterlyTax: annualTaxes / 4,
      currentGrossAnnual,
      currentNetAnnual,
      effectiveRealizedHourly,
      annualGap
    };
  }

  /* =========================================================
     PROPOSAL MATH
     ========================================================= */
  function computeProposal() {
    const p = state.proposal;
    const rate = Math.max(1, Number(p.baseRate) || 100);
    const mult = Number(p.urgencyMultiplier) || 1;
    const deliverables = p.deliverables || [];

    const roundPrice = (n) => Math.max(0, Math.round(n / 50) * 50);

    let essHours = 0;
    let recHours = 0;
    let proHours = 0;
    let essItems = [];
    let recItems = [];
    let proItems = [];

    deliverables.forEach((item) => {
      const hrs = Math.max(0, Number(item.hours) || 0);
      if (item.ess) {
        essHours += hrs;
        essItems.push(item);
      }
      if (item.rec) {
        recHours += hrs;
        recItems.push(item);
      }
      if (item.pro) {
        proHours += hrs;
        proItems.push(item);
      }
    });

    const essFloor = essHours * rate * mult;
    const tier1Price = roundPrice(essFloor);

    // Recommended adds value premium (+20% on top of included hours)
    const recFloor = recHours * rate * mult;
    const tier2Price = roundPrice(Math.max(tier1Price * 1.3, recFloor * 1.2));

    // Priority Partner adds high-touch priority premium (+35% on top of included hours)
    const proFloor = proHours * rate * mult;
    const tier3Price = roundPrice(Math.max(tier2Price * 1.35, proFloor * 1.35));

    const tier2MarginPct = recFloor > 0 ? Math.round(((tier2Price - recFloor) / tier2Price) * 100) : 25;
    const tier3MarginPct = proFloor > 0 ? Math.round(((tier3Price - proFloor) / tier3Price) * 100) : 35;

    const clauses = [];
    if (p.clauseRevisions) {
      clauses.push(
        `Includes ${p.revisionRounds} consolidated round(s) of revisions per milestone. Extra revisions are billed at ${fmtMoney(rate)}/hr.`
      );
    }
    if (p.clauseChangeOrder) {
      clauses.push(
        'Any additional pages, features, or strategy work outside the listed deliverables requires a written Change Order before work starts.'
      );
    }
    if (p.clausePause) {
      clauses.push(
        'Client feedback pauses exceeding 14 business days shift delivery dates and may incur a 15% re-scheduling fee.'
      );
    }
    if (p.clauseIpTransfer) {
      clauses.push('Full intellectual property and final source files transfer upon 100% receipt of final payment.');
    }

    const creditTextMap = {
      credit100: '100% credited toward full build if signed within 14 days',
      credit50: '50% credited toward full build if signed within 14 days',
      standalone: 'Standalone strategy & roadmap sprint (yours to keep)'
    };

    return {
      essHours,
      recHours,
      proHours,
      essItems,
      recItems,
      proItems,
      tier1Price,
      tier2Price,
      tier3Price,
      tier2MarginPct,
      tier3MarginPct,
      clauses,
      discoveryNote: creditTextMap[p.discoveryCredit] || creditTextMap.credit100
    };
  }

  /* =========================================================
     UI RENDERING
     ========================================================= */
  function syncRateInputsToDOM() {
    const r = state.rate;
    document.getElementById('currencySelect').value = state.currency;
    document.getElementById('targetNetSlider').value = Math.min(350000, Math.max(25000, r.targetNet));
    document.getElementById('targetNetInput').value = r.targetNet;
    document.getElementById('currentRateSlider').value = Math.min(350, Math.max(15, r.currentRate));
    document.getElementById('currentRateInput').value = r.currentRate;
    document.getElementById('taxRateInput').value = r.taxRate;
    document.getElementById('overheadInput').value = r.monthlyOverhead;
    document.getElementById('weeksOffInput').value = r.weeksOff;
    document.getElementById('hoursPerWeekInput').value = r.hoursPerWeek;
    document.getElementById('utilizationSlider').value = r.utilization;
    document.getElementById('bufferSlider').value = r.buffer;
  }

  function renderRateEngine() {
    const m = computeRates();

    document.getElementById('targetNetDisplay').textContent = fmtMoney(m.targetNet);
    document.getElementById('currentRateDisplay').textContent = `${fmtMoney(m.currentRate)}/hr`;
    document.getElementById('taxRateDisplay').textContent = `${Math.round(m.taxPct * 100)}%`;
    document.getElementById('overheadAnnualDisplay').textContent = `${fmtMoney(m.annualOverhead)}/yr`;
    document.getElementById('utilizationDisplay').textContent = `${state.rate.utilization}% (${m.billableHours.toLocaleString()} billable hrs/yr)`;
    document.getElementById('bufferDisplay').textContent = `${state.rate.buffer}%`;

    document.getElementById('kpiMinHourly').textContent = fmtMoney(m.minHourly);
    document.getElementById('kpiDayRate').textContent = fmtMoney(m.dayRate);
    document.getElementById('kpiWeekRate').textContent = fmtMoney(m.weekRate);
    document.getElementById('kpiGrossTarget').textContent = fmtCompact(m.totalGrossTarget);
    document.getElementById('kpiTaxReserve').textContent = `Set aside ${fmtCompact(m.annualTaxes)} tax`;

    document.getElementById('guardFloor').textContent = `${fmtMoney(m.minHourly)}/hr`;
    document.getElementById('guardTarget').textContent = `${fmtMoney(m.targetValueRate)}/hr`;
    document.getElementById('guardQuarterlyTax').textContent = `${fmtMoney(m.quarterlyTax)} / qtr`;

    // Reality Check Banner
    const banner = document.getElementById('realityBanner');
    const iconWrap = document.getElementById('realityIconWrap');
    const title = document.getElementById('realityTitle');
    const desc = document.getElementById('realityDesc');

    if (m.currentRate < m.minHourly) {
      const raisePct = Math.round(((m.minHourly - m.currentRate) / m.currentRate) * 100);
      banner.className =
        'rounded-xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors bg-rose-50/80 border-rose-200';
      iconWrap.className = 'w-9 h-9 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 mt-0.5';
      title.className = 'text-sm font-semibold text-rose-950';
      desc.className = 'text-xs sm:text-sm text-rose-900/85 mt-0.5';
      title.textContent = `Reality Check: Charging ${fmtMoney(m.currentRate)}/hr nets you only ${fmtMoney(Math.max(0, m.effectiveRealizedHourly), 2)}/hr take-home`;
      desc.textContent = `After taxes, overhead & non-billable time, you are ${fmtMoney(Math.max(0, m.annualGap))}/yr short of your goal. Raise your floor by ${raisePct}% to ${fmtMoney(m.minHourly)}/hr.`;
    } else {
      banner.className =
        'rounded-xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors bg-emerald-50/80 border-emerald-200';
      iconWrap.className = 'w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5';
      title.className = 'text-sm font-semibold text-emerald-950';
      desc.className = 'text-xs sm:text-sm text-emerald-900/85 mt-0.5';
      title.textContent = `Healthy Floor: Your current rate (${fmtMoney(m.currentRate)}/hr) clears your ${fmtMoney(m.minHourly)}/hr minimum`;
      desc.textContent = `Your effective take-home across all worked hours is ${fmtMoney(m.effectiveRealizedHourly, 2)}/hr (${fmtMoney(m.currentNetAnnual)}/yr net). Now package into 3-tier value proposals.`;
    }

    renderCharts(m);
  }

  function renderCharts(m) {
    if (typeof window.Chart === 'undefined') return;

    const breakdownCtx = document.getElementById('breakdownChart');
    const comparisonCtx = document.getElementById('comparisonChart');
    if (!breakdownCtx || !comparisonCtx) return;

    const breakdownData = [
      Math.round(m.targetNet),
      Math.round(m.annualTaxes),
      Math.round(m.annualOverhead),
      Math.round(m.bufferAmount)
    ];

    if (breakdownChart) {
      breakdownChart.data.datasets[0].data = breakdownData;
      breakdownChart.update('none');
    } else {
      breakdownChart = new window.Chart(breakdownCtx, {
        type: 'doughnut',
        data: {
          labels: ['Take-Home Net', 'Tax Reserve', 'Business Overhead', 'Scope Buffer'],
          datasets: [
            {
              data: breakdownData,
              backgroundColor: ['#059669', '#27272a', '#d97706', '#a1a1aa'],
              borderWidth: 2,
              borderColor: '#ffffff'
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '64%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                boxWidth: 10,
                padding: 12,
                font: { family: 'Inter', size: 11 },
                color: '#3f3f46'
              }
            },
            tooltip: {
              callbacks: {
                label: (ctx) => ` ${ctx.label}: ${fmtMoney(ctx.raw)}/yr`
              }
            }
          }
        }
      });
    }

    const compData = [
      Math.max(0, Math.round(m.effectiveRealizedHourly)),
      Math.round(m.currentRate),
      Math.round(m.minHourly),
      Math.round(m.targetValueRate)
    ];

    if (comparisonChart) {
      comparisonChart.data.datasets[0].data = compData;
      comparisonChart.update('none');
    } else {
      comparisonChart = new window.Chart(comparisonCtx, {
        type: 'bar',
        data: {
          labels: ['Real Take-Home', 'Current Rate', 'True Min Floor', 'Target Value'],
          datasets: [
            {
              label: 'Hourly Rate',
              data: compData,
              backgroundColor: ['#e11d48', '#71717a', '#09090b', '#059669'],
              borderRadius: 6,
              barThickness: 22
            }
          ]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => ` ${fmtMoney(ctx.raw)}/hr`
              }
            }
          },
          scales: {
            x: {
              grid: { color: '#f4f4f5' },
              ticks: {
                font: { family: 'JetBrains Mono', size: 10 },
                color: '#71717a',
                callback: (val) => fmtMoney(val)
              }
            },
            y: {
              grid: { display: false },
              ticks: {
                font: { family: 'Inter', size: 11 },
                color: '#27272a'
              }
            }
          }
        }
      });
    }
  }

  function syncProposalInputsToDOM() {
    const p = state.proposal;
    document.getElementById('studioName').value = p.studioName;
    document.getElementById('studioContact').value = p.studioContact;
    document.getElementById('clientName').value = p.clientName;
    document.getElementById('projectTitle').value = p.projectTitle;
    document.getElementById('quoteRef').value = p.quoteRef;
    document.getElementById('validUntil').value = p.validUntil;
    document.getElementById('projectSummary').value = p.projectSummary;
    document.getElementById('proposalBaseRate').value = p.baseRate;
    document.getElementById('urgencyMultiplier').value = String(p.urgencyMultiplier);
    document.getElementById('timelineWeeks').value = p.timelineWeeks;
    document.getElementById('includeDiscovery').checked = !!p.includeDiscovery;
    document.getElementById('discoveryFee').value = p.discoveryFee;
    document.getElementById('discoveryCredit').value = p.discoveryCredit;
    document.getElementById('paymentTerms').value = p.paymentTerms;
    document.getElementById('revisionRounds').value = p.revisionRounds;
    document.getElementById('clauseRevisions').checked = !!p.clauseRevisions;
    document.getElementById('clauseChangeOrder').checked = !!p.clauseChangeOrder;
    document.getElementById('clausePause').checked = !!p.clausePause;
    document.getElementById('clauseIpTransfer').checked = !!p.clauseIpTransfer;
  }

  function renderDeliverablesTable() {
    const tbody = document.getElementById('deliverablesBody');
    if (!tbody) return;
    tbody.innerHTML = '';

    state.proposal.deliverables.forEach((item, idx) => {
      const tr = document.createElement('tr');
      tr.className = 'group';
      tr.innerHTML = `
        <td class="py-2 pr-2">
          <input type="text" data-deliv-field="name" data-idx="${idx}" value="${escapeHtml(item.name)}" class="ui-input !py-1 !px-2 text-xs" />
        </td>
        <td class="py-2 px-2">
          <input type="number" min="0" max="500" step="1" data-deliv-field="hours" data-idx="${idx}" value="${item.hours}" class="ui-input font-mono-num !py-1 !px-2 text-xs text-right" />
        </td>
        <td class="py-2 px-2 text-center">
          <input type="checkbox" data-deliv-field="ess" data-idx="${idx}" ${item.ess ? 'checked' : ''} class="ui-checkbox" />
        </td>
        <td class="py-2 px-2 text-center">
          <input type="checkbox" data-deliv-field="rec" data-idx="${idx}" ${item.rec ? 'checked' : ''} class="ui-checkbox" />
        </td>
        <td class="py-2 px-2 text-center">
          <input type="checkbox" data-deliv-field="pro" data-idx="${idx}" ${item.pro ? 'checked' : ''} class="ui-checkbox" />
        </td>
        <td class="py-2 pl-2 text-right">
          <button type="button" data-deliv-remove="${idx}" aria-label="Remove item" class="text-zinc-400 hover:text-rose-600 p-1 rounded">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
          </button>
        </td>
      `;
      tbody.appendChild(tr);
    });

    if (window.lucide) window.lucide.createIcons();
  }

  function renderProposalPreview() {
    const p = state.proposal;
    const calc = computeProposal();

    document.getElementById('discoveryFields').classList.toggle('hidden', !p.includeDiscovery);

    document.getElementById('prevStudioName').textContent = p.studioName || 'Your Studio';
    document.getElementById('prevQuoteRef').textContent = p.quoteRef || 'SS-001';
    document.getElementById('prevProjectTitle').textContent = p.projectTitle || 'Client Project Proposal';
    document.getElementById('prevClientName').textContent = p.clientName || 'Client Name';
    document.getElementById('prevValidUntil').textContent = p.validUntil || '14 days';
    document.getElementById('prevSummary').textContent = p.projectSummary || '';

    const discBox = document.getElementById('prevDiscoveryBox');
    discBox.classList.toggle('hidden', !p.includeDiscovery);
    document.getElementById('prevDiscoveryFee').textContent = fmtMoney(p.discoveryFee);
    document.getElementById('prevDiscoveryNote').textContent = calc.discoveryNote;

    document.getElementById('prevTier1Meta').textContent = `${calc.essItems.length} deliverables • ${calc.essHours}h est. • ${p.timelineWeeks} wks`;
    document.getElementById('prevTier1Price').textContent = fmtMoney(calc.tier1Price);

    document.getElementById('prevTier2Meta').textContent = `${calc.recItems.length} deliverables • ${calc.recHours}h est. • Priority polish`;
    document.getElementById('prevTier2Price').textContent = fmtMoney(calc.tier2Price);
    document.getElementById('prevTier2Margin').textContent = `+${calc.tier2MarginPct}% value margin above floor`;

    document.getElementById('prevTier3Meta').textContent = `${calc.proItems.length} deliverables • ${calc.proHours}h est. • Full support`;
    document.getElementById('prevTier3Price').textContent = fmtMoney(calc.tier3Price);
    document.getElementById('prevTier3Margin').textContent = `+${calc.tier3MarginPct}% partner margin`;

    const list = document.getElementById('prevClausesList');
    list.innerHTML = '';
    const allClauses = [`Payment terms: ${p.paymentTerms}`, ...calc.clauses];
    allClauses.forEach((c) => {
      const li = document.createElement('li');
      li.textContent = c;
      list.appendChild(li);
    });
  }

  function renderScripts() {
    const container = document.getElementById('scriptsContainer');
    if (!container) return;
    const m = computeRates();
    const p = state.proposal;
    const calc = computeProposal();

    const scripts = [
      {
        title: '1. The +35% Rate Increase Email (Existing Clients)',
        tag: 'Retention + Margin',
        body: `Subject: Quick heads-up on upcoming rates (${p.studioName})\n\nHi [Client Name],\n\nWorking with your team has been a highlight over the past few months. As I plan capacity for next quarter, I'm updating my standard rate to ${fmtMoney(m.minHourly)}/hr (and fixed-scope sprints starting at ${fmtMoney(m.weekRate)}/week) starting [Date in 30 Days].\n\nBecause we already have a great rhythm, I'd love to lock in your current scope or map out a Q2 priority package before the change takes effect. Let me know if you'd like to reserve a slot this month!\n\nBest,\n${p.studioName}`
      },
      {
        title: '2. The "Paid Discovery First" Pitch (Stops Free Blueprint Theft)',
        tag: 'IP Protection',
        body: `Subject: Best way to kick off ${p.projectTitle}\n\nHi ${p.clientName},\n\nBefore quoting a rigid fixed build—or guessing on edge cases—the fastest way to de-risk this project is a focused 1-week Paid Discovery Sprint (${fmtMoney(p.discoveryFee)}).\n\nYou walk away with a complete scope architecture, clickable wireframe/roadmap, and guaranteed fixed pricing for the full build. ${calc.discoveryNote}. Would you like me to send the Discovery link so we can kick off Monday?\n\nBest,\n${p.studioName}`
      },
      {
        title: '3. Polite Out-of-Scope / Change Order Reply',
        tag: 'Scope Shield',
        body: `Subject: Re: Quick addition to ${p.projectTitle}\n\nHi ${p.clientName},\n\nGreat idea—I can definitely add [Requested Feature] for you. Since it sits outside our agreed deliverables list, I'll treat it as a quick Change Order so our main launch date stays protected.\n\nEstimated effort: [X] hours at ${fmtMoney(p.baseRate)}/hr (${fmtMoney(p.baseRate * 4)} total), adding [2] days to the schedule. Reply "Approved" and I'll slot it right in!\n\nBest,\n${p.studioName}`
      },
      {
        title: '4. Defending Fixed / Day-Rate Against Hourly Billing Pushback',
        tag: 'Pricing Frame',
        body: `Subject: Re: Billing structure for ${p.projectTitle}\n\nHi ${p.clientName},\n\nI price by outcome and fixed milestones rather than tracked hours so you always have 100% budget certainty upfront—with zero surprise overages if something takes longer on my end.\n\nOption 1 (${fmtMoney(calc.tier1Price)}) covers the essential build cleanly, while Option 2 (${fmtMoney(calc.tier2Price)}) includes the full conversion optimization layer. Which scope aligns best with your goals this quarter?\n\nBest,\n${p.studioName}`
      },
      {
        title: '5. 48-Hour Follow-Up After Sending Your 3-Tier PDF',
        tag: 'Closing',
        body: `Subject: Any questions on the ${p.projectTitle} options?\n\nHi ${p.clientName},\n\nJust floating this to the top of your inbox in case any questions came up on the 3 options in the proposal PDF (Ref: ${p.quoteRef}).\n\nMost clients in your spot choose Option 2 (${fmtMoney(calc.tier2Price)}) because it delivers the core launch plus optimization without extra agency overhead. I have one kickoff slot opening next week—want me to hold it for you until Friday?\n\nBest,\n${p.studioName}`
      }
    ];

    container.innerHTML = '';
    scripts.forEach((sc, idx) => {
      const card = document.createElement('div');
      card.className = 'ui-card p-5 flex flex-col justify-between gap-4';
      card.innerHTML = `
        <div class="space-y-2.5">
          <div class="flex items-start justify-between gap-2">
            <h3 class="text-sm font-semibold text-zinc-950">${escapeHtml(sc.title)}</h3>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-medium bg-zinc-100 text-zinc-700 border border-zinc-200 shrink-0">${escapeHtml(sc.tag)}</span>
          </div>
          <pre class="whitespace-pre-wrap font-sans text-xs text-zinc-700 bg-zinc-50 border border-zinc-200/80 rounded-lg p-3.5 leading-relaxed">${escapeHtml(sc.body)}</pre>
        </div>
        <div class="flex justify-end">
          <button type="button" data-copy-script="${idx}" class="btn-secondary !py-1.5 !px-3 !text-xs">
            <i data-lucide="copy" class="w-3.5 h-3.5"></i>
            Copy Script
          </button>
        </div>
      `;
      card.querySelector('[data-copy-script]').addEventListener('click', () => {
        copyTextToClipboard(sc.body, 'Script copied to clipboard');
      });
      container.appendChild(card);
    });

    if (window.lucide) window.lucide.createIcons();
  }

  function renderVault() {
    const list = loadSnapshots();
    const container = document.getElementById('savedQuotesList');
    const badge = document.getElementById('savedCountBadge');
    if (!container || !badge) return;

    badge.textContent = `${list.length} saved`;
    if (!list.length) {
      container.innerHTML = `
        <div class="text-center py-8 px-4 border border-dashed border-zinc-200 rounded-lg">
          <p class="text-sm font-medium text-zinc-700">No saved quotes yet</p>
          <p class="text-xs text-zinc-500 mt-1">Go to the Scope &amp; 3-Tier Builder tab and click "Save Quote" to store reusable client snapshots.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = '';
    list.forEach((snap, idx) => {
      const row = document.createElement('div');
      row.className = 'p-4 rounded-lg border border-zinc-200 bg-zinc-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3';
      row.innerHTML = `
        <div>
          <div class="text-sm font-semibold text-zinc-950">${escapeHtml(snap.projectTitle)} <span class="text-xs font-mono-num text-zinc-500 ml-1">(${escapeHtml(snap.quoteRef)})</span></div>
          <div class="text-xs text-zinc-600 mt-0.5">Client: ${escapeHtml(snap.clientName)} • Recommended Tier: <strong class="font-mono-num">${escapeHtml(snap.recommendedPrice)}</strong> • Saved ${escapeHtml(snap.savedAt)}</div>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <button type="button" data-load-snap="${idx}" class="btn-secondary !py-1.5 !px-3 !text-xs">Load into Builder</button>
          <button type="button" data-del-snap="${idx}" class="text-zinc-400 hover:text-rose-600 p-1.5 rounded border border-transparent hover:border-rose-200" aria-label="Delete snapshot">
            <i data-lucide="trash-2" class="w-4 h-4"></i>
          </button>
        </div>
      `;
      row.querySelector('[data-load-snap]').addEventListener('click', () => {
        state.proposal = JSON.parse(JSON.stringify(snap.proposal));
        state.currency = snap.currency || state.currency;
        saveState();
        syncRateInputsToDOM();
        syncProposalInputsToDOM();
        renderDeliverablesTable();
        renderRateEngine();
        renderProposalPreview();
        renderScripts();
        switchTab('proposal');
        showToast(`Loaded "${snap.projectTitle}"`);
      });
      row.querySelector('[data-del-snap]').addEventListener('click', () => {
        const updated = loadSnapshots().filter((_, i) => i !== idx);
        saveSnapshots(updated);
        renderVault();
        showToast('Saved quote removed');
      });
      container.appendChild(row);
    });

    if (window.lucide) window.lucide.createIcons();
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function copyTextToClipboard(text, message) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(message),
        () => fallbackCopy(text, message)
      );
    } else {
      fallbackCopy(text, message);
    }
  }

  function fallbackCopy(text, message) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(message);
    } catch (e) {
      showToast('Copy failed — please select text manually');
    }
    document.body.removeChild(ta);
  }

  /* =========================================================
     PDF GENERATORS (jsPDF)
     ========================================================= */
  function exportRateAuditPdf() {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      showToast('PDF engine failed to load — check internet connection');
      return;
    }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'pt', format: 'letter' });
    const m = computeRates();
    const p = state.proposal;
    const pageW = doc.internal.pageSize.getWidth();
    const margin = 44;

    // Header bar
    doc.setFillColor(9, 9, 11);
    doc.rect(0, 0, pageW, 88, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.text('SCOPESHIELD RATE AUDIT & TAX PLAN', margin, 42);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(212, 212, 216);
    doc.text(
      cleanPdfText(`Prepared for: ${p.studioName || 'Independent Studio'}   |   Generated: ${new Date().toISOString().split('T')[0]}   |   Currency: ${cur().code}`),
      margin,
      64
    );

    let y = 116;

    // KPI Boxes
    const boxW = (pageW - margin * 2 - 24) / 3;
    const kpis = [
      { label: 'TRUE MINIMUM HOURLY', value: `${fmtMoney(m.minHourly, 0, true)}/hr`, sub: 'Walk-away floor (1.0x)' },
      { label: 'TARGET VALUE RATE', value: `${fmtMoney(m.targetValueRate, 0, true)}/hr`, sub: 'Recommended anchor (1.35x)' },
      { label: 'TRUE DAY / SPRINT RATE', value: `${fmtMoney(m.dayRate, 0, true)}/day`, sub: `${fmtMoney(m.weekRate, 0, true)} per 4-day sprint` }
    ];

    kpis.forEach((k, i) => {
      const x = margin + i * (boxW + 12);
      doc.setFillColor(i === 0 ? 9 : 250, i === 0 ? 9 : 250, i === 0 ? 11 : 250);
      doc.setDrawColor(228, 228, 231);
      doc.roundedRect(x, y, boxW, 74, 6, 6, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(i === 0 ? 161 : 113, i === 0 ? 161 : 113, i === 0 ? 170 : 122);
      doc.text(k.label, x + 12, y + 20);
      doc.setFontSize(18);
      doc.setTextColor(i === 0 ? 255 : 9, i === 0 ? 255 : 9, i === 0 ? 255 : 11);
      doc.text(cleanPdfText(k.value), x + 12, y + 45);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(i === 0 ? 212 : 82, i === 0 ? 212 : 82, i === 0 ? 216 : 91);
      doc.text(cleanPdfText(k.sub), x + 12, y + 62);
    });

    y += 104;

    // Reality Check Box
    const under = m.currentRate < m.minHourly;
    doc.setFillColor(under ? 255 : 236, under ? 241 : 253, under ? 242 : 245);
    doc.setDrawColor(under ? 254 : 167, under ? 205 : 243, under ? 211 : 208);
    doc.roundedRect(margin, y, pageW - margin * 2, 58, 6, 6, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(under ? 136 : 6, under ? 19 : 78, under ? 55 : 59);
    doc.text(
      cleanPdfText(
        under
          ? `Reality Check: Charging ${fmtMoney(m.currentRate, 0, true)}/hr yields only ${fmtMoney(Math.max(0, m.effectiveRealizedHourly), 2, true)}/hr true take-home.`
          : `Healthy Margin: Your current rate of ${fmtMoney(m.currentRate, 0, true)}/hr exceeds your minimum floor.`
      ),
      margin + 14,
      y + 22
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(
      cleanPdfText(
        under
          ? `Annual shortfall vs. target take-home: ${fmtMoney(Math.max(0, m.annualGap), 0, true)}/yr. Move new quotes to ${fmtMoney(m.minHourly, 0, true)}-${fmtMoney(m.targetValueRate, 0, true)}/hr.`
          : `Estimated annual net take-home at current billing: ${fmtMoney(m.currentNetAnnual, 0, true)}/yr across ${m.billableHours} billable hours.`
      ),
      margin + 14,
      y + 42
    );

    y += 86;

    // Financial Breakdown Table
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(9, 9, 11);
    doc.text('Annual Revenue & Capacity Breakdown', margin, y);
    y += 16;

    const rows = [
      ['Target Annual Take-Home (Net)', fmtMoney(m.targetNet, 0, true)],
      [`Estimated Annual Tax Reserve (${Math.round(m.taxPct * 100)}%)`, fmtMoney(m.annualTaxes, 0, true)],
      ['Quarterly Tax Transfer (Set aside every 90 days)', fmtMoney(m.quarterlyTax, 0, true)],
      ['Annual Business Overhead', fmtMoney(m.annualOverhead, 0, true)],
      [`Scope & Dry-Spell Buffer (${state.rate.buffer}%)`, fmtMoney(m.bufferAmount, 0, true)],
      ['Required Annual Gross Revenue', fmtMoney(m.totalGrossTarget, 0, true)],
      ['Working Schedule', `${m.workingWeeks} wks/yr x ${state.rate.hoursPerWeek} hrs/wk (${m.totalWorkHours} total hrs)`],
      ['Billable Capacity', `${state.rate.utilization}% utilization = ${m.billableHours} billable hrs/yr`]
    ];

    rows.forEach((row, idx) => {
      if (idx % 2 === 0) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, pageW - margin * 2, 24, 'F');
      }
      doc.setDrawColor(228, 228, 231);
      doc.line(margin, y + 24, pageW - margin, y + 24);
      doc.setFont('helvetica', idx === 5 ? 'bold' : 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(39, 39, 42);
      doc.text(cleanPdfText(row[0]), margin + 10, y + 16);
      doc.setFont('helvetica', 'bold');
      doc.text(cleanPdfText(row[1]), pageW - margin - 10, y + 16, { align: 'right' });
      y += 24;
    });

    y += 30;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(9, 9, 11);
    doc.text('Operating Guardrails', margin, y);
    y += 16;

    const rules = [
      `1. Never accept a project priced below ${fmtMoney(m.minHourly, 0, true)}/hr equivalent unless it is a strategic case study.`,
      `2. Move ${Math.round(m.taxPct * 100)}% of every paid invoice into a separate tax savings account immediately.`,
      '3. Always present 3 tiered options (Essential / Growth / Priority) instead of a single take-it-or-leave-it number.',
      '4. Charge upfront for Discovery & Roadmapping whenever a client asks for detailed architecture before signing.'
    ];
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(63, 63, 70);
    rules.forEach((line) => {
      doc.text(cleanPdfText(line), margin, y);
      y += 18;
    });

    doc.setFontSize(8);
    doc.setTextColor(161, 161, 170);
    doc.text('Generated locally with ScopeShield Rate Engine', margin, 760);

    doc.save(`ScopeShield-Rate-Audit-${new Date().toISOString().split('T')[0]}.pdf`);
    showToast('Rate Audit PDF downloaded');
  }

  function exportProposalPdf() {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      showToast('PDF engine failed to load — check internet connection');
      return;
    }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'pt', format: 'letter' });
    const p = state.proposal;
    const calc = computeProposal();
    const pageW = doc.internal.pageSize.getWidth();
    const margin = 44;
    const contentW = pageW - margin * 2;

    // PAGE 1: Executive Header Banner
    doc.setFillColor(9, 9, 11);
    doc.rect(0, 0, pageW, 108, 'F');
    doc.setTextColor(161, 161, 170);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(cleanPdfText((p.studioName || 'INDEPENDENT STUDIO').toUpperCase()), margin, 32);
    doc.text(cleanPdfText(`PROPOSAL REF: ${p.quoteRef || 'SS-001'}`), pageW - margin, 32, { align: 'right' });

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.text(cleanPdfText(p.projectTitle || 'Client Project Proposal'), margin, 62);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(212, 212, 216);
    doc.text(
      cleanPdfText(`Prepared for: ${p.clientName || 'Client'}   |   Valid until: ${p.validUntil || '14 days'}   |   Contact: ${p.studioContact || ''}`),
      margin,
      86
    );

    let y = 132;

    // Executive Summary
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(9, 9, 11);
    doc.text('1. Executive Outcome Summary', margin, y);
    y += 16;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(63, 63, 70);
    const summaryLines = doc.splitTextToSize(cleanPdfText(p.projectSummary || ''), contentW);
    doc.text(summaryLines, margin, y);
    y += summaryLines.length * 14 + 14;

    // Paid Discovery Callout
    if (p.includeDiscovery) {
      doc.setFillColor(255, 251, 235);
      doc.setDrawColor(253, 230, 138);
      doc.roundedRect(margin, y, contentW, 50, 6, 6, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(120, 53, 15);
      doc.text('OPTIONAL PHASE 0: PAID DISCOVERY & ARCHITECTURE SPRINT', margin + 12, y + 20);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text(cleanPdfText(calc.discoveryNote), margin + 12, y + 36);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text(cleanPdfText(fmtMoney(p.discoveryFee, 0, true)), pageW - margin - 12, y + 31, { align: 'right' });
      y += 68;
    }

    // 3-Tier Investment Cards
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(9, 9, 11);
    doc.text('2. Investment Options (Choose One)', margin, y);
    y += 14;

    const cardW = (contentW - 20) / 3;
    const tiers = [
      {
        badge: 'OPTION 1',
        name: 'Essential Scope',
        price: fmtMoney(calc.tier1Price, 0, true),
        desc: `${calc.essItems.length} core deliverables. Clean execution focused on launch essentials.`,
        timeline: `Est. ${p.timelineWeeks} weeks`,
        featured: false
      },
      {
        badge: 'RECOMMENDED',
        name: 'Growth & Polish',
        price: fmtMoney(calc.tier2Price, 0, true),
        desc: `${calc.recItems.length} deliverables. Full core build + conversion optimization & QA.`,
        timeline: `Est. ${p.timelineWeeks} weeks`,
        featured: true
      },
      {
        badge: 'OPTION 3',
        name: 'Priority Partner',
        price: fmtMoney(calc.tier3Price, 0, true),
        desc: `${calc.proItems.length} deliverables. Complete build + design system & 30-day support.`,
        timeline: `Priority lane`,
        featured: false
      }
    ];

    tiers.forEach((t, idx) => {
      const x = margin + idx * (cardW + 10);
      doc.setFillColor(t.featured ? 9 : 250, t.featured ? 9 : 250, t.featured ? 11 : 250);
      doc.setDrawColor(t.featured ? 9 : 228, t.featured ? 9 : 228, t.featured ? 11 : 231);
      doc.roundedRect(x, y, cardW, 116, 6, 6, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(t.featured ? 52 : 113, t.featured ? 211 : 113, t.featured ? 153 : 122);
      doc.text(t.badge, x + 10, y + 18);

      doc.setFontSize(11);
      doc.setTextColor(t.featured ? 255 : 9, t.featured ? 255 : 9, t.featured ? 255 : 11);
      doc.text(t.name, x + 10, y + 35);

      doc.setFontSize(17);
      doc.text(cleanPdfText(t.price), x + 10, y + 58);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(t.featured ? 212 : 82, t.featured ? 212 : 82, t.featured ? 216 : 91);
      const dLines = doc.splitTextToSize(cleanPdfText(t.desc), cardW - 20);
      doc.text(dLines, x + 10, y + 74);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text(cleanPdfText(t.timeline), x + 10, y + 106);
    });

    y += 140;

    // Deliverables Matrix
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(9, 9, 11);
    doc.text('3. Scope & Deliverables Comparison', margin, y);
    y += 14;

    // Table Header
    doc.setFillColor(244, 244, 245);
    doc.rect(margin, y, contentW, 22, 'F');
    doc.setFontSize(8.5);
    doc.setTextColor(82, 82, 91);
    doc.text('DELIVERABLE', margin + 8, y + 14);
    doc.text('ESSENTIAL', pageW - margin - 140, y + 14, { align: 'center' });
    doc.text('GROWTH', pageW - margin - 82, y + 14, { align: 'center' });
    doc.text('PARTNER', pageW - margin - 26, y + 14, { align: 'center' });
    y += 22;

    (p.deliverables || []).forEach((item, idx) => {
      if (y > 700) {
        doc.addPage();
        y = 54;
      }
      if (idx % 2 === 1) {
        doc.setFillColor(250, 250, 250);
        doc.rect(margin, y, contentW, 22, 'F');
      }
      doc.setDrawColor(228, 228, 231);
      doc.line(margin, y + 22, pageW - margin, y + 22);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(24, 24, 27);
      doc.text(cleanPdfText(item.name).slice(0, 56), margin + 8, y + 15);
      doc.setFont('helvetica', 'bold');
      doc.text(item.ess ? 'YES' : '-', pageW - margin - 140, y + 15, { align: 'center' });
      doc.text(item.rec ? 'YES' : '-', pageW - margin - 82, y + 15, { align: 'center' });
      doc.text(item.pro ? 'YES' : '-', pageW - margin - 26, y + 15, { align: 'center' });
      y += 22;
    });

    // PAGE 2: Terms, Guardrails & Sign-Off
    doc.addPage();
    y = 54;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(9, 9, 11);
    doc.text('4. Payment Schedule & Scope Guardrails', margin, y);
    y += 22;

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(228, 228, 231);
    doc.roundedRect(margin, y, contentW, 44, 6, 6, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(9, 9, 11);
    doc.text('PAYMENT TERMS', margin + 12, y + 17);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(63, 63, 70);
    doc.text(cleanPdfText(p.paymentTerms), margin + 12, y + 33);
    y += 64;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(9, 9, 11);
    doc.text('Project Protection Clauses:', margin, y);
    y += 18;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(63, 63, 70);
    calc.clauses.forEach((c, idx) => {
      const lines = doc.splitTextToSize(cleanPdfText(`${idx + 1}. ${c}`), contentW);
      doc.text(lines, margin, y);
      y += lines.length * 14 + 8;
    });

    y += 24;
    doc.setDrawColor(228, 228, 231);
    doc.line(margin, y, pageW - margin, y);
    y += 26;

    // Acceptance & Signature Block
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(9, 9, 11);
    doc.text('5. Acceptance & Kickoff Authorization', margin, y);
    y += 18;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(63, 63, 70);
    doc.text(
      cleanPdfText('Check your selected option below and sign to reserve your kickoff slot and trigger the deposit invoice:'),
      margin,
      y
    );
    y += 24;

    const checks = [
      `[  ] Option 1: Essential Scope (${fmtMoney(calc.tier1Price, 0, true)})`,
      `[  ] Option 2: Growth & Polish - Recommended (${fmtMoney(calc.tier2Price, 0, true)})`,
      `[  ] Option 3: Priority Partner (${fmtMoney(calc.tier3Price, 0, true)})`
    ];
    if (p.includeDiscovery) {
      checks.unshift(`[  ] Phase 0: Paid Discovery Sprint First (${fmtMoney(p.discoveryFee, 0, true)})`);
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(9, 9, 11);
    checks.forEach((ch) => {
      doc.text(cleanPdfText(ch), margin + 6, y);
      y += 20;
    });

    y += 38;
    doc.setDrawColor(161, 161, 170);
    doc.line(margin, y, margin + 220, y);
    doc.line(pageW - margin - 220, y, pageW - margin, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(113, 113, 122);
    doc.text(cleanPdfText(`Client Signature (${p.clientName || 'Client'})`), margin, y + 14);
    doc.text('Date', pageW - margin - 220, y + 14);

    doc.setFontSize(8);
    doc.setTextColor(161, 161, 170);
    doc.text(cleanPdfText(`${p.studioName || ''}  |  ${p.studioContact || ''}  |  Ref: ${p.quoteRef || ''}`), margin, 760);

    const safeRef = (p.quoteRef || 'Proposal').replace(/[^a-zA-Z0-9_-]/g, '');
    doc.save(`Proposal-${safeRef}.pdf`);
    showToast('Client Proposal PDF downloaded');
  }

  /* =========================================================
     TAB SWITCHING & EVENTS
     ========================================================= */
  function switchTab(tabName) {
    state.activeTab = tabName;
    saveState();

    document.querySelectorAll('.tab-panel').forEach((sec) => {
      sec.classList.toggle('hidden', sec.id !== `panel-${tabName}`);
    });

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.className = active
        ? 'tab-btn px-3.5 py-1.5 rounded-md text-xs font-medium transition flex items-center gap-1.5 bg-white text-zinc-950 shadow-sm'
        : 'tab-btn px-3.5 py-1.5 rounded-md text-xs font-medium transition flex items-center gap-1.5 text-zinc-600 hover:text-zinc-950';
    });

    document.querySelectorAll('.tab-btn-mobile').forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.className = active
        ? 'tab-btn-mobile px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 bg-zinc-950 text-white'
        : 'tab-btn-mobile px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 bg-zinc-100 text-zinc-700';
    });

    if (tabName === 'scripts') renderScripts();
    if (tabName === 'vault') renderVault();
    if (tabName === 'rate') {
      renderRateEngine();
      if (breakdownChart) breakdownChart.resize();
      if (comparisonChart) comparisonChart.resize();
    }
  }

  function bindEvents() {
    // Tabs
    document.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Currency
    document.getElementById('currencySelect').addEventListener('change', (e) => {
      state.currency = e.target.value;
      saveState();
      renderRateEngine();
      renderProposalPreview();
      renderScripts();
    });

    // Top quick export button exports based on current tab
    document.getElementById('quickExportBtn').addEventListener('click', () => {
      if (state.activeTab === 'proposal') {
        exportProposalPdf();
      } else {
        exportRateAuditPdf();
      }
    });

    // Role Presets
    document.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = ROLE_PRESETS[btn.dataset.preset];
        if (!preset) return;
        state.rate = {
          targetNet: preset.targetNet,
          currentRate: preset.currentRate,
          taxRate: preset.taxRate,
          monthlyOverhead: preset.monthlyOverhead,
          weeksOff: preset.weeksOff,
          hoursPerWeek: preset.hoursPerWeek,
          utilization: preset.utilization,
          buffer: preset.buffer
        };
        saveState();
        syncRateInputsToDOM();
        renderRateEngine();
        showToast(`Loaded ${preset.label} preset`);
      });
    });

    // Reset Rate
    document.getElementById('resetRateBtn').addEventListener('click', () => {
      state.rate = getDefaultState().rate;
      saveState();
      syncRateInputsToDOM();
      renderRateEngine();
      showToast('Rate inputs reset');
    });

    // Rate inputs sync
    const bindRateField = (id, key, pairId) => {
      const el = document.getElementById(id);
      el.addEventListener('input', () => {
        const val = Number(el.value);
        if (!Number.isNaN(val)) {
          state.rate[key] = val;
          if (pairId) document.getElementById(pairId).value = val;
          saveState();
          renderRateEngine();
        }
      });
    };

    bindRateField('targetNetSlider', 'targetNet', 'targetNetInput');
    bindRateField('targetNetInput', 'targetNet', 'targetNetSlider');
    bindRateField('currentRateSlider', 'currentRate', 'currentRateInput');
    bindRateField('currentRateInput', 'currentRate', 'currentRateSlider');
    bindRateField('taxRateInput', 'taxRate');
    bindRateField('overheadInput', 'monthlyOverhead');
    bindRateField('weeksOffInput', 'weeksOff');
    bindRateField('hoursPerWeekInput', 'hoursPerWeek');
    bindRateField('utilizationSlider', 'utilization');
    bindRateField('bufferSlider', 'buffer');

    // Push Min Rate to Scope Builder
    document.getElementById('pushToProposalBtn').addEventListener('click', () => {
      const m = computeRates();
      state.proposal.baseRate = m.minHourly;
      saveState();
      syncProposalInputsToDOM();
      renderProposalPreview();
      switchTab('proposal');
      showToast(`Anchor rate updated to ${fmtMoney(m.minHourly)}/hr`);
    });

    document.getElementById('syncFromRateBtn').addEventListener('click', () => {
      const m = computeRates();
      state.proposal.baseRate = m.minHourly;
      saveState();
      syncProposalInputsToDOM();
      renderProposalPreview();
      showToast(`Synced ${fmtMoney(m.minHourly)}/hr from Rate Engine`);
    });

    // Export buttons
    document.getElementById('exportRatePdfBtn').addEventListener('click', exportRateAuditPdf);
    document.getElementById('exportProposalPdfBtn').addEventListener('click', exportProposalPdf);
    document.getElementById('exportProposalPdfBtn2').addEventListener('click', exportProposalPdf);

    // Proposal text/number/select fields
    const propBindings = [
      ['studioName', 'studioName', 'text'],
      ['studioContact', 'studioContact', 'text'],
      ['clientName', 'clientName', 'text'],
      ['projectTitle', 'projectTitle', 'text'],
      ['quoteRef', 'quoteRef', 'text'],
      ['validUntil', 'validUntil', 'text'],
      ['projectSummary', 'projectSummary', 'text'],
      ['proposalBaseRate', 'baseRate', 'number'],
      ['urgencyMultiplier', 'urgencyMultiplier', 'number'],
      ['timelineWeeks', 'timelineWeeks', 'number'],
      ['includeDiscovery', 'includeDiscovery', 'checkbox'],
      ['discoveryFee', 'discoveryFee', 'number'],
      ['discoveryCredit', 'discoveryCredit', 'text'],
      ['paymentTerms', 'paymentTerms', 'text'],
      ['revisionRounds', 'revisionRounds', 'number'],
      ['clauseRevisions', 'clauseRevisions', 'checkbox'],
      ['clauseChangeOrder', 'clauseChangeOrder', 'checkbox'],
      ['clausePause', 'clausePause', 'checkbox'],
      ['clauseIpTransfer', 'clauseIpTransfer', 'checkbox']
    ];

    propBindings.forEach(([id, key, type]) => {
      const el = document.getElementById(id);
      if (!el) return;
      const evt = type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(evt, () => {
        if (type === 'checkbox') {
          state.proposal[key] = el.checked;
        } else if (type === 'number') {
          state.proposal[key] = Number(el.value) || 0;
        } else {
          state.proposal[key] = el.value;
        }
        saveState();
        renderProposalPreview();
      });
    });

    // Deliverables delegation
    const delivBody = document.getElementById('deliverablesBody');
    delivBody.addEventListener('input', (e) => {
      const field = e.target.dataset.delivField;
      const idx = Number(e.target.dataset.idx);
      if (!field || Number.isNaN(idx) || !state.proposal.deliverables[idx]) return;
      if (field === 'hours') {
        state.proposal.deliverables[idx].hours = Number(e.target.value) || 0;
      } else if (field === 'name') {
        state.proposal.deliverables[idx].name = e.target.value;
      }
      saveState();
      renderProposalPreview();
    });

    delivBody.addEventListener('change', (e) => {
      const field = e.target.dataset.delivField;
      const idx = Number(e.target.dataset.idx);
      if (!field || Number.isNaN(idx) || !state.proposal.deliverables[idx]) return;
      if (field === 'ess' || field === 'rec' || field === 'pro') {
        state.proposal.deliverables[idx][field] = e.target.checked;
        saveState();
        renderProposalPreview();
      }
    });

    delivBody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-deliv-remove]');
      if (!btn) return;
      const idx = Number(btn.dataset.delivRemove);
      if (state.proposal.deliverables.length <= 1) {
        showToast('Keep at least one deliverable row');
        return;
      }
      state.proposal.deliverables.splice(idx, 1);
      saveState();
      renderDeliverablesTable();
      renderProposalPreview();
    });

    document.getElementById('addDeliverableBtn').addEventListener('click', () => {
      state.proposal.deliverables.push({
        id: `d_${Date.now()}`,
        name: 'New Deliverable / Milestone',
        hours: 6,
        ess: false,
        rec: true,
        pro: true
      });
      saveState();
      renderDeliverablesTable();
      renderProposalPreview();
      showToast('Deliverable added');
    });

    // Save Snapshot to Vault
    document.getElementById('saveQuoteSnapshotBtn').addEventListener('click', () => {
      const calc = computeProposal();
      const snaps = loadSnapshots();
      snaps.unshift({
        projectTitle: state.proposal.projectTitle || 'Untitled Proposal',
        clientName: state.proposal.clientName || 'Client',
        quoteRef: state.proposal.quoteRef || 'SS-001',
        recommendedPrice: fmtMoney(calc.tier2Price),
        currency: state.currency,
        savedAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        proposal: JSON.parse(JSON.stringify(state.proposal))
      });
      saveSnapshots(snaps.slice(0, 25));
      renderVault();
      showToast('Proposal saved to Vault');
    });

    // Export / Import JSON Backup
    document.getElementById('exportJsonBtn').addEventListener('click', () => {
      const payload = {
        exportedAt: new Date().toISOString(),
        state,
        snapshots: loadSnapshots()
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `scopeshield-backup-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Workspace JSON backup exported');
    });

    document.getElementById('importJsonInput').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (parsed.state) {
            state = { ...getDefaultState(), ...parsed.state };
            saveState();
          }
          if (Array.isArray(parsed.snapshots)) {
            saveSnapshots(parsed.snapshots);
          }
          syncRateInputsToDOM();
          syncProposalInputsToDOM();
          renderDeliverablesTable();
          renderRateEngine();
          renderProposalPreview();
          renderScripts();
          renderVault();
          showToast('Backup restored successfully');
        } catch (err) {
          showToast('Invalid JSON backup file');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });
  }

  function init() {
    syncRateInputsToDOM();
    syncProposalInputsToDOM();
    renderDeliverablesTable();
    renderRateEngine();
    renderProposalPreview();
    renderScripts();
    renderVault();
    bindEvents();
    switchTab(state.activeTab || 'rate');
    if (window.lucide) window.lucide.createIcons();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
