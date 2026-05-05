"use strict";

const API_URL = "api.php";
const LAST_ID_KEY = "bit-last-competition-id";

const state = {
  id: "",
  teams: [],
  tasks: [],
  host: "Tävlingsledaren",
  rounds: 5,
  startedAt: "",
  startedDate: "",
  statusAvailable: false,
  activeRound: 1,
  timeLimitSeconds: 300,
  timeLimitsByRound: [],
  timerRemaining: 300,
  timerId: null,
  timerRunning: false,
  pollId: null,
  scoresByRound: {}
};

const els = {};

document.addEventListener("DOMContentLoaded", init);

function init() {
  cacheElements();
  bindEvents();
  updateTimeLimitLabel();
  renderTeamInputs(Number(els.numTeams.value));
  renderTaskInputs(Number(els.numRounds.value));
  restoreSavedCompetition();
}

function cacheElements() {
  els.appNav = document.querySelector("#app-nav");
  els.competitionBar = document.querySelector("#competition-bar");
  els.competitionIdLabel = document.querySelector("#competition-id-label");
  els.saveStatus = document.querySelector("#save-status");
  els.setupView = document.querySelector("#setup-view");
  els.judgeView = document.querySelector("#judge-view");
  els.progressView = document.querySelector("#progress-view");
  els.resultsView = document.querySelector("#results-view");
  els.navButtons = document.querySelectorAll(".nav-btn");
  els.numRounds = document.querySelector("#num-rounds");
  els.numTeams = document.querySelector("#num-teams");
  els.timeLimit = document.querySelector("#time-limit");
  els.roundsValue = document.querySelector("#rounds-value");
  els.teamsValue = document.querySelector("#teams-value");
  els.timeValue = document.querySelector("#time-value");
  els.resumeId = document.querySelector("#resume-id");
  els.resumeGame = document.querySelector("#resume-game");
  els.hostName = document.querySelector("#host-name");
  els.teamsGrid = document.querySelector("#teams-grid");
  els.tasksList = document.querySelector("#tasks-list");
  els.startGame = document.querySelector("#start-game");
  els.hostLabel = document.querySelector("#host-label");
  els.stationTitle = document.querySelector("#station-title");
  els.stationProgress = document.querySelector("#station-progress");
  els.momentButtonGrid = document.querySelector("#moment-button-grid");
  els.stationSelect = document.querySelector("#station-select");
  els.taskText = document.querySelector("#task-text");
  els.timerPanel = document.querySelector("#timer-panel");
  els.timerDisplay = document.querySelector("#timer-display");
  els.timerToggle = document.querySelector("#timer-toggle");
  els.timerReset = document.querySelector("#timer-reset");
  els.scoringGrid = document.querySelector("#scoring-grid");
  els.statusExpired = document.querySelector("#status-expired");
  els.overallProgress = document.querySelector("#overall-progress");
  els.summaryGrid = document.querySelector("#summary-grid");
  els.progressTable = document.querySelector("#progress-table");
  els.winnerName = document.querySelector("#winner-name");
  els.winnerPoints = document.querySelector("#winner-points");
  els.podium = document.querySelector("#podium");
  els.resultsTable = document.querySelector("#results-table");
  els.restartGame = document.querySelector("#restart-game");
}

function bindEvents() {
  els.numRounds.addEventListener("input", () => {
    const rounds = Number(els.numRounds.value);
    els.roundsValue.textContent = String(rounds);
    renderTaskInputs(rounds);
  });

  els.numTeams.addEventListener("input", () => {
    const teams = Number(els.numTeams.value);
    els.teamsValue.textContent = String(teams);
    renderTeamInputs(teams);
  });

  els.timeLimit.addEventListener("input", () => {
    updateTimeLimitLabel();
    updateDefaultTimeInputs();
  });
  els.startGame.addEventListener("click", startCompetition);
  els.resumeGame.addEventListener("click", resumeCompetition);
  els.resumeId.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      resumeCompetition();
    }
  });
  els.stationSelect.addEventListener("change", () => {
    setActiveRound(Number(els.stationSelect.value));
  });
  els.timerToggle.addEventListener("click", toggleTimer);
  els.timerReset.addEventListener("click", resetTimerForStation);
  els.restartGame.addEventListener("click", restartCompetition);

  els.navButtons.forEach((button) => {
    button.addEventListener("click", () => showView(button.dataset.viewTarget));
  });
}

