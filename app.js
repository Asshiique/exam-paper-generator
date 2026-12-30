"use strict";
/*
 * Exam Paper Generator
 * A free, open-source question-paper builder for school teachers.
 * Everything runs in the browser: no server, no sign-up, works offline.
 */

const STORAGE_KEY = "exam-paper-generator-v1";
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

let state = blankPaper();
let view = "paper"; // "paper" | "key"

function blankPaper() {
  return {
    school: "", exam: "", className: "", subject: "", time: "", maxMarks: "",
    sections: []
  };
}

function blankSection() {
  return { title: "", instruction: "", questions: [blankQuestion()] };
}

function blankQuestion() {
  return { type: "mcq", marks: 1, text: "", options: "", answer: "" };
}

/* ---------------- Sample paper (Grade 7 IT, 20 marks) ---------------- */
function samplePaper() {
  return {
    school: "Emerald International School",
    exam: "Second Term Examination",
    className: "VII",
    subject: "Information Technology",
    time: "1 hour",
    maxMarks: 20,
    sections: [
      {
        title: "Choose the correct answer",
        instruction: "Choose the correct answer. (5 × 1 = 5)",
        questions: [
          { type: "mcq", marks: 1, text: "Which of the following is platform dependent?",
            options: "Native Apps\nWeb Apps\nBoth (a) and (b)", answer: "(a) Native Apps" },
          { type: "mcq", marks: 1, text: "Apps for Android devices can be downloaded from _____.",
            options: "App Store\nPlay Store\nMicrosoft Store", answer: "(b) Play Store" },
          { type: "mcq", marks: 1, text: "In HTML, a numbered list is created using the _____ tag.",
            options: "<UL>\n<OL>\n<DL>", answer: "(b) <OL>" },
          { type: "mcq", marks: 1, text: "Which tag is used to create a row in an HTML table?",
            options: "<TD>\n<TH>\n<TR>", answer: "(c) <TR>" },
          { type: "mcq", marks: 1, text: "WhatsApp is an example of a _____ app.",
            options: "Communication\nEducation\nShopping", answer: "(a) Communication" }
        ]
      },
      {
        title: "Fill in the blanks",
        instruction: "Fill in the blanks. (5 × 1 = 5)",
        questions: [
          { type: "fill", marks: 1, text: "_____ applications are designed to run on personal computers.", options: "", answer: "Desktop" },
          { type: "fill", marks: 1, text: "_____ apps always require Internet connectivity to run.", options: "", answer: "Web" },
          { type: "fill", marks: 1, text: "Lists placed inside other lists are called _____ lists.", options: "", answer: "Nested" },
          { type: "fill", marks: 1, text: "The width of the border of a table is defined by the _____ attribute.", options: "", answer: "BORDER" },
          { type: "fill", marks: 1, text: "In MIT App Inventor, a new project opens in the _____ view.", options: "", answer: "Designer" }
        ]
      },
      {
        title: "Answer the following",
        instruction: "Answer in two or three sentences. (3 × 2 = 6)",
        questions: [
          { type: "short", marks: 2, text: "What are native apps? Write any two advantages of native apps.", options: "",
            answer: "Native apps are developed for a specific operating system and work only on that platform (1 mark). Any two advantages: fast; highly compatible; maximum utilisation of hardware resources such as camera, contacts and sensors (1 mark)." },
          { type: "short", marks: 2, text: "Write the names of any two attributes of the <TABLE> tag and their functions.", options: "",
            answer: "Any two: BORDER – width of table border; BGCOLOR – background colour; WIDTH – width of table; ALIGN – horizontal alignment; CELLPADDING – space between cell content and cell border; CELLSPACING – space between cells (1 mark each)." },
          { type: "short", marks: 2, text: "Neetu wants to buy a wrist watch online. Suggest a suitable app for her and name the category of that app.", options: "",
            answer: "Amazon / Flipkart / Ajio / Myntra (1 mark). It is a Shopping app (1 mark)." }
        ]
      },
      {
        title: "Write the HTML code",
        instruction: "Write the HTML code to create a table with headings Name, Subject, Marks and two rows: Nita – English – 45 and Vihan – Maths – 48. (4 marks)",
        questions: [
          { type: "code", marks: 4, text: "Write the complete HTML code for the table described above.", options: "",
            answer: "<HTML>\n<HEAD><TITLE>Marks</TITLE></HEAD>\n<BODY>\n<TABLE BORDER=\"1\">\n<TR><TH>Name</TH><TH>Subject</TH><TH>Marks</TH></TR>\n<TR><TD>Nita</TD><TD>English</TD><TD>45</TD></TR>\n<TR><TD>Vihan</TD><TD>Maths</TD><TD>48</TD></TR>\n</TABLE>\n</BODY>\n</HTML>\nMarking: table structure with BORDER (1), heading row with <TH> (1), two data rows with <TR> and <TD> (2)." }
        ]
      }
    ]
  };
}

