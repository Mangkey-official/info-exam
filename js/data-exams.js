(function () {
  window.EIPApp = window.EIPApp || {};

  const EXAM_SETS = []
    .concat(window.EIPApp.EXAMS_2026_2025 || [])
    .concat(window.EIPApp.EXAMS_2024_2023 || []);

  function getAllQuestions() {
    const all = [];
    EXAM_SETS.forEach((set) => {
      set.questions.forEach((q, idx) => {
        all.push({
          ...q,
          examId: set.id,
          examYear: set.year,
          examTitle: set.title,
          numberInExam: idx + 1,
        });
      });
    });
    return all;
  }

  window.EIPApp.EXAM_SETS = EXAM_SETS;
  window.EIPApp.getAllQuestions = getAllQuestions;
})();