function renderTeamInputs(count) {
  const previousNames = getInputValues(".team-input");
  els.teamsValue.textContent = String(count);
  els.teamsGrid.replaceChildren();

  for (let index = 0; index < count; index += 1) {
    const wrapper = document.createElement("label");
    wrapper.className = "team-input-wrap";
    wrapper.setAttribute("aria-label", `Namn för lag ${index + 1}`);

    const number = document.createElement("span");
    number.className = "team-num";
    number.textContent = String(index + 1);

    const input = document.createElement("input");
    input.className = "team-input";
    input.id = `team-${index}`;
    input.maxLength = 24;
    input.placeholder = `Lag ${index + 1}`;
    input.autocomplete = "off";
    input.value = previousNames[index] || "";

    wrapper.append(number, input);
    els.teamsGrid.append(wrapper);
  }
}

function renderTaskInputs(count) {
  const previousTasks = getInputValues(".task-input");
  const previousTimes = getInputValues(".task-time-input");
  const defaultMinutes = Number(els.timeLimit.value);
  els.roundsValue.textContent = String(count);
  els.tasksList.replaceChildren();

  for (let index = 0; index < count; index += 1) {
    const row = document.createElement("div");
    row.className = "task-row";

    const number = document.createElement("span");
    number.className = "task-number";
    number.textContent = String(index + 1);

    const fields = document.createElement("div");
    fields.className = "task-fields";

    const textarea = document.createElement("textarea");
    textarea.className = "task-input";
    textarea.id = `task-${index}`;
    textarea.maxLength = 48;
    textarea.placeholder = `Namn på moment ${index + 1}`;
    textarea.value = previousTasks[index] || "";

    const timeRow = document.createElement("label");
    timeRow.className = "task-time-row";
    timeRow.setAttribute("for", `task-time-${index}`);

    const timeLabel = document.createElement("span");
    timeLabel.textContent = "Tid";

    const timeInput = document.createElement("input");
    timeInput.className = "task-time-input";
    timeInput.id = `task-time-${index}`;
    timeInput.type = "number";
    timeInput.min = "0";
    timeInput.max = "180";
    timeInput.step = "1";
    timeInput.inputMode = "numeric";
    timeInput.value = previousTimes[index] || String(defaultMinutes);
    timeInput.dataset.custom = previousTimes[index] ? "true" : "false";
    timeInput.addEventListener("input", () => {
      timeInput.dataset.custom = "true";
    });

    const timeUnit = document.createElement("span");
    timeUnit.textContent = "min";

    timeRow.append(timeLabel, timeInput, timeUnit);
    fields.append(textarea, timeRow);
    row.append(number, fields);
    els.tasksList.append(row);
  }
}

async function startCompetition() {
  const teamCount = Number(els.numTeams.value);
  const roundCount = Number(els.numRounds.value);

  setSaveStatus("Skapar tävling...");

  try {
    const competition = await apiRequest("create", {
      teams: collectTeams(teamCount),
      tasks: collectTasks(roundCount),
      host: cleanText(els.hostName.value) || "Tävlingsledaren",
      rounds: roundCount,
      timeLimitSeconds: Number(els.timeLimit.value) * 60,
      timeLimitsByRound: collectTimeLimits(roundCount)
    });

    applyCompetition(competition);
    localStorage.setItem(LAST_ID_KEY, state.id);
    buildStationSelect();
    showView("judge");
    renderAllCompetitionViews();
    resetTimerForStation();
    startPolling();
    setSaveStatus("Sparad");
  } catch (error) {
    setSaveStatus(error.message);
  }
}

