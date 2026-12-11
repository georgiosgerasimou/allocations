// allocations.js
(function () {
  /**
   * Mount Steps 3–6 panels into mountEl.
   * Expects:
   *   data = {
   *     n,
   *     agents: [
   *       { agent, ranking: [...], finalOrdering?: [{pair:[left,right]}, ...] },
   *       ...
   *     ]
   *   }
   */
  window.attachParetoUI = function attachParetoUI(data, mountEl) {
    const norm = normalizeAgentsDataWithFinal(data);
    if (!norm.ok) {
      const err = document.createElement("div");
      err.style.color = "#a33";
      err.textContent = norm.message || "Invalid data for allocations panel.";
      mountEl.appendChild(err);
      return;
    }
    function smoothScrollToPanel(panel) {
      requestAnimationFrame(() => {
        panel.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      });
    }
    

    const { n, agents, itemLabels } = norm;

    // ============================================================
    // STEP 3 — Pareto-efficient allocations (inverse-rank Borda)
    // ============================================================
    const wrap3 = document.createElement("div");
    wrap3.style.marginTop = "18px";

    const h2_3 = document.createElement("h2");
    h2_3.textContent = "Step 3: Find Pareto allocations";
    wrap3.appendChild(h2_3);

    const info3 = document.createElement("div");
    info3.className = "muted";
    info3.style.marginTop = "6px";
    //info3.textContent =
    //  "Without loss, uses inverse-rank utilities from Step 1 (top=N, ..., bottom=1).";
    wrap3.appendChild(info3);

    const btn3 = document.createElement("button");
    btn3.type = "button";
    btn3.textContent = "Find Pareto allocations";
    wrap3.appendChild(btn3);

    const out3 = document.createElement("div");
    out3.style.marginTop = "12px";
    wrap3.appendChild(out3);

    btn3.addEventListener("click", () => {
      out3.innerHTML = "";
    
    // Smoothly bring Step 4 into view.
    smoothScrollToPanel(wrap3);

      const uInv = agents.map(a =>
        inverseRankUtilitiesFromRanking(a.ranking, itemLabels)
      );

      const pareto = paretoEfficientAssignments(n, uInv);
      if (!pareto.length) {
        out3.textContent = "No Pareto-Efficient allocations found.";
        return;
      }

      const head = document.createElement("div");
      head.textContent = `Found ${pareto.length} Pareto-Efficient allocation(s):`;
      out3.appendChild(head);

      const ol = document.createElement("ol");
      ol.style.marginLeft = "18px";
      pareto
        .sort((x, y) => lexTupleCompare(x.perm, y.perm))
        .forEach(r => {
          const li = document.createElement("li");
          li.textContent = `(${r.perm.map(i => itemLabels[i]).join(", ")})`;
          ol.appendChild(li);
        });
      out3.appendChild(ol);
    });

    mountEl.appendChild(wrap3);

    // ============================================================
    // STEP 4 — Borda-max allocations (integer Borda N-1..0)
    // ============================================================
    const wrap4 = document.createElement("div");
    wrap4.style.marginTop = "18px";

    const h2_4 = document.createElement("h2");
    h2_4.textContent = "Step 4: Find Borda allocations";
    wrap4.appendChild(h2_4);

    const info4 = document.createElement("div");
    info4.className = "muted";
    info4.style.marginTop = "6px";
    //info4.textContent =
    //  "Uses integer Borda scores from Step 1 (top=N−1, ..., bottom=0).";
    wrap4.appendChild(info4);

    const btn4 = document.createElement("button");
    btn4.type = "button";
    btn4.textContent = "Find Borda allocations";
    wrap4.appendChild(btn4);

    const out4 = document.createElement("div");
    out4.style.marginTop = "12px";
    wrap4.appendChild(out4);

    btn4.addEventListener("click", () => {
      out4.innerHTML = "";
    
     // Smoothly bring Step 5 into view.
    smoothScrollToPanel(wrap4);

      const uBorda = agents.map(a =>
        integerBordaUtilitiesFromRanking(a.ranking, itemLabels)
      );

      const { maxTotal, maximizers } = maxTotalAllocationsInteger(n, uBorda);

      if (!maximizers.length) {
        out4.textContent = "No Borda-maximizing allocations found.";
        return;
      }

      const head = document.createElement("div");
      head.textContent =
        `Maximum total Borda score = ${maxTotal}. ` +
        `Found ${maximizers.length} allocation(s):`;
      out4.appendChild(head);

      const ol = document.createElement("ol");
      ol.style.marginLeft = "18px";
      maximizers
        .sort(lexTupleCompare)
        .forEach(p => {
          const li = document.createElement("li");
          li.textContent = `(${p.map(i => itemLabels[i]).join(", ")})`;
          ol.appendChild(li);
        });
      out4.appendChild(ol);
    });

    mountEl.appendChild(wrap4);


    // ============================================================
    // STEP 5 — Intensity-efficient allocations (with diagnostics)
    // ============================================================
    const wrap6 = document.createElement("div");
    wrap6.style.marginTop = "18px";

    const h2_6 = document.createElement("h2");
    h2_6.textContent = "Step 5: Find Intensity-Efficient allocations";
    wrap6.appendChild(h2_6);

    const info6 = document.createElement("div");
    info6.className = "muted";
    info6.style.marginTop = "6px";
    //info6.innerHTML =
    //  "Filters Pareto allocations using intensity-dominance (weakly higher in each relevant swap, strictly higher in at least one). " +
    //  "Cycle diagnostics below are informational only (multi-agent cycles do not block intensity-dominance).";
    wrap6.appendChild(info6);

    const row6 = document.createElement("div");
    row6.style.display = "flex";
    row6.style.alignItems = "center";
    row6.style.gap = "12px";

    const btn6 = document.createElement("button");
    btn6.type = "button";
    btn6.textContent = "Find Intensity-Efficient allocations";
    row6.appendChild(btn6);

    const diagWrap6 = document.createElement("label");
    diagWrap6.style.display = "inline-flex";
    diagWrap6.style.alignItems = "center";
    diagWrap6.style.gap = "6px";
    const diagChk6 = document.createElement("input");
    diagChk6.type = "checkbox";
    const diagLbl6 = document.createElement("span");
    diagLbl6.textContent = "Show diagnostics";
    diagWrap6.appendChild(diagChk6);
    diagWrap6.appendChild(diagLbl6);
    row6.appendChild(diagWrap6);

    wrap6.appendChild(row6);

    const out6 = document.createElement("div");
    out6.style.marginTop = "12px";
    wrap6.appendChild(out6);

    let lastStep6 = null;

    btn6.addEventListener("click", () => {
    out6.innerHTML = "";

    // Smoothly bring Step 5 into view.
    smoothScrollToPanel(wrap6);

      if (agents.some(a => !Array.isArray(a.finalOrdering))) {
        out6.textContent =
          "Intensity orderings are missing. Build preference-intensity orderings in Step 2 first.";
        return;
      }

      // Pareto base
      const uInv = agents.map(a =>
        inverseRankUtilitiesFromRanking(a.ranking, itemLabels)
      );
      const paretoSet = paretoEfficientAssignments(n, uInv);

      // Intensity info
      const pairMaps = agents.map(a => buildAgentPairScoreMap(a.finalOrdering));
      const rankMaps = agents.map(a => new Map(a.ranking.map((x, r) => [x, r])));

      // Dominance filter
      const dominated = new Array(paretoSet.length).fill(false);
      const dominatedBy = Array.from({ length: paretoSet.length }, () => []);

      for (let i = 0; i < paretoSet.length; i++) {
        for (let j = 0; j < paretoSet.length; j++) {
          if (i === j) continue;
          if (intensityDominates(
            paretoSet[i].perm,
            paretoSet[j].perm,
            pairMaps,
            rankMaps,
            itemLabels
          )) {
            dominated[i] = true;
            dominatedBy[i].push(j);
          }
        }
      }

      lastStep6 = { paretoSet, dominated, dominatedBy, itemLabels };

      const survivors = paretoSet
        .filter((_, i) => !dominated[i])
        .map(r => r.perm);

      if (!survivors.length) {
        out6.textContent = "No intensity-efficient allocation exists.";
        return;
      }

      const head = document.createElement("div");
      head.textContent = `Found ${survivors.length} intensity-efficient allocation(s):`;
      out6.appendChild(head);

      const ol = document.createElement("ol");
      ol.style.marginLeft = "18px";
      survivors
        .sort(lexTupleCompare)
        .forEach(p => {
          const li = document.createElement("li");
          li.textContent = `(${p.map(i => itemLabels[i]).join(", ")})`;
          ol.appendChild(li);
        });
      out6.appendChild(ol);

      if (diagChk6.checked) {
        renderStep6Diagnostics(out6, lastStep6);
      }
    });

    // Re-render diagnostics when toggled
    diagChk6.addEventListener("change", () => {
      out6.innerHTML = "";
      if (!lastStep6) return;

      const { paretoSet, dominated } = lastStep6;
      const survivors = paretoSet
        .filter((_, i) => !dominated[i])
        .map(r => r.perm);

      const head = document.createElement("div");
      head.textContent = `Found ${survivors.length} intensity-efficient allocation(s):`;
      out6.appendChild(head);

      const ol = document.createElement("ol");
      ol.style.marginLeft = "18px";
      survivors
        .sort(lexTupleCompare)
        .forEach(p => {
          const li = document.createElement("li");
          li.textContent = `(${p.map(i => itemLabels[i]).join(", ")})`;
          ol.appendChild(li);
        });
      out6.appendChild(ol);

      if (diagChk6.checked) renderStep6Diagnostics(out6, lastStep6);
    });

    mountEl.appendChild(wrap6);

    // ============================================================
    // STEP 6 — Extended Random Priority / Random Serial Dictatorship
    // ============================================================
    const wrap7 = document.createElement("div");
    wrap7.style.marginTop = "18px";

    const h2_7 = document.createElement("h2");
    h2_7.textContent = "Step 6: Run Extended Random Priority";
    wrap7.appendChild(h2_7);

    const info7 = document.createElement("div");
    info7.className = "muted";
    info7.style.marginTop = "6px";
    info7.textContent =
      "Draws one random priority order for the Random Priority stage and a second independent priority for intensity-improving pairwise swaps. The swap-adjusted allocation is returned only if it remains Pareto efficient.";
    wrap7.appendChild(info7);

    const btn7 = document.createElement("button");
    btn7.type = "button";
    btn7.textContent = "Run Extended Random Priority";
    btn7.style.marginTop = "8px";
    wrap7.appendChild(btn7);

    const out7 = document.createElement("div");
    out7.style.marginTop = "12px";
    wrap7.appendChild(out7);

    btn7.addEventListener("click", () => {
    out7.innerHTML = "";

    // Smoothly bring Step 6 into view.
    smoothScrollToPanel(wrap7);

      if (agents.some(a => !Array.isArray(a.finalOrdering))) {
        out7.textContent =
          "Intensity orderings are missing. Complete Step 2 first.";
        return;
      }

      const result = runExtendedRandomPriority(
        agents,
        itemLabels
      );

      renderExtendedRandomPriorityResult(
        out7,
        result,
        itemLabels
      );
    });

    mountEl.appendChild(wrap7);
  };

  // ============================================================
  // STEP 6 — Extended Random Priority helpers (Proposition 2)
  // ============================================================

  function randomPermutation(n) {
    const order = Array.from({ length: n }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = secureRandomIndex(i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }

  function secureRandomIndex(length) {
    if (!Number.isInteger(length) || length <= 0) {
      throw new Error("secureRandomIndex requires a positive integer.");
    }

    if (window.crypto?.getRandomValues) {
      const values = new Uint32Array(1);
      const limit = Math.floor(0x100000000 / length) * length;
      do {
        window.crypto.getRandomValues(values);
      } while (values[0] >= limit);
      return values[0] % length;
    }

    return Math.floor(Math.random() * length);
  }

  function serialDictatorshipAllocation(agents, itemLabels, priority) {
    const itemIndex = new Map(itemLabels.map((item, index) => [item, index]));
    const available = new Set(itemLabels);
    const allocation = new Array(agents.length);

    for (const agentIndex of priority) {
      const ranking = agents[agentIndex].ranking;
      const chosenItem = ranking.find(item => available.has(item));

      if (chosenItem === undefined) {
        throw new Error(
          `No available item found for Agent ${agentIndex + 1}.`
        );
      }

      allocation[agentIndex] = itemIndex.get(chosenItem);
      available.delete(chosenItem);
    }

    return allocation;
  }

  function canonicalIntensityValue(agent, betterOrWorse, otherItem, pairMap, rankMap) {
    if (betterOrWorse === otherItem) return 0;

    const direct = pairMap.get(`${betterOrWorse}|${otherItem}`);
    if (direct !== undefined) return direct;

    const reverse = pairMap.get(`${otherItem}|${betterOrWorse}`);
    if (reverse !== undefined) return -reverse;

    // A complete intensity ordering should make one of the two lookups
    // succeed. The ranking fallback keeps the function total while making
    // missing data unable to create a strict intensity-improving swap.
    const firstRank = rankMap.get(betterOrWorse);
    const secondRank = rankMap.get(otherItem);
    if (firstRank === undefined || secondRank === undefined) return 0;
    return firstRank < secondRank ? 0 : -0;
  }

  function isParetoEfficientPermutation(perm, n, agents, itemLabels) {
    const utilities = agents.map(agent =>
      inverseRankUtilitiesFromRanking(agent.ranking, itemLabels)
    );
    const paretoSet = paretoEfficientAssignments(n, utilities);
    const key = perm.join(",");
    return paretoSet.some(record => record.perm.join(",") === key);
  }

  function runExtendedRandomPriority(agents, itemLabels) {
    const n = agents.length;
    const priorityRP = randomPermutation(n);
    const rpAllocation = serialDictatorshipAllocation(
      agents,
      itemLabels,
      priorityRP
    );

    const priorityIntensity = randomPermutation(n);
    const candidate = rpAllocation.slice();
    const active = new Set(priorityIntensity);
    const pairMaps = agents.map(agent =>
      buildAgentPairScoreMap(agent.finalOrdering)
    );
    const rankMaps = agents.map(agent =>
      new Map(agent.ranking.map((item, rank) => [item, rank]))
    );
    const swaps = [];
    const exits = [];
    let searches = 0;

    while (active.size > 0) {
      const remainingPriority = priorityIntensity.filter(agent =>
        active.has(agent)
      );
      const firstAgent = remainingPriority[0];

      if (remainingPriority.length === 1) {
        exits.push({ agent: firstAgent, reason: "last remaining agent" });
        active.delete(firstAgent);
        continue;
      }

      const firstItemIndex = candidate[firstAgent];
      const firstItem = itemLabels[firstItemIndex];
      let partner = null;
      let comparison = null;

      // Proposition 2 permits searching without loss from the bottom up.
      for (let p = remainingPriority.length - 1; p >= 1; p--) {
        const otherAgent = remainingPriority[p];
        const otherItemIndex = candidate[otherAgent];
        const otherItem = itemLabels[otherItemIndex];
        searches += 1;

        const firstIntensity = canonicalIntensityValue(
          agents[firstAgent],
          otherItem,
          firstItem,
          pairMaps[firstAgent],
          rankMaps[firstAgent]
        );
        const otherIntensity = canonicalIntensityValue(
          agents[otherAgent],
          otherItem,
          firstItem,
          pairMaps[otherAgent],
          rankMaps[otherAgent]
        );

        if (
          firstIntensity > 0 &&
          firstIntensity > otherIntensity
        ) {
          partner = otherAgent;
          comparison = {
            preferredItem: otherItem,
            displacedItem: firstItem,
            firstIntensity,
            otherIntensity
          };
          break;
        }
      }

      if (partner !== null) {
        const firstOldItem = candidate[firstAgent];
        const partnerOldItem = candidate[partner];
        candidate[firstAgent] = partnerOldItem;
        candidate[partner] = firstOldItem;

        swaps.push({
          firstAgent,
          partner,
          firstOldItem,
          partnerOldItem,
          comparison
        });

        active.delete(firstAgent);
        active.delete(partner);
      } else {
        exits.push({
          agent: firstAgent,
          reason: "no intensity-improving partner"
        });
        active.delete(firstAgent);
      }
    }

    const candidateParetoEfficient = isParetoEfficientPermutation(
      candidate,
      n,
      agents,
      itemLabels
    );
    const returnedAllocation = candidateParetoEfficient
      ? candidate.slice()
      : rpAllocation.slice();

    return {
      priorityRP,
      priorityIntensity,
      rpAllocation,
      candidate,
      returnedAllocation,
      candidateParetoEfficient,
      usedCandidate: candidateParetoEfficient,
      swaps,
      exits,
      searches
    };
  }

  function renderExtendedRandomPriorityResult(container, result, itemLabels) {
    const formatPriority = priority =>
      priority.map(agent => `Agent ${agent + 1}`).join(" ≫ ");
    const formatAllocation = allocation =>
      `(${allocation.map(index => itemLabels[index]).join(", ")})`;

    const summary = document.createElement("div");
    summary.style.display = "grid";
    summary.style.gap = "6px";

    const rows = [
      ["Preference random priority order", formatPriority(result.priorityRP)],
      ["RP allocation x", formatAllocation(result.rpAllocation)],
      ["Intensity random priority order", formatPriority(result.priorityIntensity)],
      ["Swap-adjusted candidate y", formatAllocation(result.candidate)],
      ["Candidate Pareto efficient", result.candidateParetoEfficient ? "Yes" : "No"],
      ["Returned allocation", formatAllocation(result.returnedAllocation)],
      ["Searches", String(result.searches)]
    ];

    rows.forEach(([label, value]) => {
      const row = document.createElement("div");
      const strong = document.createElement("strong");
      strong.textContent = `${label}: `;
      row.appendChild(strong);
      row.appendChild(document.createTextNode(value));
      summary.appendChild(row);
    });

    const conclusion = document.createElement("div");
    conclusion.style.marginTop = "8px";
    conclusion.textContent = result.usedCandidate
      ? "The algorithm returns the swap-adjusted Pareto-efficient allocation."
      : "The swap-adjusted candidate is not Pareto efficient, so the algorithm returns the original RP allocation.";
    summary.appendChild(conclusion);

    container.appendChild(summary);

    const swapsHeading = document.createElement("h4");
    swapsHeading.textContent = "Intensity-improving swaps";
    swapsHeading.style.marginBottom = "6px";
    container.appendChild(swapsHeading);

    if (result.swaps.length === 0) {
      const none = document.createElement("div");
      none.className = "muted";
      none.textContent = "No swaps were made.";
      container.appendChild(none);
      return;
    }

    const list = document.createElement("ol");
    list.style.marginLeft = "18px";
    result.swaps.forEach(swap => {
      const li = document.createElement("li");
      const firstBefore = itemLabels[swap.firstOldItem];
      const partnerBefore = itemLabels[swap.partnerOldItem];
      li.textContent =
        `Agents ${swap.firstAgent + 1} and ${swap.partner + 1}: ` +
        `(${firstBefore}, ${partnerBefore}) → (${partnerBefore}, ${firstBefore}); ` +
        `${swap.comparison.firstIntensity} > ${swap.comparison.otherIntensity}.`;
      list.appendChild(li);
    });
    container.appendChild(list);
  }

  // ============================================================
  // STEP 5 — Diagnostics (with cycle decomposition)
  // ============================================================
  function renderStep6Diagnostics(container, data) {
    const { paretoSet, dominated, dominatedBy, itemLabels } = data;

    const box = document.createElement("div");
    box.style.marginTop = "10px";
    box.style.padding = "8px 10px";
    box.style.border = "1px dashed #ccc";
    box.style.borderRadius = "6px";

    const title = document.createElement("div");
    title.innerHTML = "<strong>Diagnostics:</strong> Dominated Pareto allocations, dominators, and cycle structure";
    box.appendChild(title);

    const fmt = p => `(${p.map(i => itemLabels[i]).join(", ")})`;

    const any = dominated.some(Boolean);
    if (!any) {
      const p = document.createElement("div");
      p.className = "muted";
      p.textContent = "No intensity-dominated Pareto allocations.";
      box.appendChild(p);
      container.appendChild(box);
      return;
    }

    const ul = document.createElement("ul");
    ul.style.marginLeft = "18px";

    for (let i = 0; i < paretoSet.length; i++) {
      if (!dominated[i]) continue;
      const li = document.createElement("li");
      li.style.marginBottom = "6px";

      const head = document.createElement("div");
      head.textContent = `${fmt(paretoSet[i].perm)} is intensity-dominated by:`;
      li.appendChild(head);

      const dl = document.createElement("ul");
      dl.style.marginLeft = "18px";

      dominatedBy[i].forEach(j => {
        const sub = document.createElement("li");
        const A = paretoSet[j].perm;
        sub.textContent = fmt(A);

        // Cycle decomposition (informational)
        const cycles = cyclesBetweenAllocations(A, paretoSet[i].perm, itemLabels);
        if (cycles.length > 0) {
          const cy = document.createElement("ul");
          cy.style.marginLeft = "18px";
          cycles.forEach(c => {
            const ci = document.createElement("li");
            ci.textContent = formatCycle(c);
            const badge = document.createElement("span");
            badge.style.marginLeft = "8px";
            badge.style.fontSize = "0.85em";
            badge.style.padding = "1px 6px";
            badge.style.borderRadius = "10px";
            badge.style.border = "1px solid #bbb";
            if (c.agents.length === 2) {
              badge.textContent = "swap (2-cycle)";
              badge.style.background = "#eef";
            } else {
              badge.textContent = `multi-agent cycle (len ${c.agents.length})`;
              badge.style.background = "#fee";
            }
            ci.appendChild(badge);
            cy.appendChild(ci);
          });
          sub.appendChild(cy);
        }
        dl.appendChild(sub);
      });

      li.appendChild(dl);
      ul.appendChild(li);
    }

    box.appendChild(ul);
    container.appendChild(box);
  }

  // ============================================================
  // Helpers
  // ============================================================
  function normalizeAgentsDataWithFinal(data) {
    if (!data || typeof data !== "object") {
      return { ok: false, message: "Invalid data passed to allocations panel." };
    }
    const n = Number(data.n);
    if (!Number.isInteger(n) || n <= 0) {
      return { ok: false, message: "Invalid N in data." };
    }
    if (!Array.isArray(data.agents) || !data.agents.length) {
      return { ok: false, message: "Missing agents." };
    }
    const agents = data.agents.map(a => ({
      agent: a.agent,
      ranking: Array.isArray(a.ranking) ? a.ranking.slice() : [],
      finalOrdering: Array.isArray(a.finalOrdering) ? a.finalOrdering.map(p => ({ pair: p.pair.slice() })) : undefined
    }));
    const itemLabels = agents[0]?.ranking?.slice() || [];
    if (itemLabels.length !== n) {
      return { ok: false, message: "Item labels mismatch N." };
    }
    return { ok: true, n, agents, itemLabels };
  }

  // Inverse-rank utilities N..1 for items in itemLabels
  function inverseRankUtilitiesFromRanking(ranking, itemLabels) {
    const N = ranking.length;
    const rIndex = new Map(ranking.map((x, r) => [x, r]));
    return itemLabels.map(x => N - rIndex.get(x));
  }

  // Integer Borda utilities (top=N-1, ..., bottom=0)
  function integerBordaUtilitiesFromRanking(ranking, itemLabels) {
    const N = ranking.length;
    const rIndex = new Map(ranking.map((x, r) => [x, r]));
    return itemLabels.map(x => (N - 1 - rIndex.get(x)));
  }

  // Map of ordered pair -> score; key is "k|l" where k ≻ l for that agent
  function buildAgentPairScoreMap(finalOrdering) {
    const totalPairs = finalOrdering.length; // equals N*(N-1)/2
    const m = new Map();
    for (let idx = 0; idx < finalOrdering.length; idx++) {
      const [k, l] = finalOrdering[idx].pair;
      m.set(`${k}|${l}`, totalPairs - idx);
    }
    return m;
  }

  // Pareto front over all permutations for utilities u (N x N), return [{perm, util}]
  function paretoEfficientAssignments(N, u) {
    const perms = permutations(N);
    const res = [];
    perms.forEach(p => {
      const util = p.map((col, a) => u[a][col]);
      // if any existing dominates util -> skip
      if (res.some(r => dominates(r.util, util))) return;
      // remove any existing that are dominated by util
      for (let i = res.length - 1; i >= 0; i--) {
        if (dominates(util, res[i].util)) res.splice(i, 1);
      }
      res.push({ perm: p, util });
    });
    return res;
  }

  // Pareto dominance: x dominates y iff ∀i x[i]>=y[i] and ∃i x[i]>y[i]
  function dominates(x, y) {
    let gt = false;
    for (let i = 0; i < x.length; i++) {
      if (x[i] < y[i]) return false;
      if (x[i] > y[i]) gt = true;
    }
    return gt;
  }

  // Intensity-dominance rule:
  // B intensity-dominates A if:
  //  - For every relevant two-agent swap (i,j) where A and B assign the same two items swapped,
  //    and both agents agree which item is better (common k),
  //    B gives k to the agent with weakly higher intensity for (k|l);
  //  - Strict in at least one relevant pair.
  function intensityDominates(permA, permB, pairScoreMaps, rankMaps, itemLabels) {
    const N = permA.length;
    const A = permA.map(i => itemLabels[i]);
    const B = permB.map(i => itemLabels[i]);

    let anyRelevant = false;
    let strictSome = false;

    for (let i = 0; i < N; i++) {
      for (let j = i + 1; j < N; j++) {
        // same two items, swapped?
        if (!(B[i] === A[j] && B[j] === A[i])) continue;

        // agreement on which is better between A[i] and A[j]
        const riAi = rankMaps[i].get(A[i]);
        const riAj = rankMaps[i].get(A[j]);
        const rjAi = rankMaps[j].get(A[i]);
        const rjAj = rankMaps[j].get(A[j]);

        const iPrefersAi = riAi < riAj;
        const jPrefersAi = rjAi < rjAj;
        if (iPrefersAi !== jPrefersAi) continue; // not relevant

        anyRelevant = true;

        const k = iPrefersAi ? A[i] : A[j]; // commonly preferred
        const l = iPrefersAi ? A[j] : A[i];

        const si = pairScoreMaps[i].get(`${k}|${l}`) || 0;
        const sj = pairScoreMaps[j].get(`${k}|${l}`) || 0;

        // In B, who receives k?
        const receiverIsI = (B[i] === k);

        // weakly higher in every relevant pair
        if (receiverIsI) {
          if (si < sj) return false;     // violates weak condition
          if (si > sj) strictSome = true;
        } else {
          if (sj < si) return false;
          if (sj > si) strictSome = true;
        }
      }
    }

    return anyRelevant && strictSome;
  }

  // Cycle decomposition (agent-side) between two allocations
  function cyclesBetweenAllocations(permA, permB, itemLabels) {
    const N = permA.length;
    const A = permA.map(i => itemLabels[i]);
    const B = permB.map(i => itemLabels[i]);

    const ownerB = new Map(B.map((x, i) => [x, i]));
    const seen = new Array(N).fill(false);
    const cycles = [];

    for (let i = 0; i < N; i++) {
      if (seen[i] || A[i] === B[i]) continue;
      const agents = [], items = [];
      let j = i;
      while (!seen[j]) {
        seen[j] = true;
        agents.push(j);
        items.push(A[j]);
        j = ownerB.get(A[j]);
      }
      if (agents.length > 1) cycles.push({ agents, items });
    }
    return cycles;
  }

  function formatCycle(cyc) {
    const a = "(" + cyc.agents.map(x => x + 1).join(" → ") + " → " + (cyc.agents[0] + 1) + ")";
    const i = "(" + cyc.items.join(" → ") + " → " + cyc.items[0] + ")";
    return `Agents ${a} | Items ${i}`;
  }

  // Enumerate and keep all maximizers for integer utilities
  function maxTotalAllocationsInteger(N, u) {
    const perms = permutations(N);
    let maxTotal = -Infinity;
    const maximizers = [];
    perms.forEach(p => {
      let sum = 0;
      for (let a = 0; a < N; a++) sum += u[a][p[a]];
      if (sum > maxTotal) {
        maxTotal = sum;
        maximizers.length = 0;
        maximizers.push(p.slice());
      } else if (sum === maxTotal) {
        maximizers.push(p.slice());
      }
    });
    return { maxTotal, maximizers };
  }

  // Utilities
  function permutations(n) {
    const a = Array.from({ length: n }, (_, i) => i);
    const res = [];
    (function gen(i) {
      if (i === n) return res.push(a.slice());
      for (let j = i; j < n; j++) {
        [a[i], a[j]] = [a[j], a[i]];
        gen(i + 1);
        [a[i], a[j]] = [a[j], a[i]];
      }
    })(0);
    return res;
  }

  function lexTupleCompare(A, B) {
    for (let i = 0; i < A.length; i++) {
      if (A[i] !== B[i]) return A[i] - B[i];
    }
    return 0;
  }
})();
