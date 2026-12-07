(function () {
  const {
    SCHEDULE_2027,
    calcDDay,
    getDefaultTargetRound,
    EXAM_SETS,
    getAllQuestions,
    SUBJECT_SUMMARIES,
    getAllMnemonics,
    EXAM_WEIGHT_DISTRIBUTION,
    generateVariantSet,
    generateOneVariant,
    buildWeightedRandomExam,
  } = window.EIPApp;

  const STORAGE_KEY = "eip_practical_state_v2";

  function loadPersistedState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem("eip_practical_state_v1");
      if (raw) return JSON.parse(raw);
    } catch (e) {
      // ignore
    }
    return {};
  }

  const saved = loadPersistedState();

  const state = {
    view: "home", // home | exams | variants | quiz | summary | review
    theme: saved.theme || "light",
    pinnedRoundId: saved.pinnedRoundId || null,
    solvedMap: saved.solvedMap || {},
    wrongIds: Array.isArray(saved.wrongIds) ? saved.wrongIds : [],
    bookmarkIds: Array.isArray(saved.bookmarkIds) ? saved.bookmarkIds : [],
    examScores: saved.examScores || {},
    savedCustomQuestions: saved.savedCustomQuestions || {}, // stores generated variant questions if wrong/bookmarked
    memorizedMnemonicIds: Array.isArray(saved.memorizedMnemonicIds) ? saved.memorizedMnemonicIds : [],

    // Past exams + Weighted Random 20Q builder state
    selectedYear: "ALL",
    examSearch: "",
    randYear: "ALL",
    randSubject: "ALL",
    randCount: 20,

    // Variant generator tab state
    varCategory: "ALL",
    varCount: 20,
    previewVariant: generateOneVariant("programming"),
    previewShowAnswer: false,

    // Summary & Mnemonic state
    summaryTab: "subjects", // subjects | mnemonics
    selectedSubjectId: "ALL",
    summarySearch: "",
    blindMode: false,
    onlyUnmemorized: false,
    openTopicIds: {
      "req-process": true,
      "db-normalization": true,
      "cohesion-coupling": true,
      "c-lang-core": true,
      "white-black-box": true,
      "osi-routing": true,
    },

    // Review tab state
    reviewTab: "wrong", // wrong | bookmark

    // Confirm modal callback
    pendingConfirmAction: null,

    // Active Quiz Session
    quiz: null,
    timerInterval: null,
  };

  function persistState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          theme: state.theme,
          pinnedRoundId: state.pinnedRoundId,
          solvedMap: state.solvedMap,
          wrongIds: state.wrongIds,
          bookmarkIds: state.bookmarkIds,
          examScores: state.examScores,
          savedCustomQuestions: state.savedCustomQuestions,
          memorizedMnemonicIds: state.memorizedMnemonicIds,
        })
      );
    } catch (e) {
      // ignore storage errors
    }
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatPromptText(text) {
    const escaped = escapeHtml(text);
    return escaped.replace(/`([^`]+)`/g, "<code>$1</code>");
  }

  function normalizeAnswer(str) {
    return String(str || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ")
      .replace(/[«»<>]/g, "");
  }

  function checkAnswerMatch(question, userInput) {
    const normUser = normalizeAnswer(userInput);
    if (!normUser) return false;
    const compactUser = normUser.replace(/[\s,|-]+/g, "");
    const candidates = [question.answer].concat(question.accepted || []);
    return candidates.some((cand) => {
      const normCand = normalizeAnswer(cand);
      const compactCand = normCand.replace(/[\s,|-]+/g, "");
      return normUser === normCand || (compactCand.length >= 2 && compactUser === compactCand);
    });
  }

  function showToast(message) {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => el.remove(), 2400);
  }

  function formatSeconds(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }

  function stopTimer() {
    if (state.timerInterval) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
  }

  function getQuestionLookupMap() {
    const map = {};
    getAllQuestions().forEach((q) => {
      map[q.id] = q;
    });
    Object.keys(state.savedCustomQuestions).forEach((id) => {
      if (!map[id]) map[id] = state.savedCustomQuestions[id];
    });
    return map;
  }

  function pruneUnusedCustomQuestions() {
    const needed = new Set([...state.wrongIds, ...state.bookmarkIds]);
    Object.keys(state.savedCustomQuestions).forEach((id) => {
      if (!needed.has(id)) delete state.savedCustomQuestions[id];
    });
  }

  function updateHeaderAndBadges() {
    const targetRound = getDefaultTargetRound(state.pinnedRoundId);
    const dday = calcDDay(targetRound.examDate);
    const pill = document.getElementById("header-dday-pill");
    if (pill) {
      pill.textContent = targetRound.shortLabel + " " + dday.text;
    }

    const reviewCount = state.wrongIds.length;
    const deskBadge = document.getElementById("desktop-review-badge");
    const mobBadge = document.getElementById("mobile-review-badge");
    if (deskBadge) {
      deskBadge.hidden = reviewCount === 0;
      deskBadge.textContent = reviewCount > 99 ? "99+" : String(reviewCount);
    }
    if (mobBadge) {
      mobBadge.hidden = reviewCount === 0;
      mobBadge.textContent = reviewCount > 99 ? "99+" : String(reviewCount);
    }

    const activeNav = state.view === "quiz" ? (state.quiz && state.quiz.originView ? state.quiz.originView : "exams") : state.view;
    document.querySelectorAll("[data-nav]").forEach((btn) => {
      const nav = btn.getAttribute("data-nav");
      if (btn.classList.contains("nav-link") || btn.classList.contains("mobile-nav-item")) {
        btn.classList.toggle("active", nav === activeNav);
      }
    });
  }

  /* =========================================================
     Confirm Reset Modal
     ========================================================= */
  function openConfirmModal(title, desc, onConfirm) {
    const modal = document.getElementById("confirm-modal");
    const titleEl = document.getElementById("confirm-modal-title");
    const descEl = document.getElementById("confirm-modal-desc");
    if (!modal || !titleEl || !descEl) return;
    titleEl.textContent = title;
    descEl.textContent = desc;
    state.pendingConfirmAction = onConfirm;
    modal.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeConfirmModal() {
    const modal = document.getElementById("confirm-modal");
    if (!modal) return;
    modal.hidden = true;
    state.pendingConfirmAction = null;
    document.body.style.overflow = "";
  }

  function resetAllProgress() {
    state.solvedMap = {};
    state.wrongIds = [];
    state.bookmarkIds = [];
    state.examScores = {};
    state.savedCustomQuestions = {};
    state.memorizedMnemonicIds = [];
    persistState();
    render();
    showToast("모든 학습 현황·오답노트·북마크·암기 체크가 초기화되었습니다.");
  }

  function resetWrongOnly() {
    state.wrongIds = [];
    pruneUnusedCustomQuestions();
    persistState();
    render();
    showToast("오답노트가 초기화되었습니다.");
  }

  function resetBookmarkOnly() {
    state.bookmarkIds = [];
    pruneUnusedCustomQuestions();
    persistState();
    render();
    showToast("북마크 목록이 초기화되었습니다.");
  }

  /* =========================================================
     2027 Schedule Modal
     ========================================================= */
  function openScheduleModal() {
    const modal = document.getElementById("schedule-modal");
    const body = document.getElementById("schedule-modal-body");
    if (!modal || !body) return;

    const targetRound = getDefaultTargetRound(state.pinnedRoundId);

    const roundsHtml = SCHEDULE_2027.rounds
      .map((r) => {
        const examD = calcDDay(r.examDate);
        const applyD = calcDDay(r.applyStart);
        const isPinned = targetRound.id === r.id;
        return `
          <div class="schedule-round-card ${isPinned ? "is-pinned" : ""}">
            <div class="schedule-round-top">
              <div>
                <strong>${escapeHtml(r.label)}</strong>
                ${isPinned ? '<span class="year-tag" style="margin-left:6px;">메인 D-Day</span>' : ""}
              </div>
              <div style="display:flex;align-items:center;gap:6px;">
                <span class="schedule-dday-tag">${escapeHtml(examD.text)}</span>
                ${
                  !isPinned
                    ? `<button type="button" class="btn btn-outline btn-sm" data-pin-round="${r.id}">D-Day 설정</button>`
                    : ""
                }
              </div>
            </div>
            <div class="schedule-detail-grid">
              <div class="schedule-detail-row">
                <span class="schedule-detail-label">실기 원서접수</span>
                <span class="schedule-detail-val">${escapeHtml(r.applyRange)} <small style="color:var(--primary)">(${escapeHtml(applyD.text)})</small></span>
              </div>
              <div class="schedule-detail-row">
                <span class="schedule-detail-label">필답형 본 시험일</span>
                <span class="schedule-detail-val" style="color:var(--primary)">${escapeHtml(r.examDateLabel)}</span>
              </div>
              <div class="schedule-detail-row">
                <span class="schedule-detail-label">실기 시험기간</span>
                <span class="schedule-detail-val">${escapeHtml(r.examPeriod)}</span>
              </div>
              <div class="schedule-detail-row">
                <span class="schedule-detail-label">최종 합격자 발표</span>
                <span class="schedule-detail-val">${escapeHtml(r.resultDate)}</span>
              </div>
            </div>
            <p style="margin:8px 0 0;font-size:0.78rem;color:var(--text-muted);">${escapeHtml(r.note)}</p>
          </div>
        `;
      })
      .join("");

    const fmt = SCHEDULE_2027.examFormat;
    body.innerHTML = `
      <div class="table-scroll" style="margin:0;">
        <table class="data-table">
          <thead>
            <tr>
              <th>회차</th>
              <th>원서접수</th>
              <th>실기 시험일</th>
              <th>합격발표</th>
              <th>D-Day</th>
            </tr>
          </thead>
          <tbody>
            ${SCHEDULE_2027.rounds
              .map((r) => {
                const d = calcDDay(r.examDate);
                return `
                  <tr>
                    <td><strong>${escapeHtml(r.round)}</strong></td>
                    <td>${escapeHtml(r.applyRange)}</td>
                    <td><strong>${escapeHtml(r.examDateLabel)}</strong></td>
                    <td>${escapeHtml(r.resultDate)}</td>
                    <td><span class="year-tag">${escapeHtml(d.text)}</span></td>
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
      </div>

      ${roundsHtml}

      <div class="info-notice-box">
        <strong>정보처리기사 실기 시험 안내</strong>
        <ul>
          <li><strong>시험 유형:</strong> ${escapeHtml(fmt.type)} · ${escapeHtml(fmt.questions)}</li>
          <li><strong>시험 시간 / 합격 기준:</strong> ${escapeHtml(fmt.duration)} / ${escapeHtml(fmt.passCriteria)}</li>
          ${SCHEDULE_2027.notices.map((n) => `<li>${escapeHtml(n)}</li>`).join("")}
        </ul>
        <div style="margin-top:12px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span style="font-size:0.76rem;color:var(--text-muted);">${escapeHtml(SCHEDULE_2027.source)}</span>
          <a href="https://www.q-net.or.kr" target="_blank" rel="noopener noreferrer" class="btn btn-soft btn-sm" style="text-decoration:none;">큐넷(Q-Net) 공식 홈페이지 ↗</a>
        </div>
      </div>
    `;

    modal.hidden = false;
    body.scrollTop = 0;
    document.body.style.overflow = "hidden";
  }

  function closeScheduleModal() {
    const modal = document.getElementById("schedule-modal");
    if (!modal) return;
    modal.hidden = true;
    document.body.style.overflow = "";
  }

  /* =========================================================
     Quiz Engine
     ========================================================= */
  function startExamQuiz(examId, mode) {
    const exam = EXAM_SETS.find((e) => e.id === examId);
    if (!exam) return;
    startCustomQuiz({
      id: exam.id,
      title: exam.title,
      subtitle: mode === "mock" ? "실전 모의고사 모드" : "학습 모드 (즉시 채점·해설)",
      mode: mode || "study",
      questions: exam.questions.map((q, idx) => ({ ...q, numberInExam: idx + 1 })),
      isOfficialSet: true,
      originView: "exams",
    });
  }

  function startWeightedRandomQuiz(mode) {
    const questions = buildWeightedRandomExam({
      year: state.randYear,
      subject: state.randSubject,
      count: Number(state.randCount) || 20,
    });
    const yearLabel = state.randYear === "ALL" ? "전 연도(2023~2026)" : state.randYear + "년";
    const subjLabels = {
      ALL: "전체 과목 (실전 출제비중)",
      programming: "프로그래밍 (C·Java·Python)",
      db: "DB · SQL",
      sw: "SW공학 · 설계 · 테스트",
      netsec: "네트워크 · 정보보안",
    };
    startCustomQuiz({
      id: "weighted-" + Date.now(),
      title: `${yearLabel} · ${subjLabels[state.randSubject] || "전체"} (${questions.length}문항)`,
      subtitle: mode === "mock" ? "실전 출제비중 랜덤 모의고사" : "실전 출제비중 랜덤 학습 모드",
      mode: mode || "mock",
      questions,
      isOfficialSet: false,
      originView: "exams",
      regenerateFn: () => startWeightedRandomQuiz(mode),
    });
  }

  function startVariantQuiz(mode) {
    const count = Number(state.varCount) || 20;
    const questions = generateVariantSet(state.varCategory, count);
    const catLabels = {
      ALL: "실전 출제비중 전체 변형",
      "c-only": "C 언어 집중 변형",
      "java-only": "Java 집중 변형",
      "python-only": "Python 집중 변형",
      db: "DB · SQL 집중 변형",
      netsec: "네트워크 · 보안 집중 변형",
      sw: "SW공학 · 테스트 집중 변형",
    };
    startCustomQuiz({
      id: "variant-" + Date.now(),
      title: `기출변형 자동출제 · ${catLabels[state.varCategory] || "전체"} (${questions.length}문항)`,
      subtitle: mode === "mock" ? "자동 생성 변형 모의고사" : "자동 생성 변형 학습 모드",
      mode: mode || "study",
      questions,
      isOfficialSet: false,
      originView: "variants",
      regenerateFn: () => startVariantQuiz(mode),
    });
  }

  function startCustomQuiz(config) {
    stopTimer();
    state.quiz = {
      id: config.id,
      title: config.title,
      subtitle: config.subtitle,
      mode: config.mode,
      questions: config.questions,
      isOfficialSet: Boolean(config.isOfficialSet),
      originView: config.originView || "exams",
      regenerateFn: config.regenerateFn || null,
      currentIndex: 0,
      answers: {},
      checked: {},
      submitted: false,
      elapsedSeconds: 0,
    };
    state.view = "quiz";

    if (config.mode === "mock") {
      state.timerInterval = setInterval(() => {
        if (!state.quiz || state.quiz.submitted) {
          stopTimer();
          return;
        }
        state.quiz.elapsedSeconds += 1;
        const timerEl = document.getElementById("quiz-timer-value");
        if (timerEl) timerEl.textContent = formatSeconds(state.quiz.elapsedSeconds);
      }, 1000);
    }

    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function ensureCustomQuestionStored(questionObj) {
    if (questionObj && questionObj.isVariant) {
      state.savedCustomQuestions[questionObj.id] = {
        ...questionObj,
        examYear: "기출변형",
        examTitle: questionObj.originTag || "자동 생성 기출변형",
      };
    }
  }

  function recordQuestionResult(questionObj, isCorrect, userAnswer) {
    const questionId = questionObj.id;
    state.solvedMap[questionId] = {
      correct: isCorrect,
      userAnswer: userAnswer,
      updatedAt: Date.now(),
    };
    if (!isCorrect) {
      ensureCustomQuestionStored(questionObj);
      if (!state.wrongIds.includes(questionId)) {
        state.wrongIds.unshift(questionId);
      }
    } else {
      state.wrongIds = state.wrongIds.filter((id) => id !== questionId);
      pruneUnusedCustomQuestions();
    }
    persistState();
    updateHeaderAndBadges();
  }

  function gradeCurrentStudyQuestion(revealOnly) {
    const quiz = state.quiz;
    if (!quiz) return;
    const q = quiz.questions[quiz.currentIndex];
    const inputEl = document.getElementById("quiz-answer-input");
    const userVal = inputEl ? inputEl.value : quiz.answers[q.id] || "";
    quiz.answers[q.id] = userVal;

    if (revealOnly) {
      quiz.checked[q.id] = { isCorrect: false, revealed: true };
      recordQuestionResult(q, false, userVal);
    } else {
      if (!userVal.trim()) {
        showToast("답안을 입력하거나 '모르겠어요 · 해설 보기'를 눌러주세요.");
        if (inputEl) inputEl.focus();
        return;
      }
      const isCorrect = checkAnswerMatch(q, userVal);
      quiz.checked[q.id] = { isCorrect, revealed: true };
      recordQuestionResult(q, isCorrect, userVal);
    }
    render();
  }

  function markSelfCorrect(questionId) {
    const quiz = state.quiz;
    if (!quiz) return;
    const q = quiz.questions.find((item) => item.id === questionId);
    if (!q) return;
    quiz.checked[questionId] = { isCorrect: true, revealed: true, selfGraded: true };
    recordQuestionResult(q, true, quiz.answers[questionId] || "");

    if (quiz.submitted && quiz.isOfficialSet) {
      saveMockExamScore(quiz);
    }
    showToast("정답으로 인정 처리되었습니다.");
    render();
  }

  function saveMockExamScore(quiz) {
    let correct = 0;
    quiz.questions.forEach((q) => {
      if (quiz.checked[q.id] && quiz.checked[q.id].isCorrect) correct += 1;
    });
    const score = Math.round((correct / quiz.questions.length) * 100);
    state.examScores[quiz.id] = {
      score,
      correct,
      total: quiz.questions.length,
      date: new Date().toISOString().slice(0, 10),
    };
    persistState();
  }

  function submitMockExam() {
    const quiz = state.quiz;
    if (!quiz) return;
    const inputEl = document.getElementById("quiz-answer-input");
    if (inputEl) {
      const curQ = quiz.questions[quiz.currentIndex];
      quiz.answers[curQ.id] = inputEl.value;
    }

    stopTimer();
    quiz.questions.forEach((q) => {
      const userVal = quiz.answers[q.id] || "";
      const isCorrect = checkAnswerMatch(q, userVal);
      quiz.checked[q.id] = { isCorrect, revealed: true };
      recordQuestionResult(q, isCorrect, userVal);
    });
    quiz.submitted = true;
    if (quiz.isOfficialSet) {
      saveMockExamScore(quiz);
    }
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function toggleBookmark(questionId) {
    if (state.bookmarkIds.includes(questionId)) {
      state.bookmarkIds = state.bookmarkIds.filter((id) => id !== questionId);
      pruneUnusedCustomQuestions();
      showToast("북마크에서 제거했습니다.");
    } else {
      if (state.quiz) {
        const found = state.quiz.questions.find((q) => q.id === questionId);
        if (found) ensureCustomQuestionStored(found);
      }
      state.bookmarkIds.unshift(questionId);
      showToast("북마크에 저장했습니다.");
    }
    persistState();
    render();
  }

  /* =========================================================
     Render Views
     ========================================================= */
  function renderHome() {
    const targetRound = getDefaultTargetRound(state.pinnedRoundId);
    const dday = calcDDay(targetRound.examDate);
    const applyD = calcDDay(targetRound.applyStart);

    const allQuestions = getAllQuestions();
    const solvedKeys = Object.keys(state.solvedMap);
    const solvedCount = solvedKeys.length;
    const correctCount = solvedKeys.filter((k) => state.solvedMap[k].correct).length;
    const accuracy = solvedCount > 0 ? Math.round((correctCount / solvedCount) * 100) : 0;
    const officialSolved = allQuestions.filter((q) => state.solvedMap[q.id]).length;
    const progressPct = allQuestions.length > 0 ? Math.round((officialSolved / allQuestions.length) * 100) : 0;

    const recentSets = EXAM_SETS.slice(0, 6);
    const allMnemonics = getAllMnemonics();
    const featuredMnemonics = allMnemonics.slice(0, 4);

    return `
      <section class="hero-grid" aria-label="2027 시험일정 디데이 및 학습 현황">
        <button type="button" class="dday-hero-card" id="open-schedule-card" aria-label="2027년 정보처리기사 실기 시험일정표 열기">
          <div class="dday-top-row">
            <span class="dday-kicker">
              <span class="pulse-dot" aria-hidden="true"></span>
              2027 정보처리기사 실기 일정
            </span>
            <span class="dday-click-hint">
              클릭하여 전체 일정표 보기
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
                <path d="M9 6L15 12L9 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </span>
          </div>

          <div class="dday-main-row">
            <div>
              <h1 class="dday-exam-name">${escapeHtml(targetRound.label)}</h1>
              <p class="dday-exam-date">
                필답형 본 시험일: <strong>${escapeHtml(targetRound.examDateLabel)}</strong> · 원서접수 ${escapeHtml(targetRound.applyRange)} (${escapeHtml(applyD.text)})
              </p>
            </div>
            <div class="dday-counter-box">
              <span class="dday-big">${escapeHtml(dday.text)}</span>
            </div>
          </div>

          <div class="dday-mini-strip">
            ${SCHEDULE_2027.rounds
              .map((r) => {
                const rd = calcDDay(r.examDate);
                const isTarget = r.id === targetRound.id;
                return `
                  <div class="dday-round-chip ${isTarget ? "is-target" : ""}">
                    <span class="dday-round-label">${escapeHtml(r.shortLabel)} · ${escapeHtml(rd.text)}</span>
                    <span class="dday-round-date">${escapeHtml(r.examDateLabel)}</span>
                  </div>
                `;
              })
              .join("")}
          </div>
        </button>

        <div class="stats-card">
          <div>
            <h2 class="stats-card-title">
              <span>나의 실기 학습 현황</span>
              <div style="display:flex;align-items:center;gap:6px;">
                <span class="year-tag">${officialSolved}/${allQuestions.length}</span>
                <button type="button" class="btn btn-danger-soft btn-sm" id="home-reset-all-btn" style="min-height:28px;padding:0 9px;font-size:0.74rem;">초기화</button>
              </div>
            </h2>
            <p class="section-desc" style="margin-top:4px;">합격 기준 60점(12/20문항)! 출제비중 랜덤 20문항과 변형문제로 실전 감각을 키우세요.</p>
          </div>

          <div class="stats-grid-3">
            <div class="stat-tile">
              <span class="stat-value is-primary">${solvedCount}</span>
              <span class="stat-label">누적 풀이</span>
            </div>
            <div class="stat-tile">
              <span class="stat-value is-success">${accuracy}%</span>
              <span class="stat-label">정답률</span>
            </div>
            <div class="stat-tile">
              <span class="stat-value is-danger">${state.wrongIds.length}</span>
              <span class="stat-label">오답노트</span>
            </div>
          </div>

          <div>
            <div style="display:flex;justify-content:space-between;font-size:0.78rem;color:var(--text-muted);margin-bottom:5px;">
              <span>기출 진도율 · 암기완료 두문자 ${state.memorizedMnemonicIds.length}/${allMnemonics.length}</span>
              <strong>${progressPct}%</strong>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${progressPct}%"></div>
            </div>
          </div>

          <div class="quick-actions-row">
            <button type="button" class="btn btn-primary" id="home-random-20-btn">실전 20문항 랜덤</button>
            <button type="button" class="btn btn-soft" data-nav="variants">기출변형 자동생성</button>
          </div>
        </div>
      </section>

      <section aria-label="최신 년도별 기출문제">
        <div class="section-header">
          <div>
            <h2 class="section-title">년도별 실기 기출문제 (회차당 20문항)</h2>
            <p class="section-desc">2023~2026년 실제 복원 기출 9개 회차(총 ${allQuestions.length}문항)와 출제비중 랜덤 20문항 풀이를 제공합니다.</p>
          </div>
          <button type="button" class="text-link-btn" data-nav="exams">전체 · 랜덤 20문항 →</button>
        </div>
        <div class="card-grid">
          ${recentSets.map(renderExamCard).join("")}
        </div>
      </section>

      <section aria-label="두문법칙 암기팁 미리보기">
        <div class="section-header">
          <div>
            <h2 class="section-title">실기 필수 두문법칙 암기팁 (${allMnemonics.length}종)</h2>
            <p class="section-desc">실기 단골 이론 ${allMnemonics.length}가지를 두문자와 블라인드 테스트로 빠르게 암기하세요.</p>
          </div>
          <button type="button" class="text-link-btn" data-go-mnemonics="true">${allMnemonics.length}종 암기장 전체 →</button>
        </div>
        <div class="mnemonic-preview-grid">
          ${featuredMnemonics.map((m) => renderMnemonicCard(m, false)).join("")}
        </div>
      </section>
    `;
  }

  function renderExamCard(exam) {
    const scoreRecord = state.examScores[exam.id];
    const solvedInSet = exam.questions.filter((q) => state.solvedMap[q.id]).length;
    return `
      <article class="exam-card">
        <div>
          <div class="exam-card-head">
            <div style="display:flex;gap:6px;align-items:center;">
              <span class="year-tag">${exam.year}년 ${escapeHtml(exam.round)}</span>
              <span class="difficulty-tag ${exam.difficultyClass}">난이도 ${escapeHtml(exam.difficulty)}</span>
            </div>
            <span style="font-size:0.78rem;color:var(--text-muted);font-weight:700;">${exam.questions.length}문항</span>
          </div>
          <h3 class="exam-card-title">${escapeHtml(exam.title)}</h3>
          <p class="exam-card-meta">${escapeHtml(exam.summary)}</p>
        </div>

        <div class="exam-card-score">
          <span>진행: <strong>${solvedInSet}/${exam.questions.length}</strong>문항</span>
          ${
            scoreRecord
              ? `<span style="color:${scoreRecord.score >= 60 ? "var(--success)" : "var(--danger)"};font-weight:800;">최근 모의 ${scoreRecord.score}점 (${scoreRecord.score >= 60 ? "합격" : "불합격"})</span>`
              : `<span>모의고사 미응시</span>`
          }
        </div>

        <div class="exam-card-actions">
          <button type="button" class="btn btn-soft btn-sm" data-start-exam="${exam.id}" data-mode="study">학습 모드</button>
          <button type="button" class="btn btn-primary btn-sm" data-start-exam="${exam.id}" data-mode="mock">실전 모의</button>
        </div>
      </article>
    `;
  }

  function renderExamsView() {
    const years = ["ALL", ...Array.from(new Set(EXAM_SETS.map((e) => e.year)))];
    const qText = state.examSearch.trim().toLowerCase();

    const filtered = EXAM_SETS.filter((e) => {
      const yearOk = state.selectedYear === "ALL" || String(e.year) === String(state.selectedYear);
      const searchOk =
        !qText ||
        e.title.toLowerCase().includes(qText) ||
        e.summary.toLowerCase().includes(qText) ||
        e.questions.some(
          (q) => q.subject.toLowerCase().includes(qText) || q.prompt.toLowerCase().includes(qText)
        );
      return yearOk && searchOk;
    });

    return `
      <section>
        <!-- Weighted Random 20-Question Builder -->
        <div class="builder-card">
          <div class="builder-header">
            <div>
              <span class="builder-kicker">실제 시험 과목별 출제비중 반영</span>
              <h1 class="builder-title">연도 · 과목별 랜덤 20문항 실전 출제</h1>
            </div>
            <span class="year-tag">20문항 · 문항당 5점 · 60점 합격</span>
          </div>

          <div class="weight-bar" aria-label="실기 출제비중 배분">
            <div class="weight-seg-prog" style="width:45%" title="프로그래밍 45% (9문항)"></div>
            <div class="weight-seg-db" style="width:20%" title="DB·SQL 20% (4문항)"></div>
            <div class="weight-seg-sw" style="width:20%" title="SW공학·테스트 20% (4문항)"></div>
            <div class="weight-seg-net" style="width:15%" title="네트워크·보안 15% (3문항)"></div>
          </div>
          <div class="weight-legend">
            ${EXAM_WEIGHT_DISTRIBUTION.map((w, idx) => {
              const colors = ["#2563eb", "#0ea5e9", "#7c3aed", "#f59e0b"];
              return `<span class="weight-legend-item"><span class="legend-dot" style="background:${colors[idx]}"></span>${escapeHtml(w.label)} <strong>${w.count}문항(${w.pct}%)</strong></span>`;
            }).join("")}
          </div>

          <div class="builder-grid">
            <div class="field-group">
              <label class="field-label" for="rand-year-select">출제 연도 범위</label>
              <select id="rand-year-select" class="field-select">
                <option value="ALL" ${state.randYear === "ALL" ? "selected" : ""}>전체 연도 (2023 ~ 2026)</option>
                ${years
                  .filter((y) => y !== "ALL")
                  .map(
                    (y) =>
                      `<option value="${y}" ${String(state.randYear) === String(y) ? "selected" : ""}>${y}년 기출 중심 (부족분 보충)</option>`
                  )
                  .join("")}
              </select>
            </div>

            <div class="field-group">
              <label class="field-label" for="rand-subject-select">출제 과목 선택</label>
              <select id="rand-subject-select" class="field-select">
                <option value="ALL" ${state.randSubject === "ALL" ? "selected" : ""}>전체 과목 (실전 출제비중 배분)</option>
                <option value="programming" ${state.randSubject === "programming" ? "selected" : ""}>프로그래밍 (C · Java · Python)</option>
                <option value="db" ${state.randSubject === "db" ? "selected" : ""}>데이터베이스 · SQL</option>
                <option value="sw" ${state.randSubject === "sw" ? "selected" : ""}>SW공학 · 설계 · 테스트</option>
                <option value="netsec" ${state.randSubject === "netsec" ? "selected" : ""}>네트워크 · 정보보안</option>
              </select>
            </div>

            <div class="field-group">
              <label class="field-label" for="rand-count-select">문항 수</label>
              <select id="rand-count-select" class="field-select">
                <option value="20" ${Number(state.randCount) === 20 ? "selected" : ""}>20문항 (실전 표준)</option>
                <option value="10" ${Number(state.randCount) === 10 ? "selected" : ""}>10문항 (빠른 연습)</option>
              </select>
            </div>
          </div>

          <div class="builder-actions">
            <button type="button" class="btn btn-soft" id="start-rand-study-btn">랜덤 학습 모드 시작</button>
            <button type="button" class="btn btn-primary" id="start-rand-mock-btn">랜덤 실전 모의고사</button>
          </div>
        </div>

        <!-- Year-by-year Static Official Sets -->
        <div class="section-header">
          <div>
            <h2 class="section-title">회차별 복원 기출문제 (각 20문항 · 100점)</h2>
            <p class="section-desc">실제 출제된 복원 기출을 회차당 20문항(문항당 5점, 60점 이상 합격)으로 구성했습니다. (큐넷 실기 문제지 비공개 정책에 따른 복원 기준)</p>
          </div>
        </div>

        <div class="summary-toolbar">
          <div class="search-input-wrap">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
              <circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="2"/>
              <path d="M20 20L16.5 16.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
            <input type="search" class="search-input" id="exam-search-input" value="${escapeHtml(state.examSearch)}" placeholder="연도, 과목, 키워드 검색 (예: 포인터, SQL, 서브네팅)" />
          </div>
        </div>

        <div class="pill-scroller" role="tablist" aria-label="출제 연도 필터">
          ${years
            .map((yr) => {
              const active = String(state.selectedYear) === String(yr);
              return `<button type="button" class="filter-pill ${active ? "active" : ""}" data-filter-year="${yr}">${yr === "ALL" ? "전체 연도" : yr + "년"}</button>`;
            })
            .join("")}
        </div>

        ${
          filtered.length > 0
            ? `<div class="card-grid">${filtered.map(renderExamCard).join("")}</div>`
            : `<div class="empty-state"><h3>검색 조건에 맞는 기출 회차가 없습니다</h3><p>다른 연도나 키워드로 검색해 보세요.</p></div>`
        }
      </section>
    `;
  }

  function renderVariantsView() {
    const pv = state.previewVariant;
    const pvTable = pv.table
      ? `
        <div class="table-scroll">
          <table class="data-table">
            <thead><tr>${pv.table.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead>
            <tbody>
              ${pv.table.rows.map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`).join("")}
            </tbody>
          </table>
        </div>
      `
      : "";
    const pvCode = pv.code
      ? `
        <div class="code-block-wrap">
          <div class="code-block-header">
            <span>${escapeHtml(pv.codeLang || "CODE")}</span>
            <span>실시간 자동 변형 코드</span>
          </div>
          <pre class="code-block"><code>${escapeHtml(pv.code)}</code></pre>
        </div>
      `
      : "";

    return `
      <section>
        <div class="variant-hero">
          <span class="dday-kicker" style="background:rgba(255,255,255,0.16);">무한 자동 출제 엔진</span>
          <h1>기출변형 문제 자동 생성기</h1>
          <p>기출문제의 핵심 로직은 유지하면서 숫자·배열·문자열·SQL 테이블·서브넷 IP를 매번 새로 변형해 정답과 해설까지 자동 생성합니다.</p>
        </div>

        <div class="builder-card" style="border-color:var(--violet-border);">
          <div class="builder-header">
            <div>
              <span class="builder-kicker" style="background:var(--violet-soft);color:var(--violet);">맞춤 기출변형 세트 생성</span>
              <h2 class="builder-title">영역·문항 수를 선택하고 즉시 풀어보세요</h2>
            </div>
          </div>

          <div class="builder-grid" style="grid-template-columns:repeat(auto-fit, minmax(220px, 1fr));">
            <div class="field-group">
              <label class="field-label" for="var-category-select">변형 출제 영역</label>
              <select id="var-category-select" class="field-select">
                <option value="ALL" ${state.varCategory === "ALL" ? "selected" : ""}>전체 과목 (실전 출제비중 자동 배분)</option>
                <option value="c-only" ${state.varCategory === "c-only" ? "selected" : ""}>C 언어 집중 (포인터·비트·재귀·switch·문자열)</option>
                <option value="java-only" ${state.varCategory === "java-only" ? "selected" : ""}>Java 집중 (업캐스팅 바인딩·static·예외)</option>
                <option value="python-only" ${state.varCategory === "python-only" ? "selected" : ""}>Python 집중 (슬라이싱·set·map/filter·pop)</option>
                <option value="db" ${state.varCategory === "db" ? "selected" : ""}>DB · SQL 집중 (GROUP BY·JOIN·NULL·정규화)</option>
                <option value="netsec" ${state.varCategory === "netsec" ? "selected" : ""}>네트워크 · 보안 집중 (서브네팅·호스트·chmod·공격)</option>
                <option value="sw" ${state.varCategory === "sw" ? "selected" : ""}>SW공학 · 테스트 집중 (순환복잡도·결합/응집·GoF)</option>
              </select>
            </div>

            <div class="field-group">
              <label class="field-label" for="var-count-select">자동 생성 문항 수</label>
              <select id="var-count-select" class="field-select">
                <option value="20" ${Number(state.varCount) === 20 ? "selected" : ""}>20문항 (실전 변형 모의고사)</option>
                <option value="10" ${Number(state.varCount) === 10 ? "selected" : ""}>10문항 (집중 트레이닝)</option>
                <option value="5" ${Number(state.varCount) === 5 ? "selected" : ""}>5문항 (미니 퀴즈)</option>
              </select>
            </div>
          </div>

          <div class="builder-actions">
            <button type="button" class="btn btn-soft" id="start-var-study-btn">변형 학습 모드 생성</button>
            <button type="button" class="btn btn-primary" id="start-var-mock-btn">변형 실전 모의고사</button>
          </div>
        </div>

        <!-- Live Single Variant Preview -->
        <div class="live-preview-card">
          <div class="section-header" style="margin-bottom:12px;">
            <div>
              <span class="q-type-badge">${escapeHtml(pv.originTag || "자동 변형 미리보기")}</span>
              <h2 class="section-title" style="margin-top:6px;font-size:1.05rem;">실시간 1문항 자동 변형 미리보기</h2>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-sm" data-preview-cat="programming">코드 변형</button>
              <button type="button" class="btn btn-outline btn-sm" data-preview-cat="db">SQL 변형</button>
              <button type="button" class="btn btn-outline btn-sm" data-preview-cat="netsec">서브네팅·보안</button>
              <button type="button" class="btn btn-soft btn-sm" id="refresh-preview-btn">🔄 새 숫자·코드 변형</button>
            </div>
          </div>

          <p class="question-prompt">${formatPromptText(pv.prompt)}</p>
          ${pvTable}
          ${pvCode}

          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
            <button type="button" class="btn btn-primary btn-sm" id="toggle-preview-ans-btn">
              ${state.previewShowAnswer ? "정답 · 해설 숨기기" : "자동 계산된 정답 · 해설 확인"}
            </button>
          </div>

          ${
            state.previewShowAnswer
              ? `
                <div class="feedback-card is-neutral" style="margin-top:12px;">
                  <div class="official-answer">자동 계산 정답: ${escapeHtml(pv.answer)}</div>
                  <p class="explanation-text">${escapeHtml(pv.explanation)}</p>
                  ${pv.tip ? `<div class="tip-callout"><strong>💡 풀이 팁:</strong> ${escapeHtml(pv.tip)}</div>` : ""}
                </div>
              `
              : ""
          }
        </div>
      </section>
    `;
  }

  function renderQuizView() {
    const quiz = state.quiz;
    if (!quiz) {
      state.view = "exams";
      return renderExamsView();
    }

    const q = quiz.questions[quiz.currentIndex];
    const total = quiz.questions.length;
    const userVal = quiz.answers[q.id] || "";
    const checkState = quiz.checked[q.id];
    const isBookmarked = state.bookmarkIds.includes(q.id);
    const showFeedback = (quiz.mode === "study" && checkState && checkState.revealed) || quiz.submitted;

    let resultBannerHtml = "";
    if (quiz.submitted) {
      let correct = 0;
      quiz.questions.forEach((item) => {
        if (quiz.checked[item.id] && quiz.checked[item.id].isCorrect) correct += 1;
      });
      const score = Math.round((correct / total) * 100);
      const passed = score >= 60;
      resultBannerHtml = `
        <div class="result-banner">
          <span class="result-badge ${passed ? "pass" : "fail"}">${passed ? "합격 기준 충족 (60점 이상)" : "불합격 (오답 복습 필요)"}</span>
          <p class="result-score-big">${score}점</p>
          <p class="section-desc" style="margin:6px 0 14px;">총 ${total}문항 중 <strong>${correct}문항 정답</strong> · 소요 시간 ${formatSeconds(quiz.elapsedSeconds)}</p>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" data-exit-quiz="${quiz.originView}">목록으로</button>
            <button type="button" class="btn btn-primary btn-sm" data-retry-quiz="true">${quiz.regenerateFn ? "새 랜덤/변형 세트 다시 풀기" : "다시 풀기"}</button>
            ${state.wrongIds.length > 0 ? `<button type="button" class="btn btn-soft btn-sm" data-nav="review">오답노트 확인</button>` : ""}
          </div>
        </div>
      `;
    }

    const tableHtml = q.table
      ? `
        <div class="table-scroll">
          <table class="data-table">
            <thead><tr>${q.table.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead>
            <tbody>
              ${q.table.rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`).join("")}
            </tbody>
          </table>
        </div>
      `
      : "";

    const codeHtml = q.code
      ? `
        <div class="code-block-wrap">
          <div class="code-block-header">
            <span>${escapeHtml(q.codeLang || "CODE")}</span>
            <span>${q.isVariant ? "자동 변형 코드" : "실행 결과 / 구문 확인"}</span>
          </div>
          <pre class="code-block"><code>${escapeHtml(q.code)}</code></pre>
        </div>
      `
      : "";

    const feedbackHtml = showFeedback
      ? `
        <div class="feedback-card ${checkState && checkState.isCorrect ? "is-correct" : "is-wrong"}">
          <div class="feedback-status">
            <span>${checkState && checkState.isCorrect ? "✓ 정답입니다!" : "✕ 오답입니다 (오답노트에 자동 저장됨)"}</span>
            ${
              checkState && !checkState.isCorrect
                ? `<button type="button" class="btn btn-outline btn-sm" data-self-correct="${q.id}">자가채점: 정답 인정</button>`
                : ""
            }
          </div>
          <div class="official-answer">모범 정답: ${escapeHtml(q.answer)}</div>
          <p class="explanation-text">${escapeHtml(q.explanation)}</p>
          ${
            q.tip
              ? `<div class="tip-callout"><strong>💡 암기 · 풀이 팁:</strong> ${escapeHtml(q.tip)}</div>`
              : ""
          }
        </div>
      `
      : "";

    return `
      <section>
        <div class="quiz-topbar">
          <div class="quiz-title-group">
            <button type="button" class="back-icon-btn" data-exit-quiz="${quiz.originView}" aria-label="돌아가기">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M15 18L9 12L15 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </button>
            <div>
              <strong style="display:block;font-size:0.95rem;">${escapeHtml(quiz.title)}</strong>
              <span style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(quiz.subtitle)}</span>
            </div>
          </div>

          <div class="quiz-meta-pills">
            ${
              quiz.mode === "mock"
                ? `<span class="timer-pill">⏱ <span id="quiz-timer-value">${formatSeconds(quiz.elapsedSeconds)}</span></span>`
                : ""
            }
            <span class="year-tag">${quiz.currentIndex + 1} / ${total}</span>
            ${
              quiz.mode === "mock" && !quiz.submitted
                ? `<button type="button" class="btn btn-primary btn-sm" id="submit-mock-btn">답안 제출 · 채점</button>`
                : ""
            }
          </div>
        </div>

        ${resultBannerHtml}

        <div class="quiz-layout">
          <article class="question-card">
            <div class="question-header">
              <div class="question-badges">
                <span class="q-num-badge">문제 ${quiz.currentIndex + 1}</span>
                <span class="q-type-badge">${escapeHtml(q.type)}</span>
                <span class="q-subject-badge">${escapeHtml(q.subject)}</span>
                ${q.examYear ? `<span class="q-subject-badge">${escapeHtml(q.examYear)}년</span>` : ""}
              </div>
              <button type="button" class="bookmark-btn ${isBookmarked ? "is-active" : ""}" data-toggle-bookmark="${q.id}" aria-label="북마크 저장">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="${isBookmarked ? "currentColor" : "none"}">
                  <path d="M19 21L12 16L5 21V5C5 3.9 5.9 3 7 3H17C18.1 3 19 3.9 19 5V21Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
                </svg>
              </button>
            </div>

            <p class="question-prompt">${formatPromptText(q.prompt)}</p>
            ${tableHtml}
            ${codeHtml}

            <div class="answer-box">
              <label class="answer-label" for="quiz-answer-input">주관식 답안 입력 (대소문자·공백 유연 채점)</label>
              <input
                type="text"
                id="quiz-answer-input"
                class="answer-input"
                value="${escapeHtml(userVal)}"
                placeholder="정답을 입력하세요..."
                autocomplete="off"
                ${quiz.submitted ? "readonly" : ""}
              />

              ${
                quiz.mode === "study"
                  ? `
                    <div class="answer-actions">
                      <button type="button" class="btn btn-primary" id="study-check-btn">정답 확인</button>
                      <button type="button" class="btn btn-outline" id="study-reveal-btn">모르겠어요 · 해설 보기</button>
                    </div>
                  `
                  : !quiz.submitted
                    ? `<p style="margin:0;font-size:0.8rem;color:var(--text-muted);">입력한 답안은 자동 저장됩니다. 모든 문항 작성 후 '답안 제출 · 채점'을 누르세요.</p>`
                    : ""
              }
            </div>

            ${feedbackHtml}

            <div class="quiz-nav-footer">
              <button type="button" class="btn btn-outline btn-sm" id="prev-q-btn" ${quiz.currentIndex === 0 ? "disabled" : ""}>← 이전 문항</button>
              <span style="font-size:0.82rem;color:var(--text-muted);font-weight:700;">${quiz.currentIndex + 1} / ${total}</span>
              ${
                quiz.currentIndex < total - 1
                  ? `<button type="button" class="btn btn-primary btn-sm" id="next-q-btn">다음 문항 →</button>`
                  : quiz.mode === "mock" && !quiz.submitted
                    ? `<button type="button" class="btn btn-success btn-sm" id="submit-mock-footer-btn">최종 제출하기</button>`
                    : `<button type="button" class="btn btn-soft btn-sm" data-exit-quiz="${quiz.originView}">완료 · 목록으로</button>`
              }
            </div>
          </article>

          <aside class="omr-panel" aria-label="문항 이동 OMR">
            <div class="omr-title">
              <span>문항 빠른 이동</span>
              <span style="font-size:0.76rem;color:var(--text-muted);">${Object.keys(quiz.answers).filter((k) => (quiz.answers[k] || "").trim()).length}/${total} 입력</span>
            </div>
            <div class="omr-grid">
              ${quiz.questions
                .map((item, idx) => {
                  const st = quiz.checked[item.id];
                  const answered = Boolean((quiz.answers[item.id] || "").trim());
                  let cls = "omr-btn";
                  if (idx === quiz.currentIndex) cls += " is-current";
                  if (st && st.revealed) {
                    cls += st.isCorrect ? " is-correct" : " is-wrong";
                  } else if (answered) {
                    cls += " is-answered";
                  }
                  return `<button type="button" class="${cls}" data-jump-q="${idx}">${idx + 1}</button>`;
                })
                .join("")}
            </div>
            ${
              quiz.mode === "mock" && !quiz.submitted
                ? `<button type="button" class="btn btn-primary" style="width:100%;" id="submit-mock-omr-btn">전체 채점하기</button>`
                : ""
            }
          </aside>
        </div>
      </section>
    `;
  }

  function renderMnemonicCard(m, isBlind) {
    const mid = m.id || m.acronym;
    const isDone = state.memorizedMnemonicIds.includes(mid);
    return `
      <article class="mnemonic-card ${isBlind ? "blind-mode" : ""} ${isDone ? "is-memorized" : ""}">
        <div class="mnemonic-head">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span class="mnemonic-category">${escapeHtml(m.category)}</span>
            ${m.subjectName ? `<span style="font-size:0.74rem;color:var(--text-muted);font-weight:700;">${escapeHtml(m.subjectName)}</span>` : ""}
          </div>
          <button type="button" class="mnemonic-done-btn ${isDone ? "is-done" : ""}" data-toggle-memorized="${escapeHtml(mid)}">
            ${isDone ? "✓ 암기완료" : "암기 체크"}
          </button>
        </div>
        <h3 style="margin:0 0 6px;font-size:0.94rem;font-weight:800;">${escapeHtml(m.title)}</h3>
        <p class="mnemonic-acronym"><mark>${escapeHtml(m.acronym)}</mark></p>
        <p class="mnemonic-story">${escapeHtml(m.story)}</p>
        <div class="mnemonic-items">
          ${m.items
            .map(
              (item) => `
                <span class="mnemonic-chip ${isBlind ? "is-hidden" : ""}" data-reveal-chip="true">
                  <b>${escapeHtml(item.head)}</b>${escapeHtml(item.body)}
                </span>
              `
            )
            .join("")}
        </div>
      </article>
    `;
  }

  function renderSummaryView() {
    const q = state.summarySearch.trim().toLowerCase();
    const allMnemonics = getAllMnemonics();
    const memCount = state.memorizedMnemonicIds.length;

    let contentHtml = "";
    if (state.summaryTab === "subjects") {
      const subjects = SUBJECT_SUMMARIES.filter(
        (s) => state.selectedSubjectId === "ALL" || s.id === state.selectedSubjectId
      );

      const blocks = subjects
        .map((subj) => {
          const matchedTopics = subj.topics.filter((t) => {
            if (!q) return true;
            const hay = [
              subj.name,
              t.title,
              ...(t.bullets || []),
              t.mnemonic ? t.mnemonic.acronym + " " + t.mnemonic.story : "",
            ]
              .join(" ")
              .toLowerCase();
            return hay.includes(q);
          });

          if (matchedTopics.length === 0) return "";

          return `
            <div style="margin-bottom:22px;">
              <div class="section-header" style="margin-bottom:10px;">
                <div>
                  <h2 class="section-title" style="font-size:1.1rem;">${escapeHtml(subj.name)}</h2>
                  <p class="section-desc">${escapeHtml(subj.desc)}</p>
                </div>
              </div>
              <div class="subject-accordion">
                ${matchedTopics
                  .map((t) => {
                    const isOpen = Boolean(state.openTopicIds[t.id]) || Boolean(q);
                    return `
                      <article class="topic-card ${isOpen ? "is-open" : ""}">
                        <button type="button" class="topic-header" data-toggle-topic="${t.id}">
                          <div class="topic-title-wrap">
                            <div class="topic-badges">
                              <span class="freq-badge ${t.freq}">${escapeHtml(t.freqLabel)}</span>
                              ${t.mnemonic ? `<span class="mnemonic-category">두문법칙 포함</span>` : ""}
                            </div>
                            <h3 class="topic-title">${escapeHtml(t.title)}</h3>
                          </div>
                          <svg class="topic-chevron" width="20" height="20" viewBox="0 0 24 24" fill="none">
                            <path d="M6 9L12 15L18 9" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
                          </svg>
                        </button>
                        <div class="topic-body">
                          ${
                            t.bullets
                              ? `<ul class="summary-list">${t.bullets.map((b) => `<li>${b}</li>`).join("")}</ul>`
                              : ""
                          }
                          ${
                            t.table
                              ? `
                                <div class="table-scroll" style="margin-top:14px;">
                                  <table class="data-table">
                                    <thead><tr>${t.table.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead>
                                    <tbody>
                                      ${t.table.rows.map((row) => `<tr>${row.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`).join("")}
                                    </tbody>
                                  </table>
                                </div>
                              `
                              : ""
                          }
                          ${
                            t.mnemonic
                              ? `<div style="margin-top:14px;">${renderMnemonicCard(t.mnemonic, false)}</div>`
                              : ""
                          }
                        </div>
                      </article>
                    `;
                  })
                  .join("")}
              </div>
            </div>
          `;
        })
        .filter(Boolean)
        .join("");

      contentHtml =
        blocks ||
        `<div class="empty-state"><h3>일치하는 요약 항목이 없습니다</h3><p>다른 키워드(예: 정규화, 응집도, 포인터, OSPF)로 검색해 보세요.</p></div>`;
    } else {
      const filteredM = allMnemonics.filter((m) => {
        const mid = m.id || m.acronym;
        const subjOk = state.selectedSubjectId === "ALL" || m.subjectId === state.selectedSubjectId;
        const memOk = !state.onlyUnmemorized || !state.memorizedMnemonicIds.includes(mid);
        const textOk =
          !q ||
          (m.title + " " + m.acronym + " " + m.story + " " + m.category).toLowerCase().includes(q);
        return subjOk && memOk && textOk;
      });

      contentHtml = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px;padding:12px 14px;border-radius:14px;background:var(--amber-soft);border:1px solid var(--amber-border);">
          <div style="font-size:0.85rem;">
            <strong style="color:var(--amber);">💡 실기 두문법칙 암기장 (${memCount}/${allMnemonics.length} 암기완료)</strong>
            <span style="display:block;color:var(--text-secondary);font-size:0.8rem;">가리기 모드를 켜면 세부 용어가 흐려집니다. 터치해서 확인하고 '암기 체크'로 관리하세요!</span>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn ${state.onlyUnmemorized ? "btn-primary" : "btn-outline"} btn-sm" id="toggle-unmem-btn">
              ${state.onlyUnmemorized ? "미암기만 ON" : "미암기만 보기"}
            </button>
            <button type="button" class="btn ${state.blindMode ? "btn-primary" : "btn-outline"} btn-sm" id="toggle-blind-btn">
              ${state.blindMode ? "가리기 모드 ON" : "가리기 모드 OFF"}
            </button>
          </div>
        </div>

        ${
          filteredM.length > 0
            ? `<div class="mnemonic-preview-grid">${filteredM.map((m) => renderMnemonicCard(m, state.blindMode)).join("")}</div>`
            : `<div class="empty-state"><h3>조건에 맞는 두문법칙이 없습니다</h3><p>필터나 '미암기만 보기' 옵션을 조정해 보세요.</p></div>`
        }
      `;
    }

    return `
      <section>
        <div class="section-header">
          <div>
            <h1 class="section-title" style="font-size:1.35rem;">과목별 요약집 · 두문법칙 암기팁</h1>
            <p class="section-desc">실기 6대 핵심 과목 상세 정리와 단골 두문자 암기팁 ${allMnemonics.length}종을 한곳에서 학습하세요.</p>
          </div>
        </div>

        <div class="summary-toolbar">
          <div class="segmented-tabs" role="tablist">
            <button type="button" class="seg-btn ${state.summaryTab === "subjects" ? "active" : ""}" data-summary-tab="subjects">과목별 상세 요약</button>
            <button type="button" class="seg-btn ${state.summaryTab === "mnemonics" ? "active" : ""}" data-summary-tab="mnemonics">두문법칙 모아보기 (${allMnemonics.length})</button>
          </div>

          <div class="search-input-wrap">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
              <circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="2"/>
              <path d="M20 20L16.5 16.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
            <input type="search" class="search-input" id="summary-search-input" value="${escapeHtml(state.summarySearch)}" placeholder="핵심 용어·두문자 검색 (예: 도부이결다조, 상점비환, 언커리시)" />
          </div>
        </div>

        <div class="pill-scroller">
          <button type="button" class="filter-pill ${state.selectedSubjectId === "ALL" ? "active" : ""}" data-filter-subject="ALL">전체 과목</button>
          ${SUBJECT_SUMMARIES.map(
            (s) =>
              `<button type="button" class="filter-pill ${state.selectedSubjectId === s.id ? "active" : ""}" data-filter-subject="${s.id}">${escapeHtml(s.shortName)}</button>`
          ).join("")}
        </div>

        ${contentHtml}
      </section>
    `;
  }

  function renderReviewView() {
    const allMap = getQuestionLookupMap();
    const targetIds = state.reviewTab === "wrong" ? state.wrongIds : state.bookmarkIds;
    const items = targetIds.map((id) => allMap[id]).filter(Boolean);

    return `
      <section>
        <div class="section-header">
          <div>
            <h1 class="section-title" style="font-size:1.35rem;">오답노트 · 북마크</h1>
            <p class="section-desc">틀린 문제와 중요 표시한 문제(기출·기출변형 모두 포함)를 복습하거나 초기화할 수 있습니다.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${
              items.length > 0
                ? `<button type="button" class="btn btn-primary btn-sm" id="start-review-quiz-btn">${state.reviewTab === "wrong" ? "오답" : "북마크"} ${items.length}문항 집중 풀기</button>`
                : ""
            }
          </div>
        </div>

        <div class="summary-toolbar">
          <div class="segmented-tabs">
            <button type="button" class="seg-btn ${state.reviewTab === "wrong" ? "active" : ""}" data-review-tab="wrong">오답노트 (${state.wrongIds.length})</button>
            <button type="button" class="seg-btn ${state.reviewTab === "bookmark" ? "active" : ""}" data-review-tab="bookmark">북마크 (${state.bookmarkIds.length})</button>
          </div>

          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${
              state.reviewTab === "wrong" && state.wrongIds.length > 0
                ? `<button type="button" class="btn btn-danger-soft btn-sm" id="reset-wrong-btn">오답노트 비우기</button>`
                : ""
            }
            ${
              state.reviewTab === "bookmark" && state.bookmarkIds.length > 0
                ? `<button type="button" class="btn btn-danger-soft btn-sm" id="reset-bookmark-btn">북마크 비우기</button>`
                : ""
            }
            <button type="button" class="btn btn-outline btn-sm" id="review-reset-all-btn">전체 학습 현황 초기화</button>
          </div>
        </div>

        ${
          items.length === 0
            ? `
              <div class="empty-state">
                <h3>${state.reviewTab === "wrong" ? "저장된 오답이 없습니다" : "북마크한 문항이 없습니다"}</h3>
                <p>${state.reviewTab === "wrong" ? "기출·변형 문제를 풀고 틀린 문항이 생기면 이곳에 자동으로 정리됩니다." : "문항 우측 상단 북마크 아이콘을 눌러 중요한 문제를 저장해 보세요."}</p>
                <button type="button" class="btn btn-primary" data-nav="exams">기출문제 풀러 가기</button>
              </div>
            `
            : `
              <div class="card-grid">
                ${items
                  .map(
                    (q) => `
                      <article class="exam-card">
                        <div>
                          <div class="exam-card-head">
                            <span class="year-tag">${escapeHtml(q.examYear || "기출")} · ${escapeHtml(q.subject)}</span>
                            <span class="q-type-badge">${escapeHtml(q.type)}</span>
                          </div>
                          <h3 class="exam-card-title" style="font-size:0.95rem;">${escapeHtml(q.prompt.slice(0, 72))}${q.prompt.length > 72 ? "..." : ""}</h3>
                          <p class="exam-card-meta">모범 정답: <strong style="color:var(--primary)">${escapeHtml(q.answer)}</strong></p>
                        </div>
                        <div class="exam-card-actions">
                          <button type="button" class="btn btn-soft btn-sm" data-solve-single="${q.id}">다시 풀기</button>
                          <button type="button" class="btn btn-danger-soft btn-sm" data-remove-review="${q.id}">목록에서 삭제</button>
                        </div>
                      </article>
                    `
                  )
                  .join("")}
              </div>
            `
        }
      </section>
    `;
  }

  function render() {
    applyTheme();
    updateHeaderAndBadges();

    const main = document.getElementById("app-main");
    if (!main) return;

    let html = "";
    if (state.view === "home") html = renderHome();
    else if (state.view === "exams") html = renderExamsView();
    else if (state.view === "variants") html = renderVariantsView();
    else if (state.view === "quiz") html = renderQuizView();
    else if (state.view === "summary") html = renderSummaryView();
    else if (state.view === "review") html = renderReviewView();

    main.innerHTML = html;
    bindDynamicEvents();
  }

  function bindDynamicEvents() {
    const scheduleCard = document.getElementById("open-schedule-card");
    if (scheduleCard) scheduleCard.addEventListener("click", openScheduleModal);

    // Home quick buttons
    const homeResetBtn = document.getElementById("home-reset-all-btn");
    if (homeResetBtn) {
      homeResetBtn.addEventListener("click", () => {
        openConfirmModal(
          "전체 학습 현황을 초기화할까요?",
          "지금까지 풀이한 기록, 모의고사 점수, 오답노트, 북마크, 두문법칙 암기 체크가 모두 삭제됩니다.",
          resetAllProgress
        );
      });
    }

    const homeRand20Btn = document.getElementById("home-random-20-btn");
    if (homeRand20Btn) {
      homeRand20Btn.addEventListener("click", () => {
        state.randYear = "ALL";
        state.randSubject = "ALL";
        state.randCount = 20;
        startWeightedRandomQuiz("mock");
      });
    }

    // Weighted Random 20Q selects & start buttons
    const randYearSel = document.getElementById("rand-year-select");
    if (randYearSel) randYearSel.addEventListener("change", (e) => (state.randYear = e.target.value));

    const randSubjSel = document.getElementById("rand-subject-select");
    if (randSubjSel) randSubjSel.addEventListener("change", (e) => (state.randSubject = e.target.value));

    const randCntSel = document.getElementById("rand-count-select");
    if (randCntSel) randCntSel.addEventListener("change", (e) => (state.randCount = Number(e.target.value)));

    const startRandStudy = document.getElementById("start-rand-study-btn");
    if (startRandStudy) startRandStudy.addEventListener("click", () => startWeightedRandomQuiz("study"));

    const startRandMock = document.getElementById("start-rand-mock-btn");
    if (startRandMock) startRandMock.addEventListener("click", () => startWeightedRandomQuiz("mock"));

    // Variant generator tab controls
    const varCatSel = document.getElementById("var-category-select");
    if (varCatSel) varCatSel.addEventListener("change", (e) => (state.varCategory = e.target.value));

    const varCntSel = document.getElementById("var-count-select");
    if (varCntSel) varCntSel.addEventListener("change", (e) => (state.varCount = Number(e.target.value)));

    const startVarStudy = document.getElementById("start-var-study-btn");
    if (startVarStudy) startVarStudy.addEventListener("click", () => startVariantQuiz("study"));

    const startVarMock = document.getElementById("start-var-mock-btn");
    if (startVarMock) startVarMock.addEventListener("click", () => startVariantQuiz("mock"));

    const refreshPreview = document.getElementById("refresh-preview-btn");
    if (refreshPreview) {
      refreshPreview.addEventListener("click", () => {
        const curCat = state.previewVariant ? state.previewVariant.category : "programming";
        state.previewVariant = generateOneVariant(curCat);
        state.previewShowAnswer = false;
        render();
      });
    }

    const togglePreviewAns = document.getElementById("toggle-preview-ans-btn");
    if (togglePreviewAns) {
      togglePreviewAns.addEventListener("click", () => {
        state.previewShowAnswer = !state.previewShowAnswer;
        render();
      });
    }

    // Search inputs
    const examSearch = document.getElementById("exam-search-input");
    if (examSearch) {
      examSearch.addEventListener("input", (e) => {
        const pos = e.target.selectionStart;
        state.examSearch = e.target.value;
        render();
        const el = document.getElementById("exam-search-input");
        if (el) {
          el.focus();
          el.setSelectionRange(pos, pos);
        }
      });
    }

    const summarySearch = document.getElementById("summary-search-input");
    if (summarySearch) {
      summarySearch.addEventListener("input", (e) => {
        const pos = e.target.selectionStart;
        state.summarySearch = e.target.value;
        render();
        const el = document.getElementById("summary-search-input");
        if (el) {
          el.focus();
          el.setSelectionRange(pos, pos);
        }
      });
    }

    // Quiz controls
    const answerInput = document.getElementById("quiz-answer-input");
    if (answerInput && state.quiz) {
      const curQ = state.quiz.questions[state.quiz.currentIndex];
      answerInput.addEventListener("input", (e) => {
        if (state.quiz) state.quiz.answers[curQ.id] = e.target.value;
      });
      answerInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && state.quiz && state.quiz.mode === "study") {
          e.preventDefault();
          gradeCurrentStudyQuestion(false);
        }
      });
    }

    const studyCheckBtn = document.getElementById("study-check-btn");
    if (studyCheckBtn) studyCheckBtn.addEventListener("click", () => gradeCurrentStudyQuestion(false));

    const studyRevealBtn = document.getElementById("study-reveal-btn");
    if (studyRevealBtn) studyRevealBtn.addEventListener("click", () => gradeCurrentStudyQuestion(true));

    ["submit-mock-btn", "submit-mock-footer-btn", "submit-mock-omr-btn"].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) btn.addEventListener("click", submitMockExam);
    });

    const prevBtn = document.getElementById("prev-q-btn");
    if (prevBtn) {
      prevBtn.addEventListener("click", () => {
        if (state.quiz && state.quiz.currentIndex > 0) {
          state.quiz.currentIndex -= 1;
          render();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      });
    }

    const nextBtn = document.getElementById("next-q-btn");
    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        if (state.quiz && state.quiz.currentIndex < state.quiz.questions.length - 1) {
          state.quiz.currentIndex += 1;
          render();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      });
    }

    // Mnemonic toolbar toggles
    const blindBtn = document.getElementById("toggle-blind-btn");
    if (blindBtn) {
      blindBtn.addEventListener("click", () => {
        state.blindMode = !state.blindMode;
        render();
      });
    }

    const unmemBtn = document.getElementById("toggle-unmem-btn");
    if (unmemBtn) {
      unmemBtn.addEventListener("click", () => {
        state.onlyUnmemorized = !state.onlyUnmemorized;
        render();
      });
    }

    // Review tab controls & resets
    const reviewQuizBtn = document.getElementById("start-review-quiz-btn");
    if (reviewQuizBtn) {
      reviewQuizBtn.addEventListener("click", () => {
        const allMap = getQuestionLookupMap();
        const ids = state.reviewTab === "wrong" ? state.wrongIds : state.bookmarkIds;
        const qs = ids.map((id) => allMap[id]).filter(Boolean);
        if (qs.length === 0) return;
        startCustomQuiz({
          id: "review-" + state.reviewTab,
          title: state.reviewTab === "wrong" ? "오답노트 집중 복습" : "북마크 집중 복습",
          subtitle: "학습 모드 (즉시 채점·해설)",
          mode: "study",
          questions: qs,
          isOfficialSet: false,
          originView: "review",
        });
      });
    }

    const resetWrongBtn = document.getElementById("reset-wrong-btn");
    if (resetWrongBtn) {
      resetWrongBtn.addEventListener("click", () => {
        openConfirmModal(
          "오답노트를 비울까요?",
          `저장된 오답 ${state.wrongIds.length}문항이 목록에서 모두 삭제됩니다.`,
          resetWrongOnly
        );
      });
    }

    const resetBookmarkBtn = document.getElementById("reset-bookmark-btn");
    if (resetBookmarkBtn) {
      resetBookmarkBtn.addEventListener("click", () => {
        openConfirmModal(
          "북마크를 모두 비울까요?",
          `저장된 북마크 ${state.bookmarkIds.length}문항이 목록에서 모두 삭제됩니다.`,
          resetBookmarkOnly
        );
      });
    }

    const reviewResetAllBtn = document.getElementById("review-reset-all-btn");
    if (reviewResetAllBtn) {
      reviewResetAllBtn.addEventListener("click", () => {
        openConfirmModal(
          "전체 학습 현황을 초기화할까요?",
          "풀이 기록, 모의고사 점수, 오답노트, 북마크, 두문법칙 암기 체크가 모두 초기화됩니다.",
          resetAllProgress
        );
      });
    }
  }

  /* =========================================================
     Global Delegated Click Handlers
     ========================================================= */
  document.addEventListener("click", (e) => {
    const target = e.target;

    const navBtn = target.closest("[data-nav]");
    if (navBtn) {
      stopTimer();
      state.view = navBtn.getAttribute("data-nav");
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (target.closest("[data-go-mnemonics]")) {
      stopTimer();
      state.view = "summary";
      state.summaryTab = "mnemonics";
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    const pinBtn = target.closest("[data-pin-round]");
    if (pinBtn) {
      state.pinnedRoundId = pinBtn.getAttribute("data-pin-round");
      persistState();
      updateHeaderAndBadges();
      openScheduleModal();
      if (state.view === "home") render();
      showToast("메인 화면 D-Day 목표 회차가 변경되었습니다.");
      return;
    }

    const previewCatBtn = target.closest("[data-preview-cat]");
    if (previewCatBtn) {
      state.previewVariant = generateOneVariant(previewCatBtn.getAttribute("data-preview-cat"));
      state.previewShowAnswer = false;
      render();
      return;
    }

    const startBtn = target.closest("[data-start-exam]");
    if (startBtn) {
      startExamQuiz(startBtn.getAttribute("data-start-exam"), startBtn.getAttribute("data-mode"));
      return;
    }

    const yearBtn = target.closest("[data-filter-year]");
    if (yearBtn) {
      state.selectedYear = yearBtn.getAttribute("data-filter-year");
      render();
      return;
    }

    const exitBtn = target.closest("[data-exit-quiz]");
    if (exitBtn) {
      stopTimer();
      state.view = exitBtn.getAttribute("data-exit-quiz");
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (target.closest("[data-retry-quiz]") && state.quiz) {
      if (state.quiz.regenerateFn) {
        state.quiz.regenerateFn();
      } else {
        startCustomQuiz({
          id: state.quiz.id,
          title: state.quiz.title,
          subtitle: state.quiz.subtitle,
          mode: state.quiz.mode,
          questions: state.quiz.questions,
          isOfficialSet: state.quiz.isOfficialSet,
          originView: state.quiz.originView,
        });
      }
      return;
    }

    const jumpBtn = target.closest("[data-jump-q]");
    if (jumpBtn && state.quiz) {
      state.quiz.currentIndex = Number(jumpBtn.getAttribute("data-jump-q"));
      render();
      return;
    }

    const bmBtn = target.closest("[data-toggle-bookmark]");
    if (bmBtn) {
      toggleBookmark(bmBtn.getAttribute("data-toggle-bookmark"));
      return;
    }

    const selfBtn = target.closest("[data-self-correct]");
    if (selfBtn) {
      markSelfCorrect(selfBtn.getAttribute("data-self-correct"));
      return;
    }

    const sumTabBtn = target.closest("[data-summary-tab]");
    if (sumTabBtn) {
      state.summaryTab = sumTabBtn.getAttribute("data-summary-tab");
      render();
      return;
    }

    const subjBtn = target.closest("[data-filter-subject]");
    if (subjBtn) {
      state.selectedSubjectId = subjBtn.getAttribute("data-filter-subject");
      render();
      return;
    }

    const topicBtn = target.closest("[data-toggle-topic]");
    if (topicBtn) {
      const tid = topicBtn.getAttribute("data-toggle-topic");
      state.openTopicIds[tid] = !state.openTopicIds[tid];
      render();
      return;
    }

    const memBtn = target.closest("[data-toggle-memorized]");
    if (memBtn) {
      const mid = memBtn.getAttribute("data-toggle-memorized");
      if (state.memorizedMnemonicIds.includes(mid)) {
        state.memorizedMnemonicIds = state.memorizedMnemonicIds.filter((id) => id !== mid);
      } else {
        state.memorizedMnemonicIds.push(mid);
      }
      persistState();
      render();
      return;
    }

    const chip = target.closest("[data-reveal-chip]");
    if (chip && chip.classList.contains("is-hidden")) {
      chip.classList.remove("is-hidden");
      return;
    }

    const revTabBtn = target.closest("[data-review-tab]");
    if (revTabBtn) {
      state.reviewTab = revTabBtn.getAttribute("data-review-tab");
      render();
      return;
    }

    const solveSingle = target.closest("[data-solve-single]");
    if (solveSingle) {
      const qid = solveSingle.getAttribute("data-solve-single");
      const found = getQuestionLookupMap()[qid];
      if (found) {
        startCustomQuiz({
          id: "single-" + qid,
          title: (found.examTitle || "문항") + " 복습",
          subtitle: "단일 문항 집중 복습",
          mode: "study",
          questions: [found],
          isOfficialSet: false,
          originView: "review",
        });
      }
      return;
    }

    const remReview = target.closest("[data-remove-review]");
    if (remReview) {
      const qid = remReview.getAttribute("data-remove-review");
      if (state.reviewTab === "wrong") {
        state.wrongIds = state.wrongIds.filter((id) => id !== qid);
        showToast("오답노트에서 삭제했습니다.");
      } else {
        state.bookmarkIds = state.bookmarkIds.filter((id) => id !== qid);
        showToast("북마크에서 삭제했습니다.");
      }
      pruneUnusedCustomQuestions();
      persistState();
      render();
      return;
    }
  });

  // Header Controls & Modals
  document.getElementById("header-schedule-btn")?.addEventListener("click", openScheduleModal);
  document.getElementById("close-schedule-modal")?.addEventListener("click", closeScheduleModal);
  document.getElementById("schedule-modal")?.addEventListener("click", (e) => {
    if (e.target.id === "schedule-modal") closeScheduleModal();
  });

  document.getElementById("close-confirm-modal")?.addEventListener("click", closeConfirmModal);
  document.getElementById("cancel-confirm-btn")?.addEventListener("click", closeConfirmModal);
  document.getElementById("confirm-modal")?.addEventListener("click", (e) => {
    if (e.target.id === "confirm-modal") closeConfirmModal();
  });
  document.getElementById("accept-confirm-btn")?.addEventListener("click", () => {
    const fn = state.pendingConfirmAction;
    closeConfirmModal();
    if (typeof fn === "function") fn();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeScheduleModal();
      closeConfirmModal();
    }
  });

  document.getElementById("theme-toggle-btn")?.addEventListener("click", () => {
    state.theme = state.theme === "light" ? "dark" : "light";
    persistState();
    applyTheme();
  });

  // Initial Render
  render();
})();