async function resumeCompetition() {
  const id = cleanText(els.resumeId.value || localStorage.getItem(LAST_ID_KEY) || "").toUpperCase();
  if (!id) {
    setSaveStatus("Ange ett tävlings-id.");
    return;
  }

  setSaveStatus("Öppnar tävling...");

  try {
    const competition = await apiLoad(id);
    applyCompetition(competition);
    localStorage.setItem(LAST_ID_KEY, state.id);
    buildStationSelect();
    showView(state.statusAvailable ? "progress" : "judge");
    renderAllCompetitionViews();
    resetTimerForStation();
    startPolling();
    setSaveStatus("Tävling öppnad");
  } catch (error) {
    setSaveStatus(error.message);
  }
}

function collectTeams(count) {
  return Array.from({ length: count }, (_, index) => {
    const input = document.querySelector(`#team-${index}`);
    return cleanText(input?.value) || `Lag ${index + 1}`;
  });
}

function collectTasks(count) {
  return Array.from({ length: count }, (_, index) => {
    const input = document.querySelector(`#task-${index}`);
    return cleanText(input?.value) || `Moment ${index + 1}`;
  });
}

function collectTimeLimits(count) {
  return Array.from({ length: count }, (_, index) => {
    const input = document.querySelector(`#task-time-${index}`);
    const minutes = Number(input?.value);
    return Number.isFinite(minutes) ? Math.max(0, Math.round(minutes * 60)) : 0;
  });
}

function buildStationSelect() {
  clampActiveRound();
  els.stationSelect.replaceChildren();
  els.momentButtonGrid.replaceChildren();

  state.tasks.forEach((task, index) => {
    const round = index + 1;
    const option = document.createElement("option");
    option.value = String(round);
    option.textContent = `${task || `Moment ${round}`}`;
    els.stationSelect.append(option);

    const button = document.createElement("button");
    button.className = "moment-btn";
    button.type = "button";
    button.dataset.round = String(round);
    button.setAttribute("aria-label", `Gå till moment ${round}`);

    const number = document.createElement("strong");
    number.textContent = `M${round}`;

    const label = document.createElement("span");
    label.textContent = task || `Moment ${round}`;

    const progress = document.createElement("em");
    progress.textContent = `${getScoredCountForRound(round)} / ${state.teams.length}`;

    button.append(number, label, progress);
    button.addEventListener("click", () => setActiveRound(round));
    els.momentButtonGrid.append(button);
  });

  els.stationSelect.value = String(state.activeRound);
  updateMomentButtons();
}

function setActiveRound(round) {
  state.activeRound = round;
  clampActiveRound();
  resetTimerForStation();
  renderJudgeView();
}

function updateMomentButtons() {
  els.momentButtonGrid.querySelectorAll(".moment-btn").forEach((button) => {
    const round = Number(button.dataset.round);
    const scoredCount = getScoredCountForRound(round);
    const progress = button.querySelector("em");

    button.classList.toggle("is-active", round === state.activeRound);
    button.classList.toggle("is-complete", scoredCount === state.teams.length);

    if (progress) {
      progress.textContent = `${scoredCount} / ${state.teams.length}`;
    }
  });
}

function renderAllCompetitionViews() {
  renderJudgeView();
  renderProgressView();
  renderResultsView();
}

function renderJudgeView() {
  const round = state.activeRound;
  const scores = getRoundScores(round);
  const scoredCount = getScoredCountForRound(round);

  els.hostLabel.textContent = `${state.host} kan se helheten i progressvyn`;
  els.stationTitle.textContent = state.tasks[round - 1] || `Moment ${round}`;
  els.stationProgress.textContent = `${scoredCount} / ${state.teams.length} klara`;
  els.stationSelect.value = String(round);
  els.taskText.textContent = "Läs den skrivna instruktionen vid stationen.";
  updateMomentButtons();

  els.scoringGrid.replaceChildren();
  state.teams.forEach((teamName, teamIndex) => {
    els.scoringGrid.append(createScoreCard(teamName, teamIndex, scores[teamIndex] || 0));
  });
}