/* ---------------- Helpers ---------------- */
const $ = (sel) => document.querySelector(sel);

function esc(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function sectionMarks(section) {
  return section.questions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0);
}

function totalMarks() {
  return state.sections.reduce((sum, s) => sum + sectionMarks(s), 0);
}

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* private mode */ }
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) state = { ...blankPaper(), ...JSON.parse(raw) };
  } catch (e) { /* corrupted save: start fresh */ }
}

/* ---------------- Editor rendering ---------------- */
const fieldMap = [
  ["#f-school", "school"], ["#f-exam", "exam"], ["#f-class", "className"],
  ["#f-subject", "subject"], ["#f-time", "time"], ["#f-marks", "maxMarks"]
];

function renderEditor() {
  for (const [sel, key] of fieldMap) $(sel).value = state[key] ?? "";

  const host = $("#sections-editor");
  host.innerHTML = "";
  const tplSection = $("#tpl-section");
  const tplQuestion = $("#tpl-question");

  state.sections.forEach((section, si) => {
    const node = tplSection.content.firstElementChild.cloneNode(true);
    node.querySelector("legend").textContent =
      `Section ${LETTERS[si] || si + 1} — ${sectionMarks(section)} marks`;

    const title = node.querySelector(".s-title");
    title.value = section.title;
    title.addEventListener("input", () => { section.title = title.value; update(); });

    const instruction = node.querySelector(".s-instruction");
    instruction.value = section.instruction;
    instruction.addEventListener("input", () => { section.instruction = instruction.value; update(); });

    const qHost = node.querySelector(".questions-editor");
    section.questions.forEach((q, qi) => {
      const qNode = tplQuestion.content.firstElementChild.cloneNode(true);
      const type = qNode.querySelector(".q-type");
      const marks = qNode.querySelector(".q-marks");
      const text = qNode.querySelector(".q-text");
      const options = qNode.querySelector(".q-options");
      const optionsWrap = qNode.querySelector(".q-options-wrap");
      const answer = qNode.querySelector(".q-answer");

      type.value = q.type; marks.value = q.marks; text.value = q.text;
      options.value = q.options; answer.value = q.answer;
      optionsWrap.style.display = q.type === "mcq" ? "" : "none";

      type.addEventListener("change", () => {
        q.type = type.value;
        optionsWrap.style.display = q.type === "mcq" ? "" : "none";
        update();
      });
      marks.addEventListener("input", () => { q.marks = Number(marks.value) || 0; update(false); });
      text.addEventListener("input", () => { q.text = text.value; update(false); });
      options.addEventListener("input", () => { q.options = options.value; update(false); });
      answer.addEventListener("input", () => { q.answer = answer.value; update(false); });

      qNode.querySelector(".btn-remove-question").addEventListener("click", () => {
        section.questions.splice(qi, 1);
        update();
      });
      qHost.appendChild(qNode);
    });

    node.querySelector(".btn-add-question").addEventListener("click", () => {
      section.questions.push(blankQuestion());
      update();
    });
    node.querySelector(".btn-remove-section").addEventListener("click", () => {
      if (confirm(`Remove Section ${LETTERS[si] || si + 1} and all its questions?`)) {
        state.sections.splice(si, 1);
        update();
      }
    });

    host.appendChild(node);
  });
}

/* ---------------- Preview rendering ---------------- */
function answerLines(q) {
  const counts = { short: 2, long: 6, code: 8 };
  const n = counts[q.type] || 0;
  if (!n) return "";
  return `<div class="answer-lines">${"<div></div>".repeat(n)}</div>`;
}

function renderPreview() {
  const host = $("#preview");
  const isKey = view === "key";
  const hasContent = state.sections.some((s) => s.questions.some((q) => q.text.trim()));

  if (!hasContent && !state.school) {
    host.innerHTML = `<p class="empty">Your paper preview will appear here.<br>
      Fill in the details on the left, or click “Load sample paper” to see an example.</p>`;
    return;
  }

  let html = "";
  if (isKey) html += `<p class="key-note">ANSWER KEY — FOR TEACHER ONLY<br>Do not print this page for students.</p>`;
  html += `<h1>${esc(state.school)}</h1>`;
  html += `<h2>${esc(state.exam)}</h2>`;
  html += `<div class="meta">
      <span><strong>CLASS:</strong> ${esc(state.className)}</span>
      <span class="subject">${esc(state.subject)}</span>
      <span><strong>TIME:</strong> ${esc(state.time)}</span>
    </div>`;
  if (state.maxMarks !== "") html += `<div class="marks-line">MARK:${esc(state.maxMarks)}</div>`;

  state.sections.forEach((section, si) => {
    html += `<h3 class="section-title"><span>${LETTERS[si] || si + 1}. ${esc(section.title)}</span>
             <span>(${sectionMarks(section)} marks)</span></h3>`;
    if (section.instruction) html += `<p class="instruction">${esc(section.instruction)}</p>`;
    html += `<ol class="questions">`;
    section.questions.forEach((q) => {
      html += `<li>${esc(q.text)}`;
      if (q.type === "mcq" && q.options.trim()) {
        const opts = q.options.split("\n").map((o) => o.trim()).filter(Boolean);
        html += `<ul class="options">` +
          opts.map((o, i) => `<li>(${String.fromCharCode(97 + i)}) ${esc(o)}</li>`).join("") +
          `</ul>`;
      }
      if (isKey) {
        if (q.answer.trim()) {
          html += q.type === "code"
            ? `<pre class="code-answer">${esc(q.answer)}</pre>`
            : `<div><strong>Ans:</strong> ${esc(q.answer)}</div>`;
        }
      } else {
        html += answerLines(q);
      }
      html += `</li>`;
    });
    html += `</ol>`;
  });

  host.innerHTML = html;
}

