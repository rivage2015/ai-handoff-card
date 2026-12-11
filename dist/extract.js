(() => {
  "use strict";

  // Only extract what is present in the pasted text. No remote model is used.
  const fields = {
    goal: ["目的", "今回の目的", "目標", "やりたいこと", "goal", "goals", "objective"],
    decided: ["決定事項", "決まったこと", "決めたこと", "合意事項", "決定", "decision", "decisions", "agreed"],
    next: ["次に頼みたいこと", "次にお願いしたいこと", "次にやること", "次の一手", "次の依頼", "次の作業", "次のアクション", "次", "依頼", "next step", "next steps", "next", "to-do"],
  };
  const headings = new Map(Object.entries(fields).flatMap(([key, names]) => names.map(name => [name, key])));
  const headingPattern = new RegExp(
    "^(" + [...headings.keys()].sort((a, b) => b.length - a.length).join("|") + ")(?:[】\\]）)]\\s*[:：]?\\s*|\\s*[:：]\\s*|\\s*$)(.*)$", "iu"
  );
  const rolePattern = /^(私|ユーザー|ユーザ|あなた|人間|利用者|me|you|user|human|アシスタント|チャットGPT|ChatGPT|Claude|Gemini|Muse|AI|assistant)(?:[】\]]\s*[:：]?\s*|\s*[:：]\s*|\s*$)(.*)$/iu;
  const humanRole = /^(私|ユーザー|ユーザ|あなた|人間|利用者|me|you|user|human)$/iu;
  const emptyMarker = /^(?:[（(]?(?:未記入|未記載|記載なし|記載無し|情報なし|未定|未決定|特になし|なし|不明|unknown|none|n\/a)[）)]?|[-—])(?:[。.]?)$/iu;

  function isQuestionOrProposal(text) {
    return /[?？]|(?:だろうか|でしょうか|ませんか|ますか|ですか|かな|かも(?:しれません)?|かもしれない|どうでしょう|どうだろう|てはどう|てみては|(?:候補|提案)(?:として|です|は|[：:])|検討中|未定|未確定|まだ決め|決めてい(?:ない|ません)|決まってい(?:ない|ません)|決めたわけで|決めた訳で)|^(?:例えば|たとえば|もしかして|もし[、 ])|\b(?:maybe|might|could|perhaps|should we|propos(?:e|al)|suggest(?:ion)?|undecided|not (?:yet )?decided)\b/iu.test(text);
  }

  function inferField(text) {
    if (/^(?:次(?:は|に|の依頼|の作業)|次回は|今度は)|(?:ください|下さい|[てで](?:ほしい|欲しい)(?:です)?|お願いします|お願いしたい(?:です)?|お願いできますか|頼みたい(?:です)?|もらえますか)[。？！?!」』\s]*$|\b(?:please|next steps?|can you|could you|would you|i need you to)\b/iu.test(text)) return "next";
    if (/(?:目的は|ことが目的|のが目的|目標は|を目指し|をめざし|したい|りたい|きたい|みたいです|伝えたい|めたい|げたい|けたい|せたい|えたい|いたい|びたい|たいと考え)|\b(?:my goal|our goal|we aim|i aim|i want to|we want to|i would like to|i['’]d like to|the aim is)\b/iu.test(text)) return "goal";
    if (!isQuestionOrProposal(text) && /(?:に決(?:定|め)|で決定|で決まりました|と決(?:定|め)|ことにし(?:た|ました|ます)|で(?:進め|いき|行き)ます|(?:を|に)採用(?:し|で|する|$)|にします|とします|合意しました|で統一|で確定|と確定)|\b(?:we(?:['’]ve| have)? (?:agreed|decided|chose|selected)|i(?:['’]ve| have)? (?:decided|chose|selected)|it (?:was|is) (?:agreed|decided)|we['’]ll (?:go with|use))\b/iu.test(text)) return "decided";
    return "";
  }

  // Split outside Japanese quotation marks so embedded examples stay intact.
  function sentences(line) {
    const parts = [];
    let start = 0;
    let depth = 0;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if ("「『“（(".includes(c)) depth++;
      if ("」』”）)".includes(c) && depth > 0) depth--;
      const englishEnd = /[.!?]/u.test(c) && /\s/u.test(line[i + 1] || "");
      if (!depth && (/[。！？]/u.test(c) || englishEnd)) {
        parts.push(line.slice(start, i + 1).trim());
        start = i + 1;
      }
    }
    if (start < line.length) parts.push(line.slice(start).trim());
    return parts.filter(Boolean);
  }

  function extract(source) {
    const matches = { goal: [], decided: [], next: [] };
    let speaker = "";
    let section = "";
    let code = false;
    function add(field, value, explicit) {
      const clean = value.replace(/^\s*[-*•・]\s*/u, "").trim();
      if (!clean || clean.length > 550 || emptyMarker.test(clean)) return;
      if (field === "decided" && isQuestionOrProposal(clean)) return;
      matches[field].push({ value: clean, explicit });
    }

    for (let raw of String(source ?? "").split(/\r\n?|\n/u)) {
      raw = raw.trim();
      if (!raw) continue;
      if (/^(?:```|~~~)/u.test(raw)) {
        code = !code;
        continue;
      }
      if (code) continue;
      let line = raw.replace(/^>\s*/u, "").replace(/\*\*/gu, "").trim();
      const role = line.replace(/^[【\[]/u, "").match(rolePattern);
      if (role) {
        speaker = humanRole.test(role[1]) ? "human" : "ai";
        section = "";
        line = role[2].trim();
      }
      if (!line || speaker === "ai") continue;

      const label = line.replace(/^(?:#{1,6}\s+|[-*•・]\s*)/u, "").replace(/^[【\[（(]/u, "").match(headingPattern);
      if (label) {
        section = headings.get(label[1].toLowerCase());
        if (label[2].trim()) add(section, label[2], true);
        continue;
      }
      if (/^(?:#{1,6}\s|---+$|【[^】]+】|[^:：]{1,24}[:：]\s*$)/u.test(line)) {
        section = "";
        continue;
      }
      if (section) {
        add(section, line, true);
        continue;
      }
      const parts = sentences(line);
      for (let i = 0; i < parts.length; i++) {
        const field = inferField(parts[i]);
        if (!field) continue;
        let quote = parts[i];
        // Preserve an immediately attached exception or reservation.
        while (i + 1 < parts.length && /^(?:ただし|ただ、|ただ，|但し|もっとも|一方で|例外|ただまだ|\bexcept\b|\bhowever\b|\bbut\b)/iu.test(parts[i + 1])) {
          quote += (/^[a-z]/iu.test(parts[i + 1]) ? " " : "") + parts[++i];
        }
        add(field, quote, false);
      }
    }

    const result = { goal: "", decided: "", next: "" };
    for (const field of Object.keys(result)) {
      const all = matches[field];
      const preferred = all.some(item => item.explicit) ? all.filter(item => item.explicit) : all;
      const unique = [...new Set(preferred.map(item => item.value))];
      const limit = field === "goal" ? 2 : field === "decided" ? 4 : 3;
      result[field] = unique.slice(-limit).join("\n");
    }
    return result;
  }

  function format(card = {}) {
    const titles = { goal: "目的", decided: "決まったこと", next: "次に頼みたいこと" };
    const sections = Object.entries(titles).map(([field, title]) => {
      const value = String(card[field] ?? "").trim() || "（未記入）";
      return "## " + title + "\n" + value;
    });
    return ["# AIへの引き継ぎカード", ...sections].join("\n\n");
  }

  globalThis.Handoff = Object.freeze({ extract, format });
})();