function createScoreCard(teamName, teamIndex, selectedPoints) {
  const card = document.createElement("article");
  card.className = `team-card${selectedPoints ? " scored" : ""}`;
  card.dataset.teamIndex = String(teamIndex);

  const name = document.createElement("div");
  name.className = "tc-name";
  name.title = teamName;
  name.textContent = teamName;

  const status = document.createElement("div");
  status.className = "tc-total";
  status.textContent = selectedPoints ? `${selectedPoints}p` : "-";

  const buttons = document.createElement("div");
  buttons.className = "score-buttons";
  buttons.setAttribute("aria-label", `Poäng för ${teamName}`);

  for (let points = 1; points <= 5; points += 1) {
    const button = document.createElement("button");
    button.className = `score-btn${selectedPoints === points ? " is-selected" : ""}`;
    button.type = "button";
    button.textContent = String(points);
    button.setAttribute("aria-label", `Ge ${teamName} ${points} poäng på moment ${state.activeRound}`);
    button.addEventListener("click", () => givePoints(teamIndex, points));
    buttons.append(button);
  }

  card.append(name, status, buttons);
  return card;
}

async function givePoints(teamIndex, points) {
  const scores = getRoundScores(state.activeRound);
  scores[teamIndex] = points;

  renderAllCompetitionViews();
  setSaveStatus("Sparar...");

  const card = els.scoringGrid.querySelector(`[data-team-index="${teamIndex}"] .tc-total`);
  if (card) {
    card.classList.remove("bump");
    void card.offsetWidth;
    card.classList.add("bump");
  }

  try {
    const competition = await apiRequest("score", {
      id: state.id,
      round: state.activeRound,
      teamIndex,
      points
    });
    applyCompetition(competition, { keepActiveRound: true });
    buildStationSelect();
    renderAllCompetitionViews();
    setSaveStatus("Sparad");
  } catch (error) {
    setSaveStatus(error.message);
    await refreshCompetition();
  }
}

function renderProgressView() {
  const statusBlocked = state.teams.length > 0 && !state.statusAvailable;
  els.statusExpired.classList.toggle("is-hidden", !statusBlocked);
  els.summaryGrid.classList.toggle("is-hidden", statusBlocked);
  document.querySelector(".progress-card")?.classList.toggle("is-hidden", statusBlocked);

  if (statusBlocked) {
    els.overallProgress.textContent = "Stängd";
    return;
  }

  const totalCells = state.teams.length * state.rounds;
  const scoredCells = getTotalScoredCount();
  const percent = totalCells ? Math.round((scoredCells / totalCells) * 100) : 0;

  els.overallProgress.textContent = `${percent}%`;
  renderSummaryGrid(scoredCells, totalCells);
  renderProgressTable();
}

function renderSummaryGrid(scoredCells, totalCells) {
  const results = getSortedResults();
  const leader = results[0];
  const remaining = totalCells - scoredCells;

  els.summaryGrid.replaceChildren();
  els.summaryGrid.append(
    createSummaryCard("Ledare", leader ? `${leader.name}, ${leader.points}p` : "-"),
    createSummaryCard("Bedömda rutor", `${scoredCells} / ${totalCells}`),
    createSummaryCard("Kvar att bedöma", String(remaining))
  );
}

function createSummaryCard(label, value) {
  const card = document.createElement("article");
  card.className = "summary-card";

  const small = document.createElement("span");
  small.textContent = label;

  const strong = document.createElement("strong");
  strong.textContent = value;

  card.append(small, strong);
  return card;
}

