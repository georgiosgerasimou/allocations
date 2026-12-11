// app.js
document.addEventListener("DOMContentLoaded", () => {
  // --- DOM roots ---
  const form = document.getElementById("itemForm");
  const response = document.getElementById("response");
  const rankUI = document.getElementById("rankUI");
  const step2 = document.getElementById("step2");
  const resultsElicit = document.getElementById("resultsElicit");

  // --- In-memory caches ---
  let lastSubmittedRankings = null;     // { n, rankings:[{agent, ranking:[...]}], submittedAt }
  let currentItemLabels = [];           // captured after label entry
  let lastFinalOrder = null;            // completed Step-2 intensity profile


  // ============================================================
  // STEP 1 — N input → label entry → ranking UI
  // ============================================================
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    event.stopPropagation();

    const nInput = document.getElementById("itemNumber");
    const n = Number(nInput?.value);
    if (!Number.isInteger(n) || n < 3 || n > 6) {
      alert("Please enter an integer between 3 and 6.");
      return;
    }

    response.textContent = "Number of items submitted: " + n;

    // Clear only dynamic areas
    step2.innerHTML = "";
    resultsElicit.innerHTML = "";

    try {
      renderLabelEntryPanel(n);
    } catch (e) {
      console.error("[Step 1] Failed to render label entry:", e);
      alert("Could not show the label entry panel. See console for details.");
    }
  });

  function renderLabelEntryPanel(n) {
    let mount = document.getElementById("rankUI");
    if (!mount) {
      mount = document.createElement("div");
      mount.id = "rankUI";
      form.insertAdjacentElement("afterend", mount);
    }
    mount.innerHTML = "";

    const panel = document.createElement("div");
    panel.className = "label-panel";
    panel.style.border = "1px solid #ddd";
    panel.style.borderRadius = "8px";
    panel.style.padding = "12px";
    panel.style.marginTop = "12px";
    panel.style.marginBottom = "12px";

    const h = document.createElement("h2");
    h.textContent = `Provide item labels (N = ${n})`;
    h.style.marginTop = "0";
    panel.appendChild(h);

    const p = document.createElement("p");
    p.className = "muted";
    p.textContent = `Enter ${n} labels (non-empty and distinct). These labels will be used throughout the app.`;
    panel.appendChild(p);

    const inputsWrap = document.createElement("div");
    inputsWrap.style.display = "grid";
    inputsWrap.style.gridTemplateColumns = "repeat(auto-fit, minmax(220px, 1fr))";
    inputsWrap.style.gap = "8px";

    const labelInputs = [];
    for (let i = 0; i < n; i++) {
      const d = document.createElement("div");

      const lab = document.createElement("label");
      lab.textContent = `Label ${i + 1}:`;
      lab.style.display = "block";
      lab.style.fontSize = "0.9rem";
      lab.style.marginBottom = "2px";

      const inp = document.createElement("input");
      inp.type = "text";
      inp.placeholder = `Enter label #${i + 1}`;
      inp.style.width = "40%";
      inp.maxLength = 30;

      d.appendChild(lab);
      d.appendChild(inp);
      inputsWrap.appendChild(d);
      labelInputs.push(inp);
    }
    panel.appendChild(inputsWrap);

    const controls = document.createElement("div");
    controls.style.marginTop = "10px";
    controls.style.display = "flex";
    controls.style.gap = "8px";
    controls.style.flexWrap = "wrap";

    const useBtn = document.createElement("button");
    useBtn.type = "button";
    useBtn.textContent = "Use These Labels";
    useBtn.addEventListener("click", () => {
      const labels = labelInputs.map(x => x.value.trim());

      if (labels.some(x => x.length === 0)) {
        alert("Please fill all labels (no empty labels).");
        return;
      }
      const lower = labels.map(x => x.toLowerCase());
      const uniq = new Set(lower);
      if (uniq.size !== labels.length) {
        alert("Please ensure all labels are distinct (case-insensitive).");
        return;
      }

      currentItemLabels = labels.slice();
      buildStep1RankingUI(n, currentItemLabels);

      requestAnimationFrame(() => {
        const agentsEl = document.querySelector(".agents");
        (agentsEl || panel).scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = "Clear";
    cancelBtn.addEventListener("click", () => {
      labelInputs.forEach(inp => (inp.value = ""));
    });

    controls.appendChild(useBtn);
    controls.appendChild(cancelBtn);
    panel.appendChild(controls);

    mount.appendChild(panel);

    requestAnimationFrame(() => {
      panel.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function randomIndex(length) {
    if (!Number.isInteger(length) || length <= 0) {
      throw new Error("randomIndex requires a positive integer.");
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

  function shuffledCopy(values) {
    const shuffled = values.slice();
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = randomIndex(i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  function buildStep1RankingUI(n, labels) {
    const existingAgents = rankUI.querySelector(".agents");
    if (existingAgents) existingAgents.remove();
    const existingControls = rankUI.querySelector(".controls");
    if (existingControls) existingControls.remove();

    const agentsContainer = document.createElement("div");
    agentsContainer.className = "agents";

    for (let a = 1; a <= n; a++) {
      const agentCol = createAgentColumn(a, n, labels);
      agentsContainer.appendChild(agentCol);
      syncAgent(agentCol);
    }

    const controls = document.createElement("div");
    controls.className = "controls";

    const submitBtn = document.createElement("button");
    submitBtn.type = "button";
    submitBtn.textContent = "Submit Rankings";
    submitBtn.addEventListener("click", () => {
      const payload = readAllRankings(agentsContainer);
      if (!payload.ok) {
        alert(payload.message);
        return;
      }
      const submission = { n, rankings: payload.rankings, submittedAt: new Date().toISOString() };
      lastSubmittedRankings = submission;
      try {
        localStorage.setItem("allocation_last_submission", JSON.stringify(submission));
      } catch (e) {
        console.warn("Could not persist rankings:", e);
      }
      // resultsElicit.innerHTML = `<span class="muted">Rankings submitted at ${formatTimestamp(submission.submittedAt)}.</span>`;
      renderStep2Comparisons(submission);

      // Move the user directly to Step 2 after the ranking profile
      // has been submitted and the intensity-elicitation UI rendered.
      requestAnimationFrame(() => {
        step2.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      });
    });

    // "Show rankings" button
    const showBtn = document.createElement("button");
    showBtn.type = "button";
    showBtn.textContent = "Show Rankings";
    showBtn.addEventListener("click", () => {
      let toShow = lastSubmittedRankings;
      if (!toShow) {
        try {
          const raw = localStorage.getItem("allocation_last_submission");
          if (raw) toShow = JSON.parse(raw);
        } catch (e) {
          console.warn("Could not read rankings:", e);
        }
      }
      if (!toShow) {
        resultsElicit.innerHTML = `<span class="muted">No submitted rankings yet. Please click "Submit Rankings" first.</span>`;
        return;
      }
      const pre = document.createElement("pre");
      pre.textContent = JSON.stringify(toShow, null, 2);
      resultsElicit.innerHTML = "<h3>Last Submitted Rankings</h3>";
      resultsElicit.appendChild(pre);
    });

    const randomPreferencesBtn = document.createElement("button");
    randomPreferencesBtn.type = "button";
    randomPreferencesBtn.textContent = "Randomize all agents' preferences";
    randomPreferencesBtn.addEventListener("click", () => {
      const agentColumns = Array.from(
        agentsContainer.querySelectorAll(".agent")
      );

      agentColumns.forEach(column => {
        const selects = Array.from(column.querySelectorAll("select"));
        const randomRanking = shuffledCopy(labels);
        selects.forEach((select, index) => {
          select.value = randomRanking[index];
        });
        syncAgent(column);
      });

      lastSubmittedRankings = null;
      lastFinalOrder = null;
      step2.innerHTML = "";
      delete step2.dataset.intensityComplete;

      const allocationMount = document.getElementById("step3Pareto");
      if (allocationMount) allocationMount.innerHTML = "";

      // resultsElicit.innerHTML =
      //   '<span class="muted">Random preference rankings generated. Click "Submit Rankings" to continue.</span>';
    });

    const resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.textContent = "Reset all agents' preferences";
    resetBtn.addEventListener("click", () => {
      const agentColumns = Array.from(
        agentsContainer.querySelectorAll(".agent")
      );

      agentColumns.forEach(column => {
        const selects = Array.from(column.querySelectorAll("select"));
        selects.forEach(select => { select.value = ""; });
        syncAgent(column);
      });

      lastSubmittedRankings = null;
      lastFinalOrder = null;
      step2.innerHTML = "";
      delete step2.dataset.intensityComplete;

      try {
        localStorage.removeItem("allocation_last_submission");
        localStorage.removeItem("allocation_last_final_order");
      } catch (error) {
        console.warn("Could not clear stored rankings:", error);
      }

      const allocationMount = document.getElementById("step3Pareto");
      if (allocationMount) allocationMount.innerHTML = "";

      resultsElicit.innerHTML =
        '<span class="muted">Preference rankings cleared.</span>';
    });

    controls.appendChild(submitBtn);
    controls.appendChild(randomPreferencesBtn);
    // Hide "Show Rankings" button
    // controls.appendChild(showBtn);
    controls.appendChild(resetBtn);

    rankUI.appendChild(agentsContainer);
    rankUI.appendChild(controls);
  }

  // ============================================================
  // STEP 2 — SEQUENTIAL MAXIMAL-PAIR INTENSITY ELICITATION
  // ============================================================

  /**
   * For ranking a1 > ... > an, represent pair (ai, aj) by indices
   * i < j.
   *
   * Proposition-1 partial order:
   *
   *   (ai, aj) weakly dominates (ak, al)
   *   iff i <= k and j >= l.
   *
   * Strict dominance requires at least one strict inequality.
   */

  function createAllIntensityPairs(ranking) {
    const pairs = [];

    for (let i = 0; i < ranking.length - 1; i++) {
      for (let j = i + 1; j < ranking.length; j++) {
        pairs.push({
          id: `${i}-${j}`,
          i,
          j,
          pair: [ranking[i], ranking[j]]
        });
      }
    }

    return pairs;
  }

  function pairStrictlyDominates(candidate, other) {
    return (
      candidate.i <= other.i &&
      candidate.j >= other.j &&
      (candidate.i < other.i || candidate.j > other.j)
    );
  }

  /**
   * A remaining pair is maximal if no other remaining pair strictly
   * dominates it under the Proposition-1 partial order.
   */
  function computeMaximalRemainingPairs(remainingPairs) {
    return remainingPairs.filter(pair =>
      !remainingPairs.some(other =>
        other.id !== pair.id &&
        pairStrictlyDominates(other, pair)
      )
    );
  }

  function removePairById(pairs, pairId) {
    const index = pairs.findIndex(pair => pair.id === pairId);

    if (index < 0) {
      throw new Error(`Could not find remaining pair ${pairId}.`);
    }

    return pairs.splice(index, 1)[0];
  }

  function formatIntensityPair(pair) {
    return `(${pair.pair[0]}, ${pair.pair[1]})`;
  }

  function createAgentElicitationState(agent, ranking) {
    return {
      agent,
      ranking: ranking.slice(),
      remainingPairs: createAllIntensityPairs(ranking),
      finalOrdering: [],
      currentMaximalPairs: [],
      complete: false,
      questionNumber: 0,
      automaticPlacements: 0,
      card: null,
      statusEl: null,
      orderingEl: null,
      questionEl: null
    };
  }

  /**
   * Automatically place every successive uniquely maximal pair.
   *
   * Stop when:
   *   1. no pairs remain, or
   *   2. several maximal pairs remain and the user must choose.
   */
  function advanceAgentAutomatically(state) {
    while (state.remainingPairs.length > 0) {
      const maximalPairs =
        computeMaximalRemainingPairs(state.remainingPairs);

      if (maximalPairs.length === 0) {
        throw new Error(
          `No maximal pair found for Agent ${state.agent}.`
        );
      }

      state.currentMaximalPairs = maximalPairs;

      if (maximalPairs.length > 1) {
        return;
      }

      const selected = removePairById(
        state.remainingPairs,
        maximalPairs[0].id
      );

      state.finalOrdering.push({
        pair: selected.pair.slice()
      });

      state.automaticPlacements += 1;
    }

    state.currentMaximalPairs = [];
    state.complete = true;
  }

  function completeAgentRandomly(state) {
    while (state.remainingPairs.length > 0) {
      const maximalPairs =
        computeMaximalRemainingPairs(state.remainingPairs);

      if (maximalPairs.length === 0) {
        throw new Error(
          `No maximal intensity pair found for Agent ${state.agent}.`
        );
      }

      const selected = maximalPairs.length === 1
        ? maximalPairs[0]
        : maximalPairs[randomIndex(maximalPairs.length)];

      const removed = removePairById(
        state.remainingPairs,
        selected.id
      );
      state.finalOrdering.push({ pair: removed.pair.slice() });
    }

    state.currentMaximalPairs = [];
    state.complete = true;
  }

  function resetAgentIntensityState(state) {
    state.remainingPairs = createAllIntensityPairs(state.ranking);
    state.finalOrdering = [];
    state.currentMaximalPairs = [];
    state.complete = false;
    state.questionNumber = 0;
    state.automaticPlacements = 0;
    advanceAgentAutomatically(state);
  }

  function clearCompletedIntensityResults() {
    lastFinalOrder = null;
    delete step2.dataset.intensityComplete;

    try {
      localStorage.removeItem("allocation_last_final_order");
    } catch (error) {
      console.warn("Could not clear stored intensity orderings:", error);
    }

    step2.querySelector(".final-order-heading")?.remove();
    step2.querySelector(".final-grid")?.remove();
    step2.querySelector(".allocation-mount-error")?.remove();
    step2.querySelector(".intensity-reset-message")?.remove();

    const allocationMount = document.getElementById("step3Pareto");
    if (allocationMount) allocationMount.innerHTML = "";
  }

  function renderPlacedOrdering(state) {
    state.orderingEl.innerHTML = "";

    const headerRow = document.createElement("div");
    headerRow.className = "pair-line intensity-ordering-header";
    headerRow.style.alignItems = "baseline";
    headerRow.style.marginBottom = "6px";

    const title = document.createElement("h4");
    title.textContent = "Intensity ordering so far";
    title.style.margin = "0";

    const scoreTitle = document.createElement("h4");
    scoreTitle.textContent = "Intensity score";
    scoreTitle.style.margin = "0";
    scoreTitle.style.textAlign = "right";
    scoreTitle.style.whiteSpace = "nowrap";

    headerRow.appendChild(title);
    headerRow.appendChild(scoreTitle);
    state.orderingEl.appendChild(headerRow);

    const totalPairs =
      (state.ranking.length * (state.ranking.length - 1)) / 2;

    if (state.finalOrdering.length === 0) {
      const empty = document.createElement("div");
      empty.className = "muted";
      empty.textContent = "No pair has yet been placed.";
      state.orderingEl.appendChild(empty);
      return;
    }

    const list = document.createElement("ol");
    list.className = "plain-list";

    state.finalOrdering.forEach((entry, index) => {
      const li = document.createElement("li");

      const row = document.createElement("div");
      row.className = "pair-line";

      const pairLabel = document.createElement("span");
      pairLabel.textContent =
        `(${entry.pair[0]}, ${entry.pair[1]})`;

      const score = document.createElement("span");
      score.className = "score";
      score.textContent = String(totalPairs - index);

      row.appendChild(pairLabel);
      row.appendChild(score);
      li.appendChild(row);
      list.appendChild(li);
    });

    state.orderingEl.appendChild(list);
  }

  function renderAgentElicitationState(state, allStates) {
    renderPlacedOrdering(state);
    state.questionEl.innerHTML = "";

    const placed = state.finalOrdering.length;
    const total =
      (state.ranking.length * (state.ranking.length - 1)) / 2;

    state.statusEl.textContent =
      `${placed} of ${total} intensity pairs placed.`;

    if (state.complete) {
      const complete = document.createElement("div");
      complete.className = "muted";
      complete.textContent =
        "This agent's intensity ordering is complete.";
      state.questionEl.appendChild(complete);

      completeStep2IfReady(allStates);
      return;
    }

    const maximalPairs = state.currentMaximalPairs;

    if (maximalPairs.length <= 1) {
      throw new Error(
        `Agent ${state.agent} stopped without a genuine choice.`
      );
    }

    state.questionNumber += 1;

    const prompt = document.createElement("div");
    prompt.className = "span-header";
    prompt.textContent =
      "From the remaining pairs, select the one where intensity of preference is strongest:";
    state.questionEl.appendChild(prompt);

    const explanation = document.createElement("div");
    explanation.className = "muted";
    explanation.textContent =
      "Only currently maximal pairs are shown.\n" + "The selected pair receives the next available position in the agent's intensity ordering.";
    explanation.style.whiteSpace = "pre-line";
    state.questionEl.appendChild(explanation);

    const select = document.createElement("select");
    select.id =
      `agent${state.agent}_intensity_choice_${state.questionNumber}`;
    select.name = select.id;

    const emptyOption = document.createElement("option");
    emptyOption.value = "";
    emptyOption.textContent = "— Select pair where intensity of preference is strongest —";
    select.appendChild(emptyOption);

    maximalPairs.forEach(pair => {
      const option = document.createElement("option");
      option.value = pair.id;
      option.textContent = formatIntensityPair(pair);
      select.appendChild(option);
    });

    const confirmButton = document.createElement("button");
    confirmButton.type = "button";
    confirmButton.textContent = "Confirm selection";
    confirmButton.style.marginLeft = "8px";

    confirmButton.addEventListener("click", () => {
      if (!select.value) {
        alert(
          `Please select the strongest remaining pair for Agent ${state.agent}.`
        );
        return;
      }

      const isCurrentlyMaximal =
        state.currentMaximalPairs.some(
          pair => pair.id === select.value
        );

      if (!isCurrentlyMaximal) {
        alert(
          "That pair is no longer available. Please select again."
        );
        renderAgentElicitationState(state, allStates);
        return;
      }

      const selected = removePairById(
        state.remainingPairs,
        select.value
      );

      state.finalOrdering.push({
        pair: selected.pair.slice()
      });

      advanceAgentAutomatically(state);
      renderAgentElicitationState(state, allStates);
    });

    const controlRow = document.createElement("div");
    controlRow.style.marginTop = "8px";
    controlRow.appendChild(select);
    controlRow.appendChild(confirmButton);

    state.questionEl.appendChild(controlRow);

    const candidates = document.createElement("div");
    candidates.className = "muted";
    candidates.style.marginTop = "8px";
    candidates.textContent =
      "Current maximal set: " +
      maximalPairs.map(formatIntensityPair).join(", ");
    state.questionEl.appendChild(candidates);
  }

  function renderStep2Comparisons(submission) {
    const { n, rankings } = submission;

    step2.innerHTML = "";
    delete step2.dataset.intensityComplete;

    const oldAllocationMount =
      document.getElementById("step3Pareto");

    if (oldAllocationMount) {
      oldAllocationMount.innerHTML = "";
    }

    const heading = document.createElement("h2");
    heading.textContent =
      "Step 2: Sequential elicitation of preference intensities";
    step2.appendChild(heading);

    const introduction = document.createElement("p");
    introduction.className = "muted";
    introduction.textContent =
      "For each agent, uniquely maximal pairs are placed automatically. When several maximal pairs remain, select the strongest one.";
    step2.appendChild(introduction);

    const formsContainer = document.createElement("div");
    formsContainer.className = "comparison-forms";
    step2.appendChild(formsContainer);

    const states = rankings.map(({ agent, ranking }) =>
      createAgentElicitationState(agent, ranking)
    );

    states.forEach(state => {
      const card = document.createElement("section");
      card.className = "comparison-form";
      card.dataset.agent = String(state.agent);

      const title = document.createElement("h3");
      title.textContent = `Agent ${state.agent}`;
      card.appendChild(title);

      const agentControls = document.createElement("div");
      agentControls.className = "agent-intensity-controls";
      agentControls.style.display = "flex";
      agentControls.style.gap = "8px";
      agentControls.style.flexWrap = "wrap";
      agentControls.style.marginTop = "12px";

      const randomizeAgentBtn = document.createElement("button");
      randomizeAgentBtn.type = "button";
      randomizeAgentBtn.textContent = "Randomize this agent's intensities";
      randomizeAgentBtn.addEventListener("click", () => {
        clearCompletedIntensityResults();
        state.remainingPairs = createAllIntensityPairs(state.ranking);
        state.finalOrdering = [];
        state.currentMaximalPairs = [];
        state.complete = false;
        state.questionNumber = 0;
        state.automaticPlacements = 0;
        completeAgentRandomly(state);
        renderAgentElicitationState(state, states);
        completeStep2IfReady(states);
      });

      const resetAgentBtn = document.createElement("button");
      resetAgentBtn.type = "button";
      resetAgentBtn.textContent = "Reset this agent's intensities";
      resetAgentBtn.addEventListener("click", () => {
        clearCompletedIntensityResults();
        resetAgentIntensityState(state);
        renderAgentElicitationState(state, states);

        card.querySelector(".agent-reset-message")?.remove();
        const message = document.createElement("div");
        message.className = "muted agent-reset-message";
        message.style.marginTop = "6px";
        message.textContent =
          `Preference-intensity elicitation restarted for Agent ${state.agent}.`;
        agentControls.insertAdjacentElement("afterend", message);
      });

      agentControls.appendChild(randomizeAgentBtn);
      agentControls.appendChild(resetAgentBtn);

      const rankingText = document.createElement("div");
      rankingText.className = "muted";
      rankingText.textContent =
        "Preference ranking: " + state.ranking.join(" > ");
      card.appendChild(rankingText);

      const status = document.createElement("div");
      status.style.marginTop = "8px";
      card.appendChild(status);

      const question = document.createElement("div");
      question.style.marginTop = "10px";
      card.appendChild(question);

      const ordering = document.createElement("div");
      ordering.style.marginTop = "12px";
      card.appendChild(ordering);

      // Per-agent intensity controls belong at the end of the
      // agent's intensity box, after the current ordering display.
      card.appendChild(agentControls);

      state.card = card;
      state.statusEl = status;
      state.questionEl = question;
      state.orderingEl = ordering;

      formsContainer.appendChild(card);
    });

    const intensityControls = document.createElement("div");
    intensityControls.className = "step2-controls";
    intensityControls.style.marginTop = "12px";

    const randomIntensityBtn = document.createElement("button");
    randomIntensityBtn.type = "button";
    randomIntensityBtn.textContent = "Randomize all agents' preference intensities";
    randomIntensityBtn.addEventListener("click", () => {
      clearCompletedIntensityResults();

      states.forEach(state => {
        state.remainingPairs = createAllIntensityPairs(state.ranking);
        state.finalOrdering = [];
        state.currentMaximalPairs = [];
        state.complete = false;
        state.questionNumber = 0;
        state.automaticPlacements = 0;
        completeAgentRandomly(state);
      });

      states.forEach(state => {
        renderAgentElicitationState(state, states);
      });
      completeStep2IfReady(states);
    });

    const resetIntensityBtn = document.createElement("button");
    resetIntensityBtn.type = "button";
    resetIntensityBtn.textContent = "Reset all agents' preference intensities";
    resetIntensityBtn.addEventListener("click", () => {
      clearCompletedIntensityResults();
      states.forEach(resetAgentIntensityState);
      states.forEach(state => {
        renderAgentElicitationState(state, states);
      });

      const message = document.createElement("div");
      message.className = "muted intensity-reset-message";
      message.style.marginTop = "8px";
      message.textContent =
        "Preference-intensity elicitation restarted for every agent.";
      intensityControls.insertAdjacentElement("afterend", message);
    });

    intensityControls.appendChild(randomIntensityBtn);
    intensityControls.appendChild(resetIntensityBtn);
    step2.appendChild(intensityControls);

    states.forEach(state => {
      advanceAgentAutomatically(state);
      renderAgentElicitationState(state, states);
    });

    // Keep an explicit reference for debugging if needed.
    step2._intensityStates = states;

    // If n is very small and all states completed automatically,
    // ensure finalisation is still attempted.
    completeStep2IfReady(states);
  }

  function completeStep2IfReady(states) {
    if (!states.length || !states.every(state => state.complete)) {
      return false;
    }

    const finalOrder = {
      n: states[0].ranking.length,
      agents: states
        .slice()
        .sort((a, b) => a.agent - b.agent)
        .map(state => ({
          agent: state.agent,
          ranking: state.ranking.slice(),
          finalOrdering: state.finalOrdering.map(entry => ({
            pair: entry.pair.slice()
          }))
        }))
    };

    lastFinalOrder = finalOrder;

    try {
      localStorage.setItem(
        "allocation_last_final_order",
        JSON.stringify(finalOrder)
      );
    } catch (error) {
      console.warn("Could not persist final intensity orderings:", error);
    }

    try {

      if (!step2.querySelector(".final-order-heading")) {
        renderCompletedIntensitySummary(finalOrder);
      }

      mountAllocationSteps(finalOrder);
      step2.dataset.intensityComplete = "true";
      return true;
    } catch (error) {
      // Do not mark completion if the handoff fails. This permits a retry.
      delete step2.dataset.intensityComplete;
      console.error("[Step 2] Could not open allocation steps:", error);

      let errorBox = step2.querySelector(".allocation-mount-error");
      if (!errorBox) {
        errorBox = document.createElement("div");
        errorBox.className = "allocation-mount-error";
        errorBox.style.color = "#a33";
        errorBox.style.marginTop = "12px";
        step2.appendChild(errorBox);
      }
      errorBox.textContent =
        `Intensity orderings are complete, but the allocation stage could not be opened: ${error.message}`;
      return false;
    }
  }

  function renderCompletedIntensitySummary(finalOrder) {
    const existing = step2.querySelector(".final-grid");
    if (existing) {
      existing.remove();
    }

    const heading = document.createElement("h2");
    heading.className = "final-order-heading";
    heading.textContent = "Completed intensity orderings";
    step2.appendChild(heading);

    const grid = document.createElement("div");
    grid.className =
      `final-grid columns-${Math.max(
        1,
        Math.min(6, finalOrder.agents.length)
      )}`;

    finalOrder.agents.forEach(agentData => {
      const card = document.createElement("div");
      card.className = "agent-card";

      const title = document.createElement("h3");
      title.textContent = `Agent ${agentData.agent}`;
      title.style.textAlign = "center";
      card.appendChild(title);

      const columns = document.createElement("div");
      columns.className = "two-col";

      const rankingBox = document.createElement("div");
      rankingBox.className = "list-box";

      const rankingHeaderRow = document.createElement("div");
      rankingHeaderRow.className = "pair-line ranking-order-header";
      rankingHeaderRow.style.alignItems = "baseline";
      rankingHeaderRow.style.marginBottom = "6px";

      const rankingTitle = document.createElement("h4");
      rankingTitle.textContent = "Preference order";
      rankingTitle.style.margin = "0";

      const bordaScoreTitle = document.createElement("h4");
      bordaScoreTitle.textContent = "Borda score";
      bordaScoreTitle.style.margin = "0";
      bordaScoreTitle.style.textAlign = "right";
      bordaScoreTitle.style.whiteSpace = "nowrap";

      rankingHeaderRow.appendChild(rankingTitle);
      rankingHeaderRow.appendChild(bordaScoreTitle);
      rankingBox.appendChild(rankingHeaderRow);

      const preferenceList = document.createElement("ul");
      preferenceList.className = "plain-list";

      agentData.ranking.forEach((item, index) => {
        const li = document.createElement("li");
        const row = document.createElement("div");
        row.className = "pair-line";

        const itemLabel = document.createElement("span");
        itemLabel.textContent = item;

        const score = document.createElement("span");
        score.className = "score";
        score.textContent =
          String(agentData.ranking.length - index);

        row.appendChild(itemLabel);
        row.appendChild(score);
        li.appendChild(row);
        preferenceList.appendChild(li);
      });

      rankingBox.appendChild(preferenceList);

      const intensityBox = document.createElement("div");
      intensityBox.className = "list-box";

      const intensityHeaderRow = document.createElement("div");
      intensityHeaderRow.className = "pair-line intensity-order-header";
      intensityHeaderRow.style.alignItems = "baseline";
      intensityHeaderRow.style.marginBottom = "6px";

      const intensityTitle = document.createElement("h4");
      intensityTitle.textContent = "Intensity order";
      intensityTitle.style.margin = "0";

      const intensityScoreTitle = document.createElement("h4");
      intensityScoreTitle.textContent = "Intensity score";
      intensityScoreTitle.style.margin = "0";
      intensityScoreTitle.style.textAlign = "right";
      intensityScoreTitle.style.whiteSpace = "nowrap";

      intensityHeaderRow.appendChild(intensityTitle);
      intensityHeaderRow.appendChild(intensityScoreTitle);
      intensityBox.appendChild(intensityHeaderRow);

      const intensityList = document.createElement("ul");
      intensityList.className = "plain-list";

      const totalPairs =
        (agentData.ranking.length *
          (agentData.ranking.length - 1)) / 2;

      agentData.finalOrdering.forEach((entry, index) => {
        const li = document.createElement("li");
        const row = document.createElement("div");
        row.className = "pair-line";

        const pairLabel = document.createElement("span");
        pairLabel.textContent =
          `(${entry.pair[0]}, ${entry.pair[1]})`;

        const score = document.createElement("span");
        score.className = "score";
        score.textContent = String(totalPairs - index);

        row.appendChild(pairLabel);
        row.appendChild(score);
        li.appendChild(row);
        intensityList.appendChild(li);
      });

      intensityBox.appendChild(intensityList);

      columns.appendChild(rankingBox);
      columns.appendChild(intensityBox);
      card.appendChild(columns);
      grid.appendChild(card);
    });

    step2.appendChild(grid);
  }

  function mountAllocationSteps(finalOrder) {
    let mount = document.getElementById("step3Pareto");

    if (!mount) {
      mount = document.createElement("div");
      mount.id = "step3Pareto";
      step2.insertAdjacentElement("afterend", mount);
    }

    mount.innerHTML = "";

    const attach = window.attachParetoUI;
    if (typeof attach !== "function") {
      throw new Error(
        "allocate.js is not loaded, or window.attachParetoUI is unavailable. " +
        "Load allocate.js after elicit.js in index.html."
      );
    }

    attach(finalOrder, mount);

    if (!mount.hasChildNodes()) {
      throw new Error(
        "The allocation module ran but did not render Steps 3–6."
      );
    }

    mount.scrollIntoView({ behavior: "smooth", block: "start" });
  }


  // ============================================================
  // STEP 1 HELPERS
  // ============================================================
  function createAgentColumn(agentIndex, n, items) {
    const column = document.createElement("div");
    column.className = "agent";
    column.dataset.agent = String(agentIndex);

    const heading = document.createElement("h2");
    heading.textContent = `Agent ${agentIndex}`;
    column.appendChild(heading);

    for (let rank = 1; rank <= n; rank++) {
      const row = document.createElement("div");
      row.className = "rank";

      const label = document.createElement("label");
      const selectId = `a${agentIndex}_r${rank}`;
      label.setAttribute("for", selectId);
      label.textContent = `Rank ${rank}:`;

      const select = document.createElement("select");
      select.id = selectId;
      select.name = `agent${agentIndex}_rank${rank}`;

      const emptyOption = document.createElement("option");
      emptyOption.value = "";
      emptyOption.textContent = "— Select —";
      select.appendChild(emptyOption);

      items.forEach(item => {
        const option = document.createElement("option");
        option.value = item;
        option.textContent = item;
        select.appendChild(option);
      });

      select.addEventListener("change", () => syncAgent(column));

      row.appendChild(label);
      row.appendChild(select);
      column.appendChild(row);
    }

    const agentPreferenceControls = document.createElement("div");
    agentPreferenceControls.className = "agent-preference-controls";
    agentPreferenceControls.style.display = "flex";
    agentPreferenceControls.style.gap = "8px";
    agentPreferenceControls.style.flexWrap = "wrap";
    agentPreferenceControls.style.marginTop = "8px";

    const randomizeAgentPreferencesBtn = document.createElement("button");
    randomizeAgentPreferencesBtn.type = "button";
    randomizeAgentPreferencesBtn.textContent = "Randomize this agent's preferences";

    randomizeAgentPreferencesBtn.addEventListener("click", () => {
      const selects = Array.from(column.querySelectorAll("select"));
      const randomRanking = shuffledCopy(items);

      selects.forEach((select, index) => {
        select.value = randomRanking[index];
      });
      syncAgent(column);

      // This agent's changed preference ranking invalidates any submitted
      // preference profile, completed intensity orderings, and allocations.
      lastSubmittedRankings = null;
      lastFinalOrder = null;
      step2.innerHTML = "";
      delete step2.dataset.intensityComplete;

      try {
        localStorage.removeItem("allocation_last_submission");
        localStorage.removeItem("allocation_last_final_order");
      } catch (error) {
        console.warn("Could not clear stored rankings:", error);
      }

      const allocationMount = document.getElementById("step3Pareto");
      if (allocationMount) allocationMount.innerHTML = "";

      //resultsElicit.innerHTML =
      //  `<span class="muted">A random preference ranking was generated for Agent ${agentIndex}. Click "Submit Rankings" to continue.</span>`;
    });

    agentPreferenceControls.appendChild(randomizeAgentPreferencesBtn);
    column.appendChild(agentPreferenceControls);

    return column;
  }

  function syncAgent(agentColumn) {
    const selects = Array.from(agentColumn.querySelectorAll("select"));
    const chosen = new Set(
      selects.map(select => select.value).filter(Boolean)
    );

    selects.forEach(select => {
      const current = select.value;
      Array.from(select.options).forEach(option => {
        if (option.value === "") {
          option.disabled = false;
          return;
        }
        option.disabled = option.value !== current && chosen.has(option.value);
      });
    });
  }

  function readAllRankings(agentsContainer) {
    const agentColumns = Array.from(
      agentsContainer.querySelectorAll(".agent")
    );
    const rankings = [];

    for (const column of agentColumns) {
      const agent = Number(column.dataset.agent);
      const values = Array.from(column.querySelectorAll("select"))
        .map(select => select.value);

      if (values.some(value => value === "")) {
        return {
          ok: false,
          message: `Please complete all rankings for Agent ${agent}.`
        };
      }

      if (new Set(values).size !== values.length) {
        return {
          ok: false,
          message: `Duplicate selections detected for Agent ${agent}.`
        };
      }

      rankings.push({ agent, ranking: values });
    }

    return { ok: true, rankings };
  }

  function formatTimestamp(isoTimestamp) {
    const date = new Date(isoTimestamp);
    return Number.isNaN(date.getTime())
      ? isoTimestamp
      : date.toLocaleString();
  }

  // ============================================================
  // EXPORT BUILDERS (canonical versions used by buttons)
  // ============================================================

  // Rankings export: preferences (inverse-rank N..1) + intensity pairs with scores (totalPairs - idx)
  function buildExportRankingsData(lastSubmittedRankings, lastFinalOrder) {
    if (!lastSubmittedRankings || !lastSubmittedRankings.rankings?.length) {
      throw new Error('No rankings found to export.');
    }
    const n = lastSubmittedRankings.n;
    const byAgentFinal = new Map();
    if (lastFinalOrder?.agents) {
      lastFinalOrder.agents.forEach(a => byAgentFinal.set(a.agent, a.finalOrdering || []));
    }

    const agents = lastSubmittedRankings.rankings.map(({ agent, ranking }) => {
      const pref = ranking.map((item, idx) => ({
        item,
        score: n - idx
      }));

      const finalOrdering = byAgentFinal.get(agent) || [];
      const totalPairs = (ranking.length * (ranking.length - 1)) / 2;
      const intensity = finalOrdering.length
        ? finalOrdering.map((p, idx) => ({
            pair: p.pair.slice(),
            score: totalPairs - idx
          }))
        : [];

      return {
        agent,
        preference_ordering: pref,
        intensity_ordering: intensity
      };
    });

    return { n, agents };
  }

  // Allocations export: Pareto, Borda, and intensity-efficient survivors
  function buildExportAllocationsData(lastSubmittedRankings, lastFinalOrder) {
    if (!lastSubmittedRankings || !lastSubmittedRankings.rankings?.length) {
      throw new Error('No rankings found. Please "Submit Rankings" first.');
    }
    const n = lastSubmittedRankings.n;
    const itemLabels = lastSubmittedRankings.rankings[0].ranking.slice();
    const rankings = lastSubmittedRankings.rankings.map(r => r.ranking);

    // Pareto front under inverse-rank N..1
    const uInv = rankings.map(r => invRankUtils(r, itemLabels));
    const paretoPerms = paretoFront(n, uInv);

    // Borda maximizers (integer N-1..0)
    const uBorda = rankings.map(r => bordaUtils(r, itemLabels));
    const { maxTotal: bordaMax, maximizers: bordaPerms } = sumMaximizers(n, uBorda);

    // Intensity-efficient allocations require completed intensity orderings.
    if (!lastFinalOrder?.agents?.every(a => Array.isArray(a.finalOrdering))) {
      throw new Error('Intensity orderings missing. Complete Step 2 first.');
    }
    const finalByAgent = new Map(
      lastFinalOrder.agents.map(a => [a.agent, a.finalOrdering])
    );

    // Step-6 survivors inside Pareto set
    const pairMaps = lastSubmittedRankings.rankings.map(({ agent }) => {
      const fo = finalByAgent.get(agent) || [];
      const m = new Map();
      const totalPairs = fo.length;
      fo.forEach((p, idx) => {
        const [k, l] = p.pair;
        m.set(`${k}|${l}`, totalPairs - idx);
      });
      return m;
    });
    const rankMaps = lastSubmittedRankings.rankings.map(({ ranking }) =>
      new Map(ranking.map((x, r) => [x, r]))
    );
    const dominated = new Array(paretoPerms.length).fill(false);
    for (let i = 0; i < paretoPerms.length; i++) {
      for (let j = 0; j < paretoPerms.length; j++) {
        if (i === j) continue;
        if (step6IntensityDominates(paretoPerms[i], paretoPerms[j], pairMaps, rankMaps, itemLabels)) {
          dominated[i] = true;
          break;
        }
      }
    }
    const step6Survivors = paretoPerms.filter((_, i) => !dominated[i]);

    const byLex = (A, B) => { for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) return A[i] - B[i]; return 0; };
    const tuple = p => p.map(i => itemLabels[i]);
    const sortTuples = arr => arr.slice().sort(byLex).map(tuple);

    return {
      n,
      itemLabels,
      pareto_allocations: sortTuples(paretoPerms),
      borda_allocations: sortTuples(bordaPerms),
      intensity_efficient_allocations: sortTuples(step6Survivors),
      meta: { borda_max_total: bordaMax }
    };
  }

  // --- Local helpers for export calculations ---
  function invRankUtils(ranking, itemLabels) {
    const N = ranking.length;
    const pos = new Map(ranking.map((x, i) => [x, i]));
    return itemLabels.map(x => N - pos.get(x));
  }
  function bordaUtils(ranking, itemLabels) {
    const N = ranking.length;
    const pos = new Map(ranking.map((x, i) => [x, i]));
    return itemLabels.map(x => (N - 1 - pos.get(x)));
  }

  function permutations(n) {
    const a = Array.from({ length: n }, (_, i) => i);
    const out = [];
    (function gen(i) {
      if (i === n) return out.push(a.slice());
      for (let j = i; j < n; j++) {
        [a[i], a[j]] = [a[j], a[i]];
        gen(i + 1);
        [a[i], a[j]] = [a[j], a[i]];
      }
    })(0);
    return out;
  }
  function paretoFront(n, u) {
    const P = permutations(n);
    const res = [];
    const dominates = (x, y) => {
      let gt = false;
      for (let i = 0; i < x.length; i++) {
        if (x[i] < y[i]) return false;
        if (x[i] > y[i]) gt = true;
      }
      return gt;
    };
    P.forEach(p => {
      const util = p.map((col, a) => u[a][col]);
      if (res.some(r => dominates(r.util, util))) return;
      for (let i = res.length - 1; i >= 0; i--) {
        if (dominates(util, res[i].util)) res.splice(i, 1);
      }
      res.push({ perm: p, util });
    });
    return res.map(r => r.perm);
  }
  function sumMaximizers(n, u) {
    const P = permutations(n);
    let maxTotal = -Infinity;
    const maxPerms = [];
    P.forEach(p => {
      let s = 0;
      for (let a = 0; a < n; a++) s += u[a][p[a]];
      if (s > maxTotal) {
        maxTotal = s;
        maxPerms.length = 0;
        maxPerms.push(p.slice());
      } else if (s === maxTotal) {
        maxPerms.push(p.slice());
      }
    });
    return { maxTotal, maximizers: maxPerms };
  }

  function step6IntensityDominates(
    permA,
    permB,
    pairScoreMaps,
    rankMaps,
    itemLabels
  ) {
    const N = permA.length;

    if (
      permB.length !== N ||
      pairScoreMaps.length !== N ||
      rankMaps.length !== N
    ) {
      return false;
    }

    const A = permA.map(itemIndex => itemLabels[itemIndex]);
    const B = permB.map(itemIndex => itemLabels[itemIndex]);

    const changedAgents = [];
    for (let i = 0; i < N; i++) {
      if (A[i] !== B[i]) changedAgents.push(i);
    }

    // Identical allocations cannot strictly dominate one another.
    if (changedAgents.length === 0) return false;

    // Disjoint two-agent flips always move an even number of agents.
    if (changedAgents.length % 2 !== 0) return false;

    const unmatched = new Set(changedAgents);
    const flips = [];

    while (unmatched.size > 0) {
      const i = unmatched.values().next().value;
      let partner = null;

      for (const j of unmatched) {
        if (
          j !== i &&
          B[i] === A[j] &&
          B[j] === A[i]
        ) {
          partner = j;
          break;
        }
      }

      // A changed agent that cannot be matched in a transposition is
      // part of a longer cycle or another non-flip change.
      if (partner === null) return false;

      unmatched.delete(i);
      unmatched.delete(partner);
      flips.push([i, partner]);
    }

    let strictSomewhere = false;

    for (const [i, j] of flips) {
      const itemAtI = A[i];
      const itemAtJ = A[j];

      const rankIOfI = rankMaps[i].get(itemAtI);
      const rankIOfJ = rankMaps[i].get(itemAtJ);
      const rankJOfI = rankMaps[j].get(itemAtI);
      const rankJOfJ = rankMaps[j].get(itemAtJ);

      if (
        rankIOfI === undefined ||
        rankIOfJ === undefined ||
        rankJOfI === undefined ||
        rankJOfJ === undefined
      ) {
        return false;
      }

      const iPrefersItemAtI = rankIOfI < rankIOfJ;
      const jPrefersItemAtI = rankJOfI < rankJOfJ;

      // The flip is relevant only when both agents agree about which
      // of the two items is preferable. Under the finer definition,
      // every changed pair must be an admissible relevant flip.
      if (iPrefersItemAtI !== jPrefersItemAtI) return false;

      const preferredItem = iPrefersItemAtI ? itemAtI : itemAtJ;
      const lessPreferredItem = iPrefersItemAtI ? itemAtJ : itemAtI;
      const scoreKey = `${preferredItem}|${lessPreferredItem}`;

      const intensityI = pairScoreMaps[i].get(scoreKey);
      const intensityJ = pairScoreMaps[j].get(scoreKey);

      if (intensityI === undefined || intensityJ === undefined) {
        return false;
      }

      // permB is the proposed dominating allocation.
      const receiverOfPreferredItem =
        B[i] === preferredItem ? i : j;

      if (receiverOfPreferredItem === i) {
        if (intensityI < intensityJ) return false;
        if (intensityI > intensityJ) strictSomewhere = true;
      } else {
        if (intensityJ < intensityI) return false;
        if (intensityJ > intensityI) strictSomewhere = true;
      }
    }

    return strictSomewhere;
  }

});