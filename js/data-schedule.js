(function () {
  window.EIPApp = window.EIPApp || {};

  const SCHEDULE_2027 = {
    year: 2027,
    source: "한국산업인력공단 큐넷(Q-Net) 2027년 정기 기사 시행일정 기준",
    examFormat: {
      type: "필답형 (주관식 단답·서술·코드·SQL)",
      questions: "20문항 (문항당 5점)",
      duration: "2시간 30분 (150분)",
      passCriteria: "100점 만점 중 60점 이상 합격",
      applyTime: "원서접수 첫날 10:00 ~ 마지막 날 18:00 (주말·공휴일 제외)",
    },
    rounds: [
      {
        id: "2027-1",
        round: "제1회",
        label: "2027년 제1회 정보처리기사 실기",
        shortLabel: "1회 실기",
        applyStart: "2027-03-22",
        applyEnd: "2027-03-25",
        applyRange: "2027.03.22(월) ~ 03.25(목)",
        examPeriod: "2027.04.17(토) ~ 05.04(화)",
        examDate: "2027-04-18",
        examDateLabel: "2027.04.18(일)",
        resultDate: "2027.06.04(금) / 06.11(금)",
        note: "필답형 본 시험일 기준 (세부 고사장별 안내는 큐넷 공고 확인)",
      },
      {
        id: "2027-2",
        round: "제2회",
        label: "2027년 제2회 정보처리기사 실기",
        shortLabel: "2회 실기",
        applyStart: "2027-06-15",
        applyEnd: "2027-06-18",
        applyRange: "2027.06.15(화) ~ 06.18(금)",
        examPeriod: "2027.07.10(토) ~ 07.28(수)",
        examDate: "2027-07-10",
        examDateLabel: "2027.07.10(토)",
        resultDate: "2027.09.03(금) / 09.10(금)",
        note: "여름방학·하반기 채용 대비 응시자 집중 회차 (첫날 10시 접수 권장)",
      },
      {
        id: "2027-3",
        round: "제3회",
        label: "2027년 제3회 정보처리기사 실기",
        shortLabel: "3회 실기",
        applyStart: "2027-09-21",
        applyEnd: "2027-09-24",
        applyRange: "2027.09.21(화) ~ 09.24(금)",
        examPeriod: "2027.10.30(토) ~ 11.19(금)",
        examDate: "2027-11-06",
        examDateLabel: "2027.11.06(토)",
        resultDate: "2027.12.24(금) / 12.31(금)",
        note: "2027년 마지막 정기 기사 실기 회차",
      },
    ],
    notices: [
      "원서접수는 접수 첫날 오전 10시부터 마지막 날 오후 6시까지 진행되며, 인기 고사장은 조기 마감될 수 있습니다.",
      "실기 시험은 전 회차 필답형(주관식)으로 시행되며, 20문항 중 12문항(60점) 이상 득점 시 합격입니다.",
      "2027년부터 필기는 4과목 80문항으로 개편되지만, 실기(필답형) 평가 방식과 합격 기준(60점)은 동일하게 유지됩니다.",
      "세부 시험장소 선택 및 최종 확정 일정은 반드시 큐넷(Q-Net) 시행공고에서 재확인하시기 바랍니다.",
    ],
  };

  function calcDDay(dateStr) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const parts = dateStr.split("-").map(Number);
    const target = new Date(parts[0], parts[1] - 1, parts[2]);
    const diffMs = target.getTime() - today.getTime();
    const diffDays = Math.round(diffMs / 86400000);
    if (diffDays > 0) return { days: diffDays, text: "D-" + diffDays, status: "upcoming" };
    if (diffDays === 0) return { days: 0, text: "D-Day", status: "today" };
    return { days: diffDays, text: "D+" + Math.abs(diffDays), status: "passed" };
  }

  function getDefaultTargetRound(pinnedId) {
    if (pinnedId) {
      const found = SCHEDULE_2027.rounds.find((r) => r.id === pinnedId);
      if (found) return found;
    }
    const upcoming = SCHEDULE_2027.rounds.find((r) => calcDDay(r.examDate).days >= 0);
    return upcoming || SCHEDULE_2027.rounds[SCHEDULE_2027.rounds.length - 1];
  }

  window.EIPApp.SCHEDULE_2027 = SCHEDULE_2027;
  window.EIPApp.calcDDay = calcDDay;
  window.EIPApp.getDefaultTargetRound = getDefaultTargetRound;
})();