function renderProgressTable() {
  els.progressTable.replaceChildren();

  const caption = document.createElement("caption");
  caption.textContent = "Progress per lag och moment";

  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");
  headRow.append(createTableHeader("Lag"));

  for (let round = 1; round <= state.rounds; round += 1) {
    headRow.append(createTableHeader(`M${round}`));
  }

  headRow.append(createTableHeader("Totalt"));
  thead.append(headRow);

  const tbody = document.createElement("tbody");
  getSortedResults().forEach((entry) => {
    const row = document.createElement("tr");
    const name = document.createElement("td");
    name.className = "pt-name";
    name.textContent = entry.name;
    row.append(name);

    for (let round = 1; round <= state.rounds; round += 1) {
      const score = state.scoresByRound[round]?.[entry.index] || 0;
      const cell = document.createElement("td");
      cell.className = score ? "pt-score is-done" : "pt-score";
      cell.textContent = score ? String(score) : "-";
      row.append(cell);
    }

    const total = document.createElement("td");
    total.className = "pt-total";
    total.textContent = `${entry.points}p`;
    row.append(total);
    tbody.append(row);
  });

  els.progressTable.append(caption, thead, tbody);
}

function createTableHeader(text) {
  const th = document.createElement("th");
  th.scope = "col";
  th.textContent = text;
  return th;
}

function renderResultsView() {
  const results = getSortedResults();
  if (!results.length) {
    return;
  }

  const winners = results.filter((entry) => entry.points === results[0].points);
  const completeText = getTotalScoredCount() === state.teams.length * state.rounds
    ? "alla moment bedömda"
    : "preliminärt, alla moment är inte bedömda";

  els.winnerName.textContent = winners.length > 1
    ? `Delad seger: ${winners.map((entry) => entry.name).join(", ")}`
    : results[0].name;
  els.winnerPoints.textContent = `${results[0].points} poäng, ${completeText}`;

  renderPodium(results);
  renderResultsTable(results);
}

function renderPodium(results) {
  const podiumEntries = results.slice(0, 3);
  const visualOrder = podiumEntries.length >= 3
    ? [podiumEntries[1], podiumEntries[0], podiumEntries[2]]
    : podiumEntries.length === 2
      ? [podiumEntries[1], podiumEntries[0]]
      : podiumEntries;
  const classesByPosition = ["p1", "p2", "p3"];

  els.podium.replaceChildren();
  visualOrder.forEach((entry) => {
    const rank = podiumEntries.indexOf(entry) + 1;
    const slot = document.createElement("div");
    slot.className = "podium-slot";

    const points = document.createElement("span");
    points.className = "podium-points";
    points.textContent = `${entry.points}p`;

    const bar = document.createElement("div");
    bar.className = `podium-bar ${classesByPosition[rank - 1]}`;
    bar.textContent = String(rank);

    const name = document.createElement("span");
    name.className = "podium-name";
    name.title = entry.name;
    name.textContent = entry.name;

    slot.append(points, bar, name);
    els.podium.append(slot);
  });
}

function renderResultsTable(results) {
  els.resultsTable.replaceChildren();

  const caption = document.createElement("caption");
  caption.textContent = "Slutresultat";
  els.resultsTable.append(caption);

  const tbody = document.createElement("tbody");
  results.forEach((entry, rankIndex) => {
    const row = document.createElement("tr");

    const rank = document.createElement("td");
    rank.className = "rt-rank";
    rank.textContent = String(rankIndex + 1);

    const name = document.createElement("td");
    name.className = "rt-name";
    name.textContent = entry.name;

    const barsCell = document.createElement("td");
    barsCell.append(createScoreBars(entry.index));

    const points = document.createElement("td");
    points.className = "rt-points";
    points.textContent = `${entry.points}p`;

    row.append(rank, name, barsCell, points);
    tbody.append(row);
  });

  els.resultsTable.append(tbody);
}

function createScoreBars(teamIndex) {
  const bars = document.createElement("div");
  bars.className = "rt-bars";

  for (let round = 1; round <= state.rounds; round += 1) {
    const points = state.scoresByRound[round]?.[teamIndex] || 0;
    const height = Math.round((points / 5) * 23);

    const bar = document.createElement("div");
    bar.className = "rt-bar";

    const fill = document.createElement("div");
    fill.className = "rt-bar-fill";
    fill.style.height = `${height}px`;
    fill.style.marginTop = `${23 - height}px`;

    bar.append(fill);
    bars.append(bar);
  }

  return bars;
}

