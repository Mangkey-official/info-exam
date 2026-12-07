(function () {
  window.EIPApp = window.EIPApp || {};

  // 실제 정보처리기사 실기 20문항 과목별 출제비중 (프로그래밍 45% / DB·SQL 20% / SW공학·테스트 20% / 네트워크·보안 15%)
  const EXAM_WEIGHT_DISTRIBUTION = [
    { key: "programming", label: "프로그래밍 (C·Java·Python)", count: 9, pct: 45 },
    { key: "db", label: "DB · SQL", count: 4, pct: 20 },
    { key: "sw", label: "SW공학 · 설계 · 테스트", count: 4, pct: 20 },
    { key: "netsec", label: "네트워크 · 정보보안", count: 3, pct: 15 },
  ];

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function uid(prefix) {
    return prefix + "-" + Math.random().toString(36).slice(2, 8);
  }

  function classifyQuestionCategory(q) {
    const s = (q.subject || "").toLowerCase();
    if (s.includes("프로그래밍") || s.includes("(c)") || s.includes("java") || s.includes("python")) {
      return "programming";
    }
    if (s.includes("db") || s.includes("sql")) {
      return "db";
    }
    if (s.includes("네트워크") || s.includes("보안")) {
      return "netsec";
    }
    return "sw";
  }

  /* =========================================================
     Parametric Variant Generators (100% Exact Computed Answers)
     ========================================================= */

  function genCPointer2D() {
    const base = randInt(1, 5);
    const step = randInt(1, 3);
    const a = [
      [base, base + step, base + step * 2],
      [base + step * 3, base + step * 4, base + step * 5],
    ];
    const col1 = randInt(0, 2);
    const col2 = randInt(0, 2);
    const ans = a[1][col1] + a[0][col2];
    return {
      id: uid("var-c2d"),
      category: "programming",
      subject: "프로그래밍(C)",
      type: "기출변형 · 코드",
      isVariant: true,
      originTag: "C 2차원 배열 포인터 변형",
      prompt: "다음 C 언어 프로그램의 실행 결과를 쓰시오.",
      codeLang: "C",
      code:
        `#include <stdio.h>\nint main() {\n` +
        `    int a[2][3] = {{${a[0].join(", ")}}, {${a[1].join(", ")}}};\n` +
        `    int (*p)[3] = a;\n` +
        `    printf("%d", *(*(p + 1) + ${col1}) + *(p[0] + ${col2}));\n` +
        `    return 0;\n}`,
      answer: String(ans),
      accepted: [String(ans)],
      explanation:
        `• *(*(p + 1) + ${col1})은 a[1][${col1}] = ${a[1][col1]}입니다.\n` +
        `• *(p[0] + ${col2})은 a[0][${col2}] = ${a[0][col2]}입니다.\n` +
        `• 따라서 ${a[1][col1]} + ${a[0][col2]} = ${ans}이 출력됩니다.`,
      tip: "2차원 배열 포인터 공식: *(*(p + i) + j) == a[i][j]",
    };
  }

  function genCBitwise() {
    const a = randInt(6, 15);
    const b = randInt(5, 14);
    const andVal = a & b;
    const xorVal = a ^ b;
    const shiftVal = b >> 1;
    const ans = andVal + xorVal + shiftVal;
    const bin = (n) => n.toString(2).padStart(4, "0");
    return {
      id: uid("var-cbit"),
      category: "programming",
      subject: "프로그래밍(C)",
      type: "기출변형 · 코드",
      isVariant: true,
      originTag: "C 비트연산·시프트 변형",
      prompt: "다음 C 언어 프로그램의 실행 결과를 쓰시오.",
      codeLang: "C",
      code:
        `#include <stdio.h>\nint main() {\n` +
        `    int a = ${a};\n` +
        `    int b = ${b};\n` +
        `    printf("%d", (a & b) + (a ^ b) + (b >> 1));\n` +
        `    return 0;\n}`,
      answer: String(ans),
      accepted: [String(ans)],
      explanation:
        `a = ${a} (${bin(a)}₂), b = ${b} (${bin(b)}₂)\n` +
        `• a & b = ${bin(andVal)}₂ = ${andVal}\n` +
        `• a ^ b = ${bin(xorVal)}₂ = ${xorVal}\n` +
        `• b >> 1 = ${shiftVal} (2로 나눈 몫)\n` +
        `• 합계: ${andVal} + ${xorVal} + ${shiftVal} = ${ans}`,
      tip: "AND(&)는 둘 다 1일 때 1, XOR(^)는 서로 다를 때 1, >> 1은 ÷2 몫!",
    };
  }

  function genCStaticRec() {
    const step = pick([2, 3]);
    const start = step * randInt(3, 4);
    let sum = 0;
    const trace = [];
    for (let n = start; n > 0; n -= step) {
      sum += n;
      trace.push(`func(${n}): sum=${sum}`);
    }
    return {
      id: uid("var-cstat"),
      category: "programming",
      subject: "프로그래밍(C)",
      type: "기출변형 · 코드",
      isVariant: true,
      originTag: "C static 재귀 누적 변형",
      prompt: "다음 C 언어 프로그램의 실행 결과를 쓰시오.",
      codeLang: "C",
      code:
        `#include <stdio.h>\nint func(int n) {\n` +
        `    static int sum = 0;\n` +
        `    if (n <= 0) return sum;\n` +
        `    sum += n;\n` +
        `    return func(n - ${step});\n` +
        `}\nint main() {\n` +
        `    printf("%d", func(${start}));\n` +
        `    return 0;\n}`,
      answer: String(sum),
      accepted: [String(sum)],
      explanation: `static 변수 sum에 재귀 호출마다 n이 누적됩니다.\n• ${trace.join(" → ")}\n• n <= 0 도달 시 ${sum}을 반환합니다.`,
      tip: "static 지역변수는 최초 1회만 초기화되고 호출 간 값이 유지됩니다.",
    };
  }

  function genCSwitch() {
    const start = pick([1, 2]);
    const v1 = randInt(2, 5);
    const v2 = randInt(2, 6);
    const v3 = randInt(3, 7);
    const ans = start === 1 ? v1 + v2 + v3 : v2 + v3;
    return {
      id: uid("var-csw"),
      category: "programming",
      subject: "프로그래밍(C)",
      type: "기출변형 · 코드",
      isVariant: true,
      originTag: "C switch fall-through 변형",
      prompt: "다음 C 언어 프로그램의 실행 결과를 쓰시오.",
      codeLang: "C",
      code:
        `#include <stdio.h>\nint main() {\n` +
        `    int n = ${start}, res = 0;\n` +
        `    switch (n) {\n` +
        `        case 1: res += ${v1};\n` +
        `        case 2: res += ${v2};\n` +
        `        case 3: res += ${v3}; break;\n` +
        `        default: res += 20;\n` +
        `    }\n` +
        `    printf("%d", res);\n` +
        `    return 0;\n}`,
      answer: String(ans),
      accepted: [String(ans)],
      explanation:
        start === 1
          ? `n=1이므로 case 1(${v1}) → break 없어 case 2(+${v2}) → case 3(+${v3}) 후 break 탈출! 합계 = ${ans}.`
          : `n=2이므로 case 2(${v2}) → break 없어 case 3(+${v3}) 후 break 탈출! 합계 = ${ans}.`,
      tip: "switch 문에서 break가 없으면 아래 case가 연속 실행(fall-through)됩니다.",
    };
  }

  function genCStrPtr() {
    const words = ["ALGORITHM", "COMPUTER", "DATABASE", "NETWORKS", "SECURITY", "COMPILER"];
    const w = pick(words);
    const baseOff = randInt(1, 2);
    const charOff = randInt(1, 2);
    const strOff = randInt(2, 3);
    const ch = w[baseOff + charOff];
    const tail = w.slice(baseOff + strOff);
    const ans = ch + tail;
    return {
      id: uid("var-cstr"),
      category: "programming",
      subject: "프로그래밍(C)",
      type: "기출변형 · 코드",
      isVariant: true,
      originTag: "C 문자열 포인터 오프셋 변형",
      prompt: "다음 C 언어 프로그램의 실행 결과를 쓰시오.",
      codeLang: "C",
      code:
        `#include <stdio.h>\nint main() {\n` +
        `    char str[] = "${w}";\n` +
        `    char *p = str + ${baseOff};\n` +
        `    printf("%c%s", *(p + ${charOff}), p + ${strOff});\n` +
        `    return 0;\n}`,
      answer: ans,
      accepted: [ans],
      explanation:
        `p는 str[${baseOff}]('${w[baseOff]}')를 가리킵니다.\n` +
        `• *(p + ${charOff}) = str[${baseOff + charOff}] = '${ch}' (%c)\n` +
        `• p + ${strOff}는 인덱스 ${baseOff + strOff}부터 끝까지의 문자열 "${tail}" (%s)\n` +
        `• 출력 결과: ${ans}`,
      tip: "%c는 문자 1개(* 역참조), %s는 시작 주소부터 NULL까지 문자열 출력!",
    };
  }

  function genJavaBinding() {
    const px = randInt(5, 18);
    const cx = randInt(20, 40);
    const delta = randInt(3, 9);
    const ans = px + (cx + delta);
    return {
      id: uid("var-jbind"),
      category: "programming",
      subject: "프로그래밍(Java)",
      type: "기출변형 · 코드",
      isVariant: true,
      originTag: "Java 업캐스팅 정적/동적 바인딩 변형",
      prompt: "다음 Java 프로그램의 실행 결과를 쓰시오.",
      codeLang: "Java",
      code:
        `class Parent {\n    int x = ${px};\n    int getX() { return x; }\n}\n` +
        `class Child extends Parent {\n    int x = ${cx};\n    int getX() { return x + ${delta}; }\n}\n` +
        `public class Main {\n    public static void main(String[] args) {\n` +
        `        Parent p = new Child();\n        System.out.print(p.x + p.getX());\n    }\n}`,
      answer: String(ans),
      accepted: [String(ans)],
      explanation:
        `• p.x는 멤버 변수(필드)이므로 정적 바인딩 → Parent.x = ${px}\n` +
        `• p.getX()는 오버라이딩 메서드이므로 동적 바인딩 → Child.getX() = ${cx} + ${delta} = ${cx + delta}\n` +
        `• 합계: ${px} + ${cx + delta} = ${ans}`,
      tip: "두문법칙 '메자 변부 스부' — 메서드는 자식, 변수·스태틱은 부모!",
    };
  }

  function genJavaStatic() {
    const step = pick([1, 2]);
    const c1Id = step;
    const c2Id = step * 2;
    const c3Id = step * 3;
    const ans = `${c1Id}${c3Id}${c3Id}`;
    return {
      id: uid("var-jstat"),
      category: "programming",
      subject: "프로그래밍(Java)",
      type: "기출변형 · 코드",
      isVariant: true,
      originTag: "Java static 공유 변수 변형",
      prompt: "다음 Java 프로그램의 실행 결과를 쓰시오.",
      codeLang: "Java",
      code:
        `class Counter {\n    static int cnt = 0;\n    int id;\n` +
        `    Counter() { cnt += ${step}; id = cnt; }\n}\n` +
        `public class Main {\n    public static void main(String[] args) {\n` +
        `        Counter c1 = new Counter();\n        Counter c2 = new Counter();\n        Counter c3 = new Counter();\n` +
        `        System.out.print(c1.id + "" + c2.cnt + "" + c3.id);\n    }\n}`,
      answer: ans,
      accepted: [ans],
      explanation:
        `static 변수 cnt는 모든 인스턴스가 공유합니다.\n` +
        `• c1 생성: cnt=${c1Id}, c1.id=${c1Id}\n` +
        `• c2 생성: cnt=${c2Id}, c2.id=${c2Id}\n` +
        `• c3 생성: cnt=${c3Id}, c3.id=${c3Id}\n` +
        `최종 c2.cnt는 ${c3Id}이므로 ${c1Id}, ${c3Id}, ${c3Id}가 이어져 ${ans}가 출력됩니다.`,
      tip: "static 변수는 클래스당 1개만 존재하며 모든 객체가 최신 값을 공유합니다.",
    };
  }

  function genJavaException() {
    const a0 = randInt(2, 6);
    const a1 = randInt(3, 9);
    const catchAdd = randInt(4, 9);
    const finallyAdd = randInt(2, 6);
    const ans = a1 + catchAdd + finallyAdd;
    return {
      id: uid("var-jexc"),
      category: "programming",
      subject: "프로그래밍(Java)",
      type: "기출변형 · 코드",
      isVariant: true,
      originTag: "Java try-catch-finally 변형",
      prompt: "다음 Java 프로그램의 실행 결과를 쓰시오.",
      codeLang: "Java",
      code:
        `public class Main {\n    public static void main(String[] args) {\n` +
        `        int sum = 0;\n        try {\n` +
        `            int[] arr = {${a0}, ${a1}};\n` +
        `            sum += arr[1];\n            sum += arr[2];\n            sum += 50;\n` +
        `        } catch (ArrayIndexOutOfBoundsException e) {\n            sum += ${catchAdd};\n` +
        `        } finally {\n            sum += ${finallyAdd};\n        }\n` +
        `        System.out.print(sum);\n    }\n}`,
      answer: String(ans),
      accepted: [String(ans)],
      explanation:
        `• arr[1] = ${a1} 누적 → sum = ${a1}\n` +
        `• arr[2] 접근 시 배열 범위 초과 예외 발생 (sum += 50 미실행)\n` +
        `• catch 실행 (+${catchAdd}) → ${a1 + catchAdd}\n` +
        `• finally 무조건 실행 (+${finallyAdd}) → ${ans}`,
      tip: "예외 발생 줄 이후의 try 내부 코드는 건너뛰고, finally는 반드시 실행됩니다.",
    };
  }

  function genPythonSliceSet() {
    const words = ["PROGRAMMING", "INFORMATION", "ENGINEERING", "DEVELOPMENT", "APPLICATION"];
    const w = pick(words);
    const start = randInt(1, 3);
    const end = start + 5;
    let sliced = "";
    for (let i = start; i < Math.min(end, w.length); i += 2) {
      sliced += w[i];
    }
    const uniqueLen = new Set(w.split("")).size;
    const ans = sliced + String(uniqueLen);
    return {
      id: uid("var-pyslice"),
      category: "programming",
      subject: "프로그래밍(Python)",
      type: "기출변형 · 코드",
      isVariant: true,
      originTag: "Python 슬라이싱·set 변형",
      prompt: "다음 Python 프로그램의 실행 결과를 쓰시오.",
      codeLang: "Python",
      code: `s = "${w}"\nprint(s[${start}:${end}:2] + str(len(set(s))))`,
      answer: ans,
      accepted: [ans],
      explanation:
        `문자열 "${w}"에서:\n` +
        `• s[${start}:${end}:2]는 인덱스 ${start}, ${start + 2}, ${start + 4} 문자를 추출 → "${sliced}"\n` +
        `• set(s)는 중복 문자를 제거한 집합으로 원소 개수 = ${uniqueLen}\n` +
        `• 결합 결과: ${ans}`,
      tip: "Python 슬라이싱 [a:b:c]에서 종료 인덱스 b는 포함되지 않습니다!",
    };
  }

  function genPythonFilterMap() {
    const nums = [1, 2, 3, 4, 5, 6, 7];
    const wantEven = Math.random() < 0.5;
    const mult = pick([2, 3]);
    const filtered = nums.filter((n) => (wantEven ? n % 2 === 0 : n % 2 === 1));
    const mapped = filtered.map((n) => n * mult);
    const ans = mapped.reduce((a, b) => a + b, 0);
    return {
      id: uid("var-pyfm"),
      category: "programming",
      subject: "프로그래밍(Python)",
      type: "기출변형 · 코드",
      isVariant: true,
      originTag: "Python filter/map/lambda 변형",
      prompt: "다음 Python 프로그램의 실행 결과를 쓰시오.",
      codeLang: "Python",
      code:
        `nums = [${nums.join(", ")}]\n` +
        `res = list(map(lambda x: x * ${mult}, filter(lambda x: x % 2 == ${wantEven ? 0 : 1}, nums)))\n` +
        `print(sum(res))`,
      answer: String(ans),
      accepted: [String(ans)],
      explanation:
        `• filter 결과 (${wantEven ? "짝수" : "홀수"}): [${filtered.join(", ")}]\n` +
        `• map (×${mult}) 결과: [${mapped.join(", ")}]\n` +
        `• 합계 sum(res) = ${ans}`,
      tip: "안쪽 filter()를 먼저 계산한 뒤 바깥쪽 map()과 sum()을 적용하세요.",
    };
  }

  function genPythonPopNeg() {
    const a = [randInt(1, 4) * 10, randInt(2, 5) * 10, randInt(3, 6) * 10, randInt(4, 8) * 10];
    const popIdx = pick([0, 1]);
    const addVal = randInt(3, 9);
    const copy = a.slice();
    const popped = copy.splice(popIdx, 1)[0];
    copy.push(popped + addVal);
    const ans = copy[1] + copy[copy.length - 1];
    return {
      id: uid("var-pypop"),
      category: "programming",
      subject: "프로그래밍(Python)",
      type: "기출변형 · 코드",
      isVariant: true,
      originTag: "Python pop·음수인덱스 변형",
      prompt: "다음 Python 프로그램의 실행 결과를 쓰시오.",
      codeLang: "Python",
      code:
        `arr = [${a.join(", ")}]\n` +
        `x = arr.pop(${popIdx})\n` +
        `arr.append(x + ${addVal})\n` +
        `print(arr[1] + arr[-1])`,
      answer: String(ans),
      accepted: [String(ans)],
      explanation:
        `• arr.pop(${popIdx})로 ${popped}을 꺼냄 → x = ${popped}\n` +
        `• arr.append(${popped + addVal}) 후 arr = [${copy.join(", ")}]\n` +
        `• arr[1](${copy[1]}) + arr[-1](${copy[copy.length - 1]}) = ${ans}`,
      tip: "arr.pop(i)는 i번 원소를 리스트에서 제거하며 반환하고, arr[-1]은 맨 끝 원소입니다.",
    };
  }

  function genSqlGroupHaving() {
    const devBase = randInt(4, 6) * 100;
    const hrBase = randInt(2, 3) * 100;
    const threshold = devBase - 50;
    const rows = [
      ["101", "DEV", String(devBase)],
      ["102", "DEV", String(devBase + 100)],
      ["103", "DEV", String(devBase - 100)],
      ["104", "HR", String(hrBase + 50)],
      ["105", "HR", String(hrBase - 50)],
      ["106", "QA", String(devBase + 100)],
    ];
    const ans = `DEV ${devBase}`;
    return {
      id: uid("var-sqlgh"),
      category: "db",
      subject: "DB · SQL",
      type: "기출변형 · SQL",
      isVariant: true,
      originTag: "SQL GROUP BY / HAVING 변형",
      prompt: "아래 [EMP] 테이블에 대해 주어진 SQL문을 실행한 결과(DEPT와 AVG(SALARY))를 쓰시오.",
      table: {
        headers: ["EMP_ID", "DEPT", "SALARY"],
        rows: rows,
      },
      codeLang: "SQL",
      code:
        `SELECT DEPT, AVG(SALARY)\nFROM EMP\nGROUP BY DEPT\n` +
        `HAVING COUNT(*) >= 2 AND AVG(SALARY) >= ${threshold};`,
      answer: ans,
      accepted: [ans, `DEV, ${devBase}`, `DEV|${devBase}`, `DEV ${devBase}.0`],
      explanation:
        `• DEV: 3명, 평균 (${devBase}+${devBase + 100}+${devBase - 100})/3 = ${devBase} → 조건 충족!\n` +
        `• HR: 2명, 평균 ${hrBase} → ${threshold} 미만으로 탈락\n` +
        `• QA: 1명 → COUNT(*) >= 2 조건 탈락\n` +
        `따라서 결과는 ${ans}입니다.`,
      tip: "SQL 실행 순서 '프웨그해셀오' — 집계 조건은 반드시 HAVING 절에서 필터링합니다.",
    };
  }

  function genSqlCountNull() {
    const total = randInt(4, 6);
    const nullCnt = randInt(1, total - 2);
    const nonNullCnt = total - nullCnt;
    const names = ["Kim", "Lee", "Park", "Choi", "Jung", "Han"].slice(0, total);
    const rows = names.map((nm, idx) => [nm, idx < nonNullCnt ? String(randInt(6, 10) * 10) : "NULL"]);
    const ans = `${total} ${nonNullCnt}`;
    return {
      id: uid("var-sqlcnt"),
      category: "db",
      subject: "DB · SQL",
      type: "기출변형 · SQL",
      isVariant: true,
      originTag: "SQL COUNT(*) vs COUNT(컬럼) 변형",
      prompt: "아래 [SCORE] 테이블에 대해 `SELECT COUNT(*), COUNT(PT) FROM SCORE;`를 실행한 결과를 쓰시오.",
      table: {
        headers: ["NAME", "PT"],
        rows: rows,
      },
      answer: ans,
      accepted: [ans, `${total}, ${nonNullCnt}`, `${total}|${nonNullCnt}`],
      explanation: `COUNT(*)는 NULL 포함 전체 행 수(${total}), COUNT(PT)는 NULL 제외 행 수(${nonNullCnt})를 반환합니다.`,
      tip: "COUNT(*)만 NULL을 포함하고, COUNT(컬럼)·SUM·AVG는 NULL을 제외합니다!",
    };
  }

  function genSqlLeftJoin() {
    const aCount = randInt(3, 4);
    const dupId = randInt(1, 2);
    const dupTimes = randInt(2, 3);
    const bRows = [];
    for (let i = 0; i < dupTimes; i++) bRows.push(`(${dupId}, 'V${i + 1}')`);
    const otherId = dupId === 1 ? 2 : 1;
    bRows.push(`(${otherId}, 'X')`);
    // A has 1..aCount; dupId matches dupTimes, otherId matches 1, remaining (aCount - 2) match 0 (kept as 1 each)
    const totalRows = dupTimes + 1 + (aCount - 2);
    const aIds = Array.from({ length: aCount }, (_, i) => i + 1).join(", ");
    return {
      id: uid("var-sqllj"),
      category: "db",
      subject: "DB · SQL",
      type: "기출변형 · SQL",
      isVariant: true,
      originTag: "SQL LEFT OUTER JOIN 행 개수 변형",
      prompt: `테이블 A의 ID가 {${aIds}}이고 테이블 B의 (ID, VAL)이 {${bRows.join(", ")}}일 때, 다음 SQL 실행 결과를 쓰시오.`,
      codeLang: "SQL",
      code: `SELECT COUNT(*)\nFROM A LEFT OUTER JOIN B\nON A.ID = B.ID;`,
      answer: String(totalRows),
      accepted: [String(totalRows)],
      explanation:
        `• ID=${dupId}: B와 ${dupTimes}건 매칭 → ${dupTimes}행\n` +
        `• ID=${otherId}: B와 1건 매칭 → 1행\n` +
        `• 나머지 A의 ${aCount - 2}개 행: 매칭 없지만 LEFT JOIN으로 각 1행 보존 → ${aCount - 2}행\n` +
        `총 ${dupTimes} + 1 + ${aCount - 2} = ${totalRows}행입니다.`,
      tip: "LEFT OUTER JOIN은 왼쪽 행이 매칭되지 않아도 NULL로 1행 유지되며, 1:N 매칭 시 N행으로 늘어납니다.",
    };
  }

  function genSubnetNetwork() {
    const prefix = pick([25, 26, 27, 28]);
    const hostBits = 32 - prefix;
    const blockSize = Math.pow(2, hostBits);
    const maskOctet = 256 - blockSize;
    const blockIdx = randInt(1, Math.min(3, Math.floor(256 / blockSize) - 1));
    const netOctet = blockIdx * blockSize;
    const hostOctet = netOctet + randInt(1, blockSize - 2);
    const bcastOctet = netOctet + blockSize - 1;
    const oct3 = randInt(10, 50);
    const askBroadcast = Math.random() < 0.4;
    const ans = askBroadcast ? `192.168.${oct3}.${bcastOctet}` : `192.168.${oct3}.${netOctet}`;
    return {
      id: uid("var-sub"),
      category: "netsec",
      subject: "네트워크",
      type: "기출변형 · 계산",
      isVariant: true,
      originTag: "IPv4 서브네팅 변형",
      prompt: `IPv4 주소가 192.168.${oct3}.${hostOctet}/${prefix}일 때, 이 호스트가 속한 서브넷의 ${askBroadcast ? "브로드캐스트 주소" : "네트워크 주소"}를 쓰시오.`,
      answer: ans,
      accepted: [ans],
      explanation:
        `/${prefix} 마스크는 255.255.255.${maskOctet}, 블록 크기 = 256 - ${maskOctet} = ${blockSize}입니다.\n` +
        `• ${hostOctet}이 속한 구간: ${netOctet} ~ ${bcastOctet}\n` +
        `• 네트워크 주소: 192.168.${oct3}.${netOctet}\n` +
        `• 브로드캐스트 주소: 192.168.${oct3}.${bcastOctet}`,
      tip: "블록 크기 = 256 - 마스크 마지막 옥텟 (첫 주소=네트워크, 끝 주소=브로드캐스트)",
    };
  }

  function genSubnetHosts() {
    const prefix = pick([25, 26, 27, 28, 29, 30]);
    const h = 32 - prefix;
    const usable = Math.pow(2, h) - 2;
    return {
      id: uid("var-subh"),
      category: "netsec",
      subject: "네트워크",
      type: "기출변형 · 계산",
      isVariant: true,
      originTag: "CIDR 가용 호스트 수 변형",
      prompt: `서브넷 주소가 172.16.${randInt(1, 20)}.0/${prefix}일 때, 실제 호스트(PC 등)에 할당할 수 있는 최대 IP 주소 개수를 쓰시오.`,
      answer: String(usable),
      accepted: [String(usable), usable + "개"],
      explanation: `호스트 비트 수 h = 32 - ${prefix} = ${h}.\n가용 호스트 수 = 2^${h} - 2 = ${Math.pow(2, h)} - 2 = ${usable}개입니다.`,
      tip: "가용 호스트 수 공식: 2^(32 - 프리픽스) - 2",
    };
  }

  function genChmodCalc() {
    const perms = [
      { str: "rwx", num: 7 },
      { str: "rw-", num: 6 },
      { str: "r-x", num: 5 },
      { str: "r--", num: 4 },
      { str: "--x", num: 1 },
      { str: "---", num: 0 },
    ];
    const u = pick(perms.slice(0, 2));
    const g = pick(perms.slice(1, 4));
    const o = pick(perms.slice(2));
    const fullStr = "-" + u.str + g.str + o.str;
    const ans = `${u.num}${g.num}${o.num}`;
    return {
      id: uid("var-chmod"),
      category: "netsec",
      subject: "정보보안",
      type: "기출변형 · 계산",
      isVariant: true,
      originTag: "Linux chmod 권한 계산 변형",
      prompt: `리눅스 파일의 접근 권한이 '${fullStr}'일 때, 이를 chmod 명령의 8진수 3자리 숫자로 변환하여 쓰시오.`,
      answer: ans,
      accepted: [ans],
      explanation:
        `r=4, w=2, x=1로 3자리씩 합산합니다.\n` +
        `• 소유자(${u.str}) = ${u.num}\n` +
        `• 그룹(${g.str}) = ${g.num}\n` +
        `• 기타(${o.str}) = ${o.num}\n` +
        `따라서 8진수 권한은 ${ans}입니다.`,
      tip: "두문법칙 '421 알더블유엑스' — r(4), w(2), x(1)!",
    };
  }

  function genMcCabe() {
    const n = randInt(5, 10);
    const extra = randInt(1, 4);
    const e = n + extra;
    const vg = e - n + 2;
    return {
      id: uid("var-cfg"),
      category: "sw",
      subject: "테스트 관리",
      type: "기출변형 · 계산",
      isVariant: true,
      originTag: "McCabe 순환 복잡도 변형",
      prompt: `제어 흐름 그래프(CFG)에서 노드(N)가 ${n}개, 간선(E)이 ${e}개일 때 맥케이브(McCabe)의 순환 복잡도 V(G) 값을 쓰시오.`,
      answer: String(vg),
      accepted: [String(vg)],
      explanation: `순환 복잡도 공식 V(G) = E - N + 2 = ${e} - ${n} + 2 = ${vg}입니다.`,
      tip: "V(G) = E - N + 2 = 영역 수 = 조건 노드 수 + 1",
    };
  }

  // Rich conceptual variant bank (SW공학, DB이론, 보안이론)
  const CONCEPT_VARIANTS = [
    {
      category: "sw",
      subject: "모듈 설계",
      type: "기출변형 · 개념",
      originTag: "결합도 변형",
      prompt: "두 모듈이 전역 변수나 공통 데이터 영역을 함께 참조하여 발생하는 결합도 유형을 쓰시오.",
      answer: "공통 결합도",
      accepted: ["공통 결합도", "공통", "Common", "Common Coupling"],
      explanation: "전역 변수(공통 데이터 영역) 공유 시 발생하는 결합도는 공통 결합도(Common Coupling)입니다.",
      tip: "결합도 '내공외제스자' 중 두 번째 '공(공통 결합도)'!",
    },
    {
      category: "sw",
      subject: "모듈 설계",
      type: "기출변형 · 개념",
      originTag: "결합도 변형",
      prompt: "한 모듈이 다른 모듈의 내부 처리 논리를 제어하기 위해 제어 신호(Flag)를 매개변수로 전달하는 결합도 유형을 쓰시오.",
      answer: "제어 결합도",
      accepted: ["제어 결합도", "제어", "Control", "Control Coupling"],
      explanation: "제어 플래그·신호로 상대 모듈의 제어 흐름에 영향을 주는 것은 제어 결합도(Control Coupling)입니다.",
      tip: "결합도 '내공외제스자' — 제어신호/플래그 = '제(제어 결합도)'!",
    },
    {
      category: "sw",
      subject: "모듈 설계",
      type: "기출변형 · 개념",
      originTag: "응집도 변형",
      prompt: "모듈 내부의 여러 기능이 동일한 입력과 출력을 사용하여 서로 다른 기능을 수행할 때의 응집도 유형을 쓰시오.",
      answer: "통신적 응집도",
      accepted: ["통신적 응집도", "통신적", "교환적 응집도", "Communication"],
      explanation: "동일한 입출력 데이터를 공유하는 응집도는 통신적(교환적) 응집도입니다.",
      tip: "응집도 '우논시절통순기' — 동일 입출력 = '통(통신적)', 출력→다음입력 = '순(순차적)'!",
    },
    {
      category: "sw",
      subject: "요구사항·설계",
      type: "기출변형 · 개념",
      originTag: "GoF 디자인 패턴 변형",
      prompt: "기존 인터페이스가 호환되지 않는 클래스를 감싸 클라이언트가 기대하는 다른 인터페이스로 변환해 주는 GoF 구조 패턴을 쓰시오.",
      answer: "어댑터",
      accepted: ["어댑터", "어댑터 패턴", "Adapter", "Adapter Pattern"],
      explanation: "110V/220V 변환기처럼 호환되지 않는 인터페이스를 연결하는 패턴은 어댑터(Adapter)입니다.",
      tip: "GoF 구조 패턴 '어브컴데파플프' 중 첫 번째 '어(어댑터)'!",
    },
    {
      category: "sw",
      subject: "요구사항·설계",
      type: "기출변형 · 개념",
      originTag: "GoF 디자인 패턴 변형",
      prompt: "동일 계열의 알고리즘군을 각각 캡슐화하여 실행 시점에 동적으로 교체해 사용할 수 있도록 하는 GoF 행위 패턴을 쓰시오.",
      answer: "전략",
      accepted: ["전략", "전략 패턴", "Strategy", "Strategy Pattern"],
      explanation: "알고리즘을 캡슐화해 런타임에 교체하는 행위 패턴은 전략(Strategy) 패턴입니다.",
      tip: "행위 패턴 '메옵상전템방' — 알고리즘 교체 = '전(전략 패턴)'!",
    },
    {
      id: "cv-bva-eq",
      category: "sw",
      subject: "테스트 관리",
      type: "기출변형 · 개념",
      originTag: "블랙박스 테스트 변형",
      prompt: "입력 데이터를 유사한 특징을 갖는 유효/무효 그룹으로 나누고 각 그룹에서 대표값 하나씩을 선정해 테스트하는 블랙박스 기법을 쓰시오.",
      answer: "동치 분할",
      accepted: ["동치 분할", "동등 분할", "동치 클래스 분할", "Equivalence Partitioning"],
      explanation: "입력 영역을 동등한 파티션으로 나누어 대표값으로 테스트하는 기법은 동치 분할(Equivalence Partitioning)입니다.",
      tip: "블랙박스 '동경결상유분오비' — 대표값 그룹 분할 = '동(동치 분할)'!",
    },
    {
      category: "sw",
      subject: "테스트 관리",
      type: "기출변형 · 개념",
      originTag: "통합 테스트 변형",
      prompt: "상향식 통합 테스트(Bottom-Up) 수행 시 아직 구현되지 않은 상위 호출 모듈을 대신하여 하위 모듈을 호출하고 결과를 확인하는 임시 모듈을 쓰시오.",
      answer: "드라이버",
      accepted: ["드라이버", "Driver", "테스트 드라이버", "Test Driver"],
      explanation: "상향식 통합 테스트에서는 하위 모듈을 구동시켜 주는 드라이버(Driver)와 클러스터가 필요합니다.",
      tip: "두문법칙 '하스 상드' — 상향식 = 드라이버(Driver)!",
    },
    {
      category: "sw",
      subject: "요구사항·설계",
      type: "기출변형 · 개념",
      originTag: "UML 유스케이스 변형",
      prompt: "UML 유스케이스 다이어그램에서 특정 조건이 만족될 때만 부가적으로 실행되는 선택적 확장 관계를 나타내는 영문 키워드를 쓰시오.",
      answer: "extend",
      accepted: ["extend", "<<extend>>", "«extend»", "확장", "확장 관계"],
      explanation: "필수 실행은 «include», 조건부 선택 실행은 «extend»입니다.",
      tip: "필수 = include / 조건부 선택 = extend!",
    },
    {
      category: "db",
      subject: "DB · SQL",
      type: "기출변형 · 개념",
      originTag: "정규화 변형",
      prompt: "제2정규형을 만족하는 릴레이션에서 기본키가 아닌 일반 속성 간의 이행적 함수 종속(A→B, B→C)을 제거하는 정규화 단계를 쓰시오.",
      answer: "제3정규형",
      accepted: ["제3정규형", "3NF", "3정규화", "제3정규화"],
      explanation: "이행적 함수 종속 제거는 제3정규형(3NF)입니다.",
      tip: "정규화 '도부이결다조' — 세 번째 '이(이행 함수종속 제거)' = 3NF!",
    },
    {
      category: "db",
      subject: "DB · SQL",
      type: "기출변형 · 개념",
      originTag: "트랜잭션 변형",
      prompt: "트랜잭션의 모든 연산이 완전히 반영되거나, 장애 시 전혀 반영되지 않아야 하는 'All or Nothing' 특성을 쓰시오.",
      answer: "원자성",
      accepted: ["원자성", "Atomicity"],
      explanation: "트랜잭션의 All or Nothing 특성은 원자성(Atomicity)입니다.",
      tip: "트랜잭션 ACID '원일고지' — 첫 글자 '원(원자성)'!",
    },
    {
      category: "db",
      subject: "DB · SQL",
      type: "기출변형 · 개념",
      originTag: "DB 무결성 변형",
      prompt: "외래키(Foreign Key) 값은 반드시 NULL이거나 참조하는 릴레이션의 기본키 값과 일치해야 한다는 무결성 제약조건을 쓰시오.",
      answer: "참조 무결성",
      accepted: ["참조 무결성", "참조무결성", "Referential Integrity"],
      explanation: "외래키 참조 일관성을 보장하는 규칙은 참조 무결성(Referential Integrity)입니다.",
      tip: "DB 무결성 '도개참' — 외래키 = '참(참조 무결성)'!",
    },
    {
      category: "netsec",
      subject: "정보보안",
      type: "기출변형 · 개념",
      originTag: "DoS 공격 변형",
      prompt: "패킷의 출발지 IP 주소와 목적지 IP 주소를 모두 피해자의 IP 주소로 동일하게 설정하여 시스템이 스스로에게 무한 응답하게 만드는 공격을 쓰시오.",
      answer: "랜드 어택",
      accepted: ["랜드 어택", "Land Attack", "Land", "랜드 공격"],
      explanation: "출발지 IP == 목적지 IP로 위조해 자기 자신을 공격하게 만드는 기법은 Land Attack입니다.",
      tip: "DoS 4대장: '랜드(출=목 IP)'!",
    },
    {
      category: "netsec",
      subject: "정보보안",
      type: "기출변형 · 개념",
      originTag: "웹 보안 공격 변형",
      prompt: "인증된 사용자의 권한(세션/쿠키)을 도용하여 사용자가 의도하지 않은 비밀번호 변경·계좌이체 등의 요청을 서버로 전송하게 만드는 공격의 영문 약어를 쓰시오.",
      answer: "CSRF",
      accepted: ["CSRF", "XSRF", "Cross Site Request Forgery", "크로스 사이트 요청 위조"],
      explanation: "CSRF(Cross-Site Request Forgery)는 사용자의 인증 상태를 악용해 의도치 않은 요청을 위조 전송합니다.",
      tip: "XSS(스크립트 실행·쿠키 탈취) vs CSRF(사용자 권한 도용 요청 전송)!",
    },
    {
      category: "netsec",
      subject: "정보보안",
      type: "기출변형 · 개념",
      originTag: "접근통제 변형",
      prompt: "조직 내 사용자의 직무나 역할(Role)에 따라 접근 권한을 부여하고 관리하는 접근통제 모델의 영문 약어를 쓰시오.",
      answer: "RBAC",
      accepted: ["RBAC", "Role Based Access Control", "역할 기반 접근 통제", "역할기반 접근통제"],
      explanation: "RBAC(Role-Based Access Control)은 중앙 관리자가 역할별로 권한을 부여해 관리 효율성을 높인 모델입니다.",
      tip: "접근통제 3대 모델 '임강역' — DAC(임의) · MAC(강제) · RBAC(역할)!",
    },
    {
      category: "netsec",
      subject: "정보보안",
      type: "기출변형 · 개념",
      originTag: "보안 공격 변형",
      prompt: "소프트웨어의 보안 취약점이 발견되었으나 아직 공식 보안 패치가 발표되지 않은 틈을 노려 감행하는 공격 기법을 쓰시오.",
      answer: "제로데이 공격",
      accepted: ["제로데이 공격", "Zero-Day Attack", "Zero Day", "제로데이"],
      explanation: "패치가 배포되기 전(0일) 취약점을 악용하는 공격은 제로데이(Zero-Day) 공격입니다.",
      tip: "공식 패치 발표 전 공격 = 제로데이(Zero-Day)!",
    },
  ];

  const VARIANT_GENERATORS = {
    programming: [
      genCPointer2D,
      genCBitwise,
      genCStaticRec,
      genCSwitch,
      genCStrPtr,
      genJavaBinding,
      genJavaStatic,
      genJavaException,
      genPythonSliceSet,
      genPythonFilterMap,
      genPythonPopNeg,
    ],
    db: [genSqlGroupHaving, genSqlCountNull, genSqlLeftJoin],
    netsec: [genSubnetNetwork, genSubnetHosts, genChmodCalc],
    sw: [genMcCabe],
  };

  function generateOneVariant(catKey, usedConceptPrompts) {
    const usedSet = usedConceptPrompts || new Set();
    if (catKey === "programming") {
      return pick(VARIANT_GENERATORS.programming)();
    }
    if (catKey === "db") {
      const dbConcepts = CONCEPT_VARIANTS.filter((c) => c.category === "db" && !usedSet.has(c.prompt));
      if (dbConcepts.length > 0 && Math.random() < 0.35) {
        const picked = pick(dbConcepts);
        usedSet.add(picked.prompt);
        return { ...picked, id: uid("var-dbc"), isVariant: true };
      }
      return pick(VARIANT_GENERATORS.db)();
    }
    if (catKey === "netsec") {
      const nsConcepts = CONCEPT_VARIANTS.filter((c) => c.category === "netsec" && !usedSet.has(c.prompt));
      if (nsConcepts.length > 0 && Math.random() < 0.45) {
        const picked = pick(nsConcepts);
        usedSet.add(picked.prompt);
        return { ...picked, id: uid("var-nsc"), isVariant: true };
      }
      return pick(VARIANT_GENERATORS.netsec)();
    }
    // sw
    const swConcepts = CONCEPT_VARIANTS.filter((c) => c.category === "sw" && !usedSet.has(c.prompt));
    if (swConcepts.length > 0 && Math.random() < 0.78) {
      const picked = pick(swConcepts);
      usedSet.add(picked.prompt);
      return { ...picked, id: uid("var-swc"), isVariant: true };
    }
    return genMcCabe();
  }

  // Generate N auto-mutated variant questions by category or official 20-question weight
  function generateVariantSet(categoryKey, count) {
    const usedConcepts = new Set();
    const out = [];

    if (categoryKey === "ALL") {
      // Scale weights proportionally to count (for 20 -> 9/4/4/3, for 10 -> 5/2/2/1, for 5 -> 2/1/1/1)
      const ratios =
        count === 20
          ? [
              ["programming", 9],
              ["db", 4],
              ["sw", 4],
              ["netsec", 3],
            ]
          : count === 10
            ? [
                ["programming", 5],
                ["db", 2],
                ["sw", 2],
                ["netsec", 1],
              ]
            : [
                ["programming", 2],
                ["db", 1],
                ["sw", 1],
                ["netsec", 1],
              ];

      ratios.forEach(([k, n]) => {
        // Ensure variety across programming generators without duplicates
        if (k === "programming") {
          const gens = shuffle(VARIANT_GENERATORS.programming);
          for (let i = 0; i < n; i++) {
            out.push(gens[i % gens.length]());
          }
        } else {
          for (let i = 0; i < n; i++) {
            out.push(generateOneVariant(k, usedConcepts));
          }
        }
      });
    } else if (categoryKey === "c-only") {
      const gens = [genCPointer2D, genCBitwise, genCStaticRec, genCSwitch, genCStrPtr];
      for (let i = 0; i < count; i++) out.push(gens[i % gens.length]());
    } else if (categoryKey === "java-only") {
      const gens = [genJavaBinding, genJavaStatic, genJavaException];
      for (let i = 0; i < count; i++) out.push(gens[i % gens.length]());
    } else if (categoryKey === "python-only") {
      const gens = [genPythonSliceSet, genPythonFilterMap, genPythonPopNeg];
      for (let i = 0; i < count; i++) out.push(gens[i % gens.length]());
    } else {
      for (let i = 0; i < count; i++) {
        out.push(generateOneVariant(categoryKey, usedConcepts));
      }
    }

    return shuffle(out).map((q, idx) => ({ ...q, numberInExam: idx + 1 }));
  }

  // Build a weighted 20-question (or custom N) random exam from Past Exams (optionally filtered by year & subject)
  // Uses real exam subject ratio (프로그래밍 9 · DB/SQL 4 · SW공학/테스트 4 · 네트워크/보안 3)
  function buildWeightedRandomExam(options) {
    const yearFilter = options.year || "ALL"; // "ALL" | 2026 | 2025 | ...
    const subjectFilter = options.subject || "ALL"; // "ALL" | "programming" | "db" | "sw" | "netsec"
    const count = options.count || 20;

    const allPast = window.EIPApp.getAllQuestions();
    const yearPool =
      yearFilter === "ALL" ? allPast : allPast.filter((q) => String(q.examYear) === String(yearFilter));

    const picked = [];
    const pickedIds = new Set();
    const usedConcepts = new Set();

    function pullFromPool(pool, catKey, needed) {
      let taken = 0;
      const matchingYear = shuffle(pool.filter((q) => classifyQuestionCategory(q) === catKey && !pickedIds.has(q.id)));
      for (const q of matchingYear) {
        if (taken >= needed) break;
        pickedIds.add(q.id);
        picked.push(q);
        taken++;
      }
      // If selected single year doesn't have enough questions in this subject, top up with cross-year past questions first, then variants
      if (taken < needed && yearFilter !== "ALL") {
        const crossYear = shuffle(
          allPast.filter((q) => classifyQuestionCategory(q) === catKey && !pickedIds.has(q.id))
        );
        for (const q of crossYear) {
          if (taken >= needed) break;
          pickedIds.add(q.id);
          picked.push({ ...q, type: q.type + " · 보충기출" });
          taken++;
        }
      }
      while (taken < needed) {
        const v = generateOneVariant(catKey, usedConcepts);
        v.type = "출제비중 보충변형";
        picked.push(v);
        taken++;
      }
    }

    if (subjectFilter === "ALL") {
      const dist =
        count === 20
          ? [
              ["programming", 9],
              ["db", 4],
              ["sw", 4],
              ["netsec", 3],
            ]
          : [
              ["programming", Math.round(count * 0.45)],
              ["db", Math.round(count * 0.2)],
              ["sw", Math.round(count * 0.2)],
              ["netsec", count - Math.round(count * 0.45) - Math.round(count * 0.2) * 2],
            ];
      dist.forEach(([cat, n]) => pullFromPool(yearPool, cat, n));
    } else {
      pullFromPool(yearPool, subjectFilter, count);
    }

    return shuffle(picked).map((q, idx) => ({ ...q, numberInExam: idx + 1 }));
  }

  window.EIPApp.EXAM_WEIGHT_DISTRIBUTION = EXAM_WEIGHT_DISTRIBUTION;
  window.EIPApp.classifyQuestionCategory = classifyQuestionCategory;
  window.EIPApp.generateVariantSet = generateVariantSet;
  window.EIPApp.generateOneVariant = generateOneVariant;
  window.EIPApp.buildWeightedRandomExam = buildWeightedRandomExam;
})();