function renderMarksCheck() {
  const el = $("#marks-check");
  const total = totalMarks();
  const max = Number(state.maxMarks);
  if (!state.maxMarks || Number.isNaN(max)) {
    el.textContent = total ? `Questions add up to ${total} marks.` : "";
    el.className = "marks-check";
  } else if (total === max) {
    el.textContent = `✓ Questions add up to ${total} marks — matches the maximum.`;
    el.className = "marks-check ok";
  } else {
    el.textContent = `⚠ Questions add up to ${total} marks, but maximum marks is ${max}.`;
    el.className = "marks-check bad";
  }
}

/* update(rebuildEditor): typing shouldn't rebuild the editor (it would lose focus),
   but adding/removing sections or questions should. */
function update(rebuildEditor = true) {
  save();
  if (rebuildEditor) renderEditor();
  else {
    // keep section legends (marks) fresh without stealing focus
    document.querySelectorAll("#sections-editor fieldset").forEach((fs, si) => {
      const legend = fs.querySelector("legend");
      if (legend && state.sections[si]) {
        legend.textContent = `Section ${LETTERS[si] || si + 1} — ${sectionMarks(state.sections[si])} marks`;
      }
    });
  }
  renderPreview();
  renderMarksCheck();
}

/* ---------------- Wiring ---------------- */
for (const [sel, key] of fieldMap) {
  $(sel).addEventListener("input", (e) => {
    state[key] = key === "maxMarks" ? e.target.value : e.target.value;
    update(false);
  });
}

$("#btn-add-section").addEventListener("click", () => {
  state.sections.push(blankSection());
  update();
});

$("#btn-sample").addEventListener("click", () => {
  if (state.sections.length && !confirm("Replace the current paper with the sample paper?")) return;
  state = samplePaper();
  update();
});

$("#btn-clear").addEventListener("click", () => {
  if (!confirm("Clear the whole paper and start again?")) return;
  state = blankPaper();
  update();
});

function setView(next) {
  view = next;
  $("#tab-paper").classList.toggle("active", view === "paper");
  $("#tab-key").classList.toggle("active", view === "key");
  renderPreview();
}
$("#tab-paper").addEventListener("click", () => setView("paper"));
$("#tab-key").addEventListener("click", () => setView("key"));

$("#btn-print-paper").addEventListener("click", () => { setView("paper"); window.print(); });
$("#btn-print-key").addEventListener("click", () => { setView("key"); window.print(); });

$("#btn-export").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "question-paper.json";
  a.click();
  URL.revokeObjectURL(a.href);
});

$("#file-import").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!data || !Array.isArray(data.sections)) throw new Error("bad format");
    state = { ...blankPaper(), ...data };
    update();
  } catch (err) {
    alert("That file could not be imported. Please choose a JSON file exported from this tool.");
  }
  e.target.value = "";
});

/* ---------------- Start ---------------- */
load();
if (!state.sections.length && !state.school) state = samplePaper();
update();

/* ---------------- Mobile quick actions + PWA ---------------- */
const scrollToEl = (sel) => document.querySelector(sel)?.scrollIntoView({ behavior: "smooth", block: "start" });
$("#mb-edit")?.addEventListener("click", () => scrollToEl("#editor"));
$("#mb-preview")?.addEventListener("click", () => { setView("paper"); scrollToEl("#preview-wrap"); });
$("#mb-print")?.addEventListener("click", () => { setView("paper"); window.print(); });
$("#mb-share")?.addEventListener("click", async () => {
  const shareData = {
    title: "Exam Paper Generator",
    text: "Free tool for teachers to create exam question papers with answer keys. No sign-up needed.",
    url: "https://asshiique.github.io/exam-paper-generator/"
  };
  try {
    if (navigator.share) await navigator.share(shareData);
    else {
      await navigator.clipboard.writeText(shareData.url);
      alert("Link copied — paste it into WhatsApp to share with teachers.");
    }
  } catch (e) { /* user cancelled share sheet */ }
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => { /* offline support is optional */ });
  });
}