function getSortedResults() {
  return state.teams
    .map((name, index) => ({
      name,
      index,
      points: getTotalForTeam(index)
    }))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, "sv"));
}

function getTotalForTeam(teamIndex) {
  let total = 0;

  for (let round = 1; round <= state.rounds; round += 1) {
    total += state.scoresByRound[round]?.[teamIndex] || 0;
  }

  return total;
}

function getRoundScores(round) {
  if (!state.scoresByRound[round]) {
    state.scoresByRound[round] = {};
  }

  return state.scoresByRound[round];
}

function getScoredCountForRound(round) {
  const scores = getRoundScores(round);
  return state.teams.filter((_, index) => Boolean(scores[index])).length;
}

function getTotalScoredCount() {
  let count = 0;

  for (let round = 1; round <= state.rounds; round += 1) {
    count += getScoredCountForRound(round);
  }

  return count;
}

function showView(viewName) {
  const hasCompetition = state.teams.length > 0;
  els.appNav.classList.toggle("is-hidden", !hasCompetition);
  els.competitionBar.classList.toggle("is-hidden", !hasCompetition);
  els.setupView.classList.toggle("is-hidden", viewName !== "setup");
  els.judgeView.classList.toggle("is-hidden", viewName !== "judge");
  els.progressView.classList.toggle("is-hidden", viewName !== "progress");
  els.resultsView.classList.toggle("is-hidden", viewName !== "results");

  els.navButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.viewTarget === viewName);
  });

  if (viewName === "progress" || viewName === "results") {
    stopTimer();
    refreshCompetition();
  }

  if (hasCompetition) {
    renderAllCompetitionViews();
  }
}

function updateTimeLimitLabel() {
  const minutes = Number(els.timeLimit.value);
  els.timeValue.textContent = minutes === 0 ? "Av" : `${minutes} min`;
}

function updateDefaultTimeInputs() {
  const minutes = String(Number(els.timeLimit.value));
  document.querySelectorAll(".task-time-input").forEach((input) => {
    if (input.dataset.custom !== "true") {
      input.value = minutes;
    }
  });
}

function resetTimerForStation() {
  stopTimer();
  const timeLimit = getTimeLimitForRound(state.activeRound);
  state.timerRemaining = timeLimit;
  els.timerDisplay.classList.remove("is-ended");

  if (timeLimit === 0) {
    els.timerPanel.classList.add("is-hidden");
    return;
  }

  els.timerPanel.classList.remove("is-hidden");
  els.timerToggle.disabled = false;
  els.timerToggle.textContent = "Start";
  els.timerToggle.setAttribute("aria-label", "Starta timer");
  updateTimerDisplay();
}

function toggleTimer() {
  if (state.timerRunning) {
    stopTimer();
    return;
  }

  if (state.timerRemaining <= 0) {
    state.timerRemaining = getTimeLimitForRound(state.activeRound);
  }

  els.timerDisplay.classList.remove("is-ended");
  state.timerRunning = true;
  els.timerToggle.textContent = "Pausa";
  els.timerToggle.setAttribute("aria-label", "Pausa timer");
  state.timerId = window.setInterval(tickTimer, 1000);
}

function tickTimer() {
  state.timerRemaining = Math.max(0, state.timerRemaining - 1);
  updateTimerDisplay();

  if (state.timerRemaining === 0) {
    stopTimer();
    els.timerDisplay.classList.add("is-ended");
  }
}

function stopTimer() {
  if (state.timerId) {
    window.clearInterval(state.timerId);
    state.timerId = null;
  }

  state.timerRunning = false;

  if (els.timerToggle) {
    els.timerToggle.textContent = "Start";
    els.timerToggle.setAttribute("aria-label", "Starta timer");
  }
}

function updateTimerDisplay() {
  const minutes = Math.floor(state.timerRemaining / 60);
  const seconds = state.timerRemaining % 60;
  els.timerDisplay.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

async function restoreSavedCompetition() {
  const params = new URLSearchParams(window.location.search);
  const urlId = params.get("id");
  const id = urlId || localStorage.getItem(LAST_ID_KEY);

  if (id) {
    els.resumeId.value = id.toUpperCase();
  }

  if (urlId) {
    await resumeCompetition();
  }
}

async function refreshCompetition() {
  if (!state.id || state.timerRunning) {
    return;
  }

  try {
    const competition = await apiLoad(state.id);
    applyCompetition(competition, { keepActiveRound: true });
    buildStationSelect();
    renderAllCompetitionViews();
  } catch (error) {
    setSaveStatus(error.message);
  }
}

function startPolling() {
  stopPolling();
  state.pollId = window.setInterval(refreshCompetition, 5000);
}

function stopPolling() {
  if (state.pollId) {
    window.clearInterval(state.pollId);
    state.pollId = null;
  }
}

function applyCompetition(competition, options = {}) {
  const activeRound = options.keepActiveRound ? state.activeRound : 1;

  Object.assign(state, {
    id: competition.id || "",
    teams: competition.teams || [],
    tasks: competition.tasks || [],
    host: competition.host || "Tävlingsledaren",
    rounds: competition.rounds || competition.tasks?.length || 1,
    startedAt: competition.startedAt || "",
    startedDate: competition.startedDate || "",
    statusAvailable: Boolean(competition.statusAvailable),
    activeRound,
    timeLimitSeconds: competition.timeLimitSeconds ?? 0,
    timeLimitsByRound: normalizeTimeLimits(competition),
    scoresByRound: competition.scoresByRound || {}
  });

  normalizeScores();
  clampActiveRound();
  updateCompetitionMeta();
}

function updateCompetitionMeta() {
  els.competitionIdLabel.textContent = state.id || "-";
}

async function apiLoad(id) {
  const response = await fetch(`${API_URL}?action=load&id=${encodeURIComponent(id)}`, {
    cache: "no-store"
  });
  return parseApiResponse(response);
}

async function apiRequest(action, payload) {
  const response = await fetch(`${API_URL}?action=${encodeURIComponent(action)}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });
  return parseApiResponse(response);
}

async function parseApiResponse(response) {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || "Servern svarade inte som väntat.");
  }

  return payload.competition;
}

function normalizeScores() {
  for (let round = 1; round <= state.rounds; round += 1) {
    const key = String(round);
    state.scoresByRound[key] = state.scoresByRound[key] || {};
  }
}

function normalizeTimeLimits(competition) {
  const fallback = Number(competition.timeLimitSeconds ?? state.timeLimitSeconds ?? 0);
  const rawLimits = Array.isArray(competition.timeLimitsByRound) ? competition.timeLimitsByRound : [];

  return Array.from({ length: competition.rounds || rawLimits.length || state.rounds }, (_, index) => {
    const seconds = Number(rawLimits[index]);
    return Number.isFinite(seconds) ? Math.max(0, Math.round(seconds)) : Math.max(0, fallback);
  });
}

function getTimeLimitForRound(round) {
  const seconds = Number(state.timeLimitsByRound[round - 1]);
  return Number.isFinite(seconds) ? Math.max(0, seconds) : Math.max(0, state.timeLimitSeconds);
}

function setSaveStatus(message) {
  els.saveStatus.textContent = message;
}

function restartCompetition() {
  stopTimer();
  stopPolling();
  state.teams = [];
  state.tasks = [];
  state.scoresByRound = {};
  state.timeLimitsByRound = [];
  state.id = "";
  els.resumeId.value = "";
  setSaveStatus("Inte sparad");
  showView("setup");
}

function getInputValues(selector) {
  return Array.from(document.querySelectorAll(selector), (input) => input.value);
}

function cleanText(value = "") {
  return value.trim().replace(/\s+/g, " ");
}

function clampActiveRound() {
  state.activeRound = Math.min(Math.max(Number(state.activeRound) || 1, 1), Math.max(state.rounds, 1));
}
