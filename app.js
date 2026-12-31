let lessonQueue = [];
"use strict";
/*
 * Exam Paper Generator
 * A free, open-source question-paper builder for school teachers.
 * Everything runs in the browser: no server, no sign-up, works offline.
 */

const STORAGE_KEY = "exam-paper-generator-v2-clean";
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

let state = blankPaper();
let view = "paper"; // "paper" | "key"

function blankPaper() {
  return {
    school: "", exam: "", className: "", subject: "", time: "", maxMarks: "", answerInPaper: false, textSize: 14, headingSize: 16, font: "times",
    sections: []
  };
}

function blankSection() {
  return { title: "", instruction: "", questions: [blankQuestion()] };
}

function blankQuestion() {
  return { type: "mcq", marks: 1, text: "", options: "", answer: "", image: "" };
}

/* ---------------- Sample paper (generic demo, 10 marks) ---------------- */
function samplePaper() {
  return {
    school: "ABC School",
    exam: "Second Term Examination",
    className: "V",
    subject: "English",
    time: "45 minutes",
    maxMarks: 10,
    sections: [
      {
        title: "Choose the correct answer",
        instruction: "Choose the correct answer. (3 \u00d7 1 = 3)",
        questions: [
          { type: "mcq", marks: 1, text: "What is the opposite of 'happy'?",
            options: "Sad\nGlad\nJoyful\nHappy", answer: "(a) Sad" },
          { type: "mcq", marks: 1, text: "Which is a noun?",
            options: "Run\nBook\nQuickly\nBeautiful", answer: "(b) Book" },
          { type: "mcq", marks: 1, text: "The sun rises in the _____.",
            options: "West\nNorth\nEast\nSouth", answer: "(c) East" }
        ]
      },
      {
        title: "Fill in the blanks",
        instruction: "Fill in the blanks. (2 \u00d7 1 = 2)",
        questions: [
          { type: "fill", marks: 1, text: "A baby dog is called a _____.", options: "", answer: "puppy" },
          { type: "fill", marks: 1, text: "Plural of 'child' is _____.", options: "", answer: "children" }
        ]
      },
      {
        title: "Answer the following",
        instruction: "Write five sentences. (1 \u00d7 5 = 5)",
        questions: [
          { type: "long", marks: 5, text: "Write five sentences about your school.", options: "", answer: "Any five correct sentences." }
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
  const fm = $("#f-marks");
  if (fm && state.maxMarks !== "" && state.maxMarks != null && ![...fm.options].some(o=>o.value===String(state.maxMarks))) {
    const opt = document.createElement("option"); opt.value = String(state.maxMarks); opt.textContent = String(state.maxMarks); fm.appendChild(opt);
  }
  for (const [sel, key] of fieldMap) {
    const el=$(sel); let v=state[key] ?? "";
    if (key==="className") v=romanClass(v);
    if (key==="time") v=String(v).toLowerCase();
    if (el && el.tagName==="SELECT" && v && ![...el.options].some(o=>o.value===String(v))) {
      const o=document.createElement("option"); o.value=String(v); o.textContent=String(v); el.appendChild(o);
    }
    if (el) el.value=v;
  }
  const aip = $("#f-answer-in-paper"); if (aip) aip.checked = !!state.answerInPaper;
  const ts = $("#f-text-size"); if (ts) ts.value = String(state.textSize || 14);
  const hs = $("#f-heading-size"); if (hs) hs.value = String(state.headingSize || 16);
  document.documentElement.style.setProperty("--paper-text", (state.textSize || 14) + "pt");
  document.documentElement.style.setProperty("--paper-heading", (state.headingSize || 16) + "pt");
  const ff = $("#f-font"); if (ff) ff.value = state.font || "times";
  const fonts = {
    times: '"Times New Roman", Times, serif',
    malayalam: '"Noto Sans Malayalam", "Malayalam Sangam MN", "Kartika", sans-serif',
    arial: 'Arial, Helvetica, sans-serif',
    georgia: 'Georgia, "Times New Roman", serif',
    hindi: '"Noto Sans Devanagari", "Mangal", sans-serif',
    urdu: '"Noto Nastaliq Urdu", "Noto Naskh Arabic", serif'
  };
  document.documentElement.style.setProperty("--paper-font", fonts[state.font] || fonts.times);

  const host = $("#sections-editor");
  host.innerHTML = "";
  const tplSection = $("#tpl-section");
  const tplQuestion = $("#tpl-question");

  state.sections.filter(sec => sec.questions.some(q => q.text.trim())).forEach((section, si) => {
    const node = tplSection.content.firstElementChild.cloneNode(true);
    node.querySelector("legend").textContent =
      `Section ${LETTERS[si] || si + 1} — ${sectionMarks(section)} ${sectionMarks(section)===1?"mark":"marks"}`;

    const title = node.querySelector(".s-title");
    if (![...title.options].some(o => o.value === section.title)) {
      const o = document.createElement("option"); o.value = section.title; o.textContent = section.title; title.appendChild(o);
    }
    title.value = section.title;
    title.addEventListener("input", () => { section.title = title.value; update(false); });
    title.addEventListener("change", () => {
      const map = { "fill in the blanks": "fill", "choose the correct answer": "mcq",
        "name the following": "name", "true or false": "truefalse",
        "one word answer": "oneword", "answer the following": "short", "match the following": "match" };
      const tp = map[title.value.trim().toLowerCase()];
      section.instruction = { fill: "Fill in the blanks with suitable words.",
        mcq: "Choose the correct answer.", name: "Name the following.",
        truefalse: "Write True or False.", oneword: "Write one word answers.",
        short: "Answer in two or three sentences.", match: "Match the following." }[tp] || section.instruction;
      if (tp && typeof regenerateSection === "function") regenerateSection(section, tp);
      section.title = title.value;
      update();
    });

    const instruction = node.querySelector(".s-instruction");
    instruction.value = section.instruction;
    instruction.addEventListener("input", () => { section.instruction = instruction.value; update(false); });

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
        // Regenerate this question in new type from lesson
        const tmp = { title: section.title, questions: [q] };
        if (typeof regenerateSection === "function" && regenerateSection(tmp, q.type)) {
          Object.assign(q, tmp.questions[0]);
        }
        update();
      });
      marks.addEventListener("input", () => { q.marks = Math.min(10, Math.max(0, Number(marks.value) || 0)); update(false); });
      text.addEventListener("input", () => { q.text = text.value; update(false); });
      options.addEventListener("input", () => { q.options = options.value; update(false); });
      answer.addEventListener("input", () => { q.answer = answer.value; update(false); });

      const imgFile = qNode.querySelector(".q-image-file");
      const imgPrev = qNode.querySelector(".q-image-preview");
      const showImg = () => {
        imgPrev.innerHTML = q.image
          ? `<img src="${q.image}" alt="Question image" style="max-width:180px;border:1px solid #ccc;border-radius:8px">
             <button type="button" class="danger-outline q-image-remove">Remove image</button>` : "";
        imgPrev.querySelector(".q-image-remove")?.addEventListener("click", () => { q.image = ""; update(); });
      };
      showImg();
      imgFile.addEventListener("change", () => {
        const file = imgFile.files[0]; if (!file) return;
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, 900 / img.width);
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
          q.image = canvas.toDataURL("image/jpeg", 0.82);
          URL.revokeObjectURL(img.src);
          update();
        };
        img.src = URL.createObjectURL(file);
      });

      qNode.querySelector(".btn-remove-question").addEventListener("click", () => {
        section.questions.splice(qi, 1);
        update();
      });
      qHost.appendChild(qNode);
    });

    node.querySelector(".btn-add-question").addEventListener("click", () => {
      section.questions.push({...blankQuestion(), text:"New question — tap to edit"});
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
  const counts = state.answerInPaper
    ? { short: 3, long: 8, code: 8, name: 1, oneword: 1, fill: 1, mcq: 1, truefalse: 1 }
    : {};
  const n = counts[q.type] || 0;
  if (!n) return "";
  return `<div class="answer-lines">${"<div></div>".repeat(n)}</div>`;
}

function renderPreview() {
  const host = $("#preview");
  const isKey = view === "key";
  const hasContent = state.sections.some((s) => s.questions.some((q) => q.text.trim()));

  if (!hasContent && !state.school) {
    host.innerHTML = `<p class="empty">Your neat paper will appear here.<br>
      Paste your questions in Step 1 and tap the green button.<br>
      Or tap “See a sample paper” at the top.</p>`;
    return;
  }

  host.classList.toggle("big", !!state.answerInPaper && !isKey);
  let html = "";
  if (isKey) html += `<p class="key-note">ANSWER KEY — FOR TEACHER ONLY<br>Do not print this page for students.</p>`;
  html += `<h1>${esc(state.school)}</h1>`;
  if (state.exam) html += `<h2>${esc(state.exam)}</h2>`;
  if (state.subject) html += `<h2 class="paper-subject">${esc(state.subject)}</h2>`;
  html += `<div class="meta">
      <div class="meta-left">
        <div><strong>CLASS:</strong> ${esc(romanClass(state.className))}</div>
      </div>
      <div class="meta-right">
        <div><strong>TIME:</strong> ${esc(state.time)}</div>
        ${state.maxMarks !== "" ? `<div><strong>MARKS:</strong> ${esc(state.maxMarks)}</div>` : ""}
      </div>
    </div>`;
  if (state.answerInPaper && !isKey) {
    html += `<div class="name-lines">
      <span><strong>Name:</strong> ________________________</span>
      <span><strong>Class:</strong> __________</span>
      <span><strong>Roll No:</strong> __________</span>
    </div>`;
  }

  state.sections.filter(sec => sec.questions.some(q => q.text.trim())).forEach((section, si) => {
    html += `<h3 class="section-title"><span>${LETTERS[si] || si + 1}. ${esc(/^\d+$/.test(section.title.trim())?"Answer the following":section.title)}</span>
             <span class="sec-marks">(${sectionMarks(section)} ${sectionMarks(section)===1?"mark":"marks"})</span></h3>`;
    if (section.instruction &&
        !section.instruction.toLowerCase().includes(section.title.toLowerCase().slice(0, 12)))
      html += `<p class="instruction">${esc(section.instruction.replace(/\(\s*\d+\s*[*x]\s*\d+\s*=\s*\d+\s*\)/i, "").trim())}</p>`;
    const matchQs = section.questions.filter(q=>q.type==="match" && q.text.trim());
    if (matchQs.length) {
      const rights = matchQs.map(q=>q.options||q.answer);
      const shuffled = rights.map((_,j)=>rights[(j+1)%rights.length]);
      html += `<table class="match-table" style="width:100%;border-collapse:collapse"><tr><th style="border:1px solid #000;text-align:left;padding:4px">A</th><th style="border:1px solid #000;text-align:left;padding:4px">B</th></tr>` +
        matchQs.map((q,j)=>`<tr><td style="border:1px solid #000;padding:4px">${j+1}. ${esc(q.text)}</td><td style="border:1px solid #000;padding:4px">${String.fromCharCode(97+j)}) ${esc(shuffled[j])}</td></tr>`).join("") + `</table>`;
      if (isKey) html += `<div><strong>Ans:</strong> ${matchQs.map((q,j)=>`${j+1}-${String.fromCharCode(97+((j+matchQs.length-1)%matchQs.length))}`).join(", ")}</div>`;
    }
    html += `<ol class="questions">`;
    section.questions.filter(q => q.text.trim() && q.type !== "match").forEach((q) => {
      html += `<li>${esc(q.text)}`;
      if (q.image) html += `<div><img class="q-image" src="${q.image}" alt="Question image"></div>`;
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
    el.textContent = total ? `Total marks of your questions: ${total}.` : "";
    el.className = "marks-check";
  } else if (total === max) {
    el.textContent = `✓ Perfect! Total is ${total} marks.`;
    el.className = "marks-check ok";
  } else {
    el.textContent = `⚠ Please check: questions total ${total} marks, but you wrote total marks ${max}.`;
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
        legend.textContent = `Section ${LETTERS[si] || si + 1} — ${sectionMarks(state.sections[si])} ${sectionMarks(state.sections[si])===1?"mark":"marks"}`;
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

$("#f-answer-in-paper")?.addEventListener("change", (e) => {
  state.answerInPaper = e.target.checked;
  update(false);
});

$("#btn-add-section").addEventListener("click", () => {
  state.sections.push({title:"Answer the following",instruction:"",questions:[{...blankQuestion(),text:"New question — tap to edit"}]});
  update();
});

$("#btn-sample").addEventListener("click", () => {
  if (state.sections.length && !confirm("Show SAMPLE paper? This is only an example. Your current paper is saved in My papers and you can undo after.\n\nസാമ്പിൾ പേപ്പർ കാണിക്കട്ടെ? ഇത് ഉദാഹരണം മാത്രമാണ്.")) return;
  backupBeforeReplace(); state = samplePaper();
  update();
  alert("This is a SAMPLE paper (example only). Change school name and questions in Steps 2 and 3 to make it yours.\n\nഇത് സാമ്പിൾ മാത്രമാണ്.");
  setView("paper"); scrollToEl("#preview-wrap");
});

$("#btn-clear").addEventListener("click", () => {
  if (!confirm("Remove everything and start again?\n\nഎല്ലാം മായ്ച്ച് വീണ്ടും തുടങ്ങട്ടെ?")) return;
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

function printOnlyPaper(view){
  setView(view); document.title = view==="key" ? "Answer Key" : "Question Paper";
  const hide = ["#my-papers",".hero-menu",".app-header",".editor",".preview-tabs",".preview-actions",".app-footer",".mobile-bar",".back-top"];
  hide.forEach(sel=>document.querySelectorAll(sel).forEach(el=>{el.dataset._d=el.style.display;el.style.display="none";}));
  setTimeout(()=>{ window.print();
    setTimeout(()=>hide.forEach(sel=>document.querySelectorAll(sel).forEach(el=>{el.style.display=el.dataset._d||"";})),800);
  },80);
}
$("#btn-print-paper").addEventListener("click", () => printOnlyPaper("paper"));
$("#btn-print-key").addEventListener("click", () => printOnlyPaper("key"));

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
    alert("Sorry, that file cannot be opened here. Please choose a copy saved from this tool.");
  }
  e.target.value = "";
});

/* ---------------- Start ---------------- */
load();
// Start clean: no sample content unless the teacher taps "See a sample paper".
update();

/* ---------------- Mobile quick actions + PWA ---------------- */
const scrollToEl = (sel) => document.querySelector(sel)?.scrollIntoView({ behavior: "smooth", block: "start" });
$("#mb-edit")?.addEventListener("click", () => scrollToEl("#editor"));
$("#mb-preview")?.addEventListener("click", () => { setView("paper"); setView("paper"); scrollToEl("#preview-wrap"); });
$("#mb-print")?.addEventListener("click", () => printOnlyPaper("paper"));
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
      alert("Link copied. Now paste it in WhatsApp to share with teachers.");
    }
  } catch (e) { /* user cancelled share sheet */ }
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").then((reg) => reg.update()).catch(() => {});
    let refreshed = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!refreshed) { refreshed = true; window.location.reload(); }
    });
  });
}

/* ---------------- "Fix my paper": paste-and-format parser ---------------- */
// PARSER-START (pure functions, unit-testable)
function parsePastedPaper(raw) {
  const result = { ...blankPaper(), sections: [] };
  let rawText = String(raw || "").replace(/\r/g, "");
  // Split inline roman-numeral sections: "... II. Match the following ..."
  rawText = rawText.replace(/\s+((?:II|III|IV|V|VI)\.\s+[A-Z][A-Za-z ]{3,})/g, "\n$1");
  const lines = rawText.split("\n");
  let section = null;
  let question = null;

  const ensureSection = () => {
    if (!section) {
      section = { title: "Questions", instruction: "", questions: [] };
      result.sections.push(section);
    }
    return section;
  };
  const finishQuestion = () => { question = null; };

  const splitOptions = (line) => {
    // "(a) x (b) y (c) z" or "a) x  b) y  c) z"
    const parts = line.split(/\(?[a-dA-D][).]\s+/).map((p) => p.trim()).filter(Boolean);
    return parts.length >= 2 ? parts : null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Header fields
    let m;
    if (/^(mark|marks|time)\s*[:\-]/i.test(line) && /\b(mark|time)\s*[:\-]/i.test(line.slice(5))) {
      const tm = line.match(/time\s*[:\-]?\s*([\d.]+\s*(?:hr|hour|min)[a-z]*)/i);
      const mk = line.match(/marks?\s*[:\-]?\s*(\d+)/i);
      if (tm && !result.time) result.time = tm[1];
      if (mk && !result.maxMarks) result.maxMarks = mk[1];
      continue;
    }
    if ((m = line.match(/^class\s*[:\-]?\s*(\S+)\s+([A-Za-z ]+?)\s+marks?\s*[:\-]?\s*(\d+)(?:\s+time\s*[:\-]?\s*(.+))?$/i))) {
      result.className = m[1]; result.subject = m[2].trim(); result.maxMarks = m[3]; if(m[4]) result.time=m[4].trim(); continue;
    }
    if ((m = line.match(/^([A-Za-z ]+?)\s+class\s*[:\-]?\s*(\S+)$/i)) && line.length < 40) {
      if (!result.subject || /evs/i.test(result.subject)) result.subject = m[1].trim();
      result.className = m[2]; continue;
    }
    if ((m = line.match(/^class\s*[:\-]?\s*(.+)$/i))) { result.className = m[1].trim(); continue; }
    if ((m = line.match(/^(.+?)\s+time\s*[:\-]?\s*([\d.]+\s*(?:hr|hour|min)[a-z]*)\s+(?:maximum\s+)?marks?\s*[:\-]?\s*(\d+)$/i))) {
      result.subject = m[1].replace(/^subject\s*[:\-]?\s*/i,"").trim(); result.time = m[2].trim(); result.maxMarks = m[3]; continue; }
    if ((m = line.match(/^(?:grade|class|standard)\s*[:\-]?\s*(\d+|[IVX]+)\b/i)) && !result.className) { result.className=m[1]; if(/question paper/i.test(line)) continue; }
    if (/best of luck|answer all the questions|^name\s*:/i.test(line)) continue;
    if ((m = line.match(/^subject\s*[:\-]?\s*(.+)$/i))) { result.subject = m[1].trim(); continue; }
    if ((m = line.match(/^time\s*[:\-]?\s*(.+)$/i))) { result.time = m[1].trim(); continue; }
    if ((m = line.match(/^(?:max(?:imum)?\s*)?marks?\s*[:\-]?\s*(\d+(?:\.\d+)?)$/i))) { result.maxMarks = m[1]; continue; }
    if (/examination|term exam|unit test|annual exam/i.test(line) && !result.exam && line.length < 60) {
      result.exam = line.replace(/\s+/g, " "); continue;
    }
    if (/school|college|academy|vidyalaya/i.test(line) && !result.school && line.length < 70 && !/^\d/.test(line)) {
      result.school = line.replace(/\s+/g, " "); continue;
    }

    // Answer line for previous question
    if ((m = line.match(/^(?:ans(?:wer)?|key)\s*[:\-]\s*(.+)$/i)) && question) {
      question.answer = (question.answer ? question.answer + "\n" : "") + m[1].trim();
      continue;
    }

    // Section heading: "A. CHOOSE..." / "B) Fill in..." / ALL-CAPS heading
    if ((m = line.match(/^(?:II|III|IV|V|VI|I)\.\s+(.+)$/)) ||
        (m = line.match(/^[A-Za-z][).]\s+(.+)$/)) ||
        (m = line.match(/^[A-Za-z]\s+((?:choose|match|answer|fill|name|true|one word|write)\b.+)$/i)) ||
        (/^[A-Z][A-Z \-/&]{5,}$/.test(line.replace(/\(\d+\s*marks?\)/i, "").trim()) && line.length < 70)) {
      const titleRaw = (m ? m[1] : line).trim();
      const perQ = titleRaw.match(/\(\s*\d+\s*[*x×]\s*(\d+(?:\.\d+)?)\s*=\s*\d+(?:\s*marks?)?\s*\)/i);
      section = {
        perQuestionMarks: perQ ? Number(perQ[1]) : null,
        title: (()=>{ let t=titleRaw.replace(/\(?\s*\d+\s*[*x×]\s*\d+\s*=\s*\d+(?:\s*marks?)?\s*\)?/i,"").replace(/\(?\d+(?:\.\d+)?\s*marks?\)?/i,"").trim();
          if(/one[- ]word/i.test(t)) return "One word answer";
          if(/true/i.test(t)) return "True or False";
          if(/match/i.test(t)) return "Match the following";
          if(/fill/i.test(t)) return "Fill in the blanks";
          if(/name/i.test(t)) return "Name the following";
          if(/choose/i.test(t)) return "Choose the correct answer";
          if(/answer|write/i.test(t)) return "Answer the following";
          return t.replace(/\b\w/g,c=>c.toUpperCase()); })(),
        instruction: "",
        questions: []
      };
      result.sections.push(section);
      finishQuestion();
      continue;
    }

    // Question: "1. ..." / "2) ..."
    if ((m = line.match(/^\d+\s*[).]\s*(.+)$/))) {
      ensureSection();
      let text = m[1].trim();
      const inlineAns = text.match(/\bAns(?:wer)?\s*[:\-]\s*(.+)$/i);
      let inlineAnswer = "";
      if (inlineAns) { inlineAnswer = inlineAns[1].trim(); text = text.slice(0, inlineAns.index).trim(); }
      let marks = section.perQuestionMarks || 1;
      const mm = text.match(/\((\d+(?:\.\d+)?)\s*marks?\)\s*$/i);
      if (mm) { marks = Number(mm[1]); text = text.replace(mm[0], "").trim(); }
      // options on the same line as the question
      let options = "";
      let optIdx = text.search(/\(a\)\s/i);
      if (optIdx < 0) optIdx = text.search(/\ba\)\s/i);
      if (optIdx > 0) {
        const parts = splitOptions(text.slice(optIdx));
        if (parts) { options = parts.join("\n"); text = text.slice(0, optIdx).trim(); }
      }
      question = { type: options ? "mcq" : "short", marks, text, options, answer: inlineAnswer };
      section.questions.push(question);
      continue;
    }

    // Options line under a question
    if (question && /^\(?[a-dA-D][).]\s+/.test(line)) {
      const parts = splitOptions(line);
      if (parts) {
        const existing = question.options ? question.options.split("\n") : [];
        question.options = existing.concat(parts).join("\n");
        question.type = "mcq";
        continue;
      }
    }

    // Instruction line right after a section heading
    if (section && !question && section.questions.length === 0 && !section.instruction) {
      section.instruction = line;
      continue;
    }

    // Continuation of the current question text
    if (question) {
      question.text += " " + line;
      continue;
    }

    // Anything else before the first section: treat as instruction of a new section
    ensureSection();
    if (!section.instruction) section.instruction = line;
  }

  // Infer question types and clean up
  for (const s of result.sections) {
    for (const q of s.questions) {
      if (q.options) q.type = "mcq";
      else if (/_{3,}/.test(q.text)) q.type = "fill";
      else if (/\b(html|code|program)\b/i.test(q.text) && q.marks >= 3) q.type = "code";
      else if (q.marks >= 3) q.type = "long";
      else q.type = "short";
      if (/match/i.test(s.title)) {
        q.type = "match";
        const pair = q.text.match(/^(.+?)\s*[-\u2013\u2014:]\s*(.+)$/);
        if (pair && !q.options) { q.text = pair[1].trim(); q.options = pair[2].trim(); q.answer = pair[2].trim(); }
        else if (!q.options && q.answer) q.options = q.answer;
      }
    }
    if (/^a\s+b$/i.test(s.title.trim())) s.title = "Match the following";
  }
  result.sections = result.sections.filter((s) => s.questions.length);
  if (/^(1|2|i|ii|lkg|ukg)$/i.test(String(result.className).trim())) result.answerInPaper = true;
  return result;
}
// PARSER-END

const PASTE_EXAMPLE = `ABC School
Second Term Examination
Class: V
Subject: English
Time: 45 minutes
Marks: 10

A. CHOOSE THE CORRECT ANSWER (3 marks)
1. What is the opposite of 'happy'? (1 mark)
(a) Sad (b) Glad (c) Joyful (d) Happy
Ans: (a) Sad
2. Which is a noun? (1 mark)
(a) Run (b) Book (c) Quickly (d) Beautiful
Ans: (b) Book
3. The sun rises in the _____. (1 mark)
(a) West (b) North (c) East (d) South
Ans: (c) East

B. FILL IN THE BLANKS (2 marks)
1. A baby dog is called a _____. (1 mark)
Ans: puppy
2. Plural of 'child' is _____. (1 mark)
Ans: children

C. ANSWER THE FOLLOWING (5 marks)
1. Write five sentences about your school. (5 marks)
Ans: Any five correct sentences.`;

// ---------- Word (.docx) upload: read text, fix alignment ----------
async function docxToText(file) {
  const buf = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(buf.buffer);
  // Find End Of Central Directory record
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("not a docx");
  const count = view.getUint16(eocd + 10, true);
  let off = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder();
  for (let n = 0; n < count; n++) {
    const method = view.getUint16(off + 10, true);
    const compSize = view.getUint32(off + 20, true);
    const nameLen = view.getUint16(off + 28, true);
    const extraLen = view.getUint16(off + 30, true);
    const commentLen = view.getUint16(off + 32, true);
    const localOff = view.getUint32(off + 42, true);
    const name = decoder.decode(buf.slice(off + 46, off + 46 + nameLen));
    if (name === "word/document.xml") {
      const lNameLen = view.getUint16(localOff + 26, true);
      const lExtraLen = view.getUint16(localOff + 28, true);
      const dataStart = localOff + 30 + lNameLen + lExtraLen;
      const comp = buf.slice(dataStart, dataStart + compSize);
      let xml;
      if (method === 0) {
        xml = decoder.decode(comp);
      } else {
        const stream = new Blob([comp]).stream()
          .pipeThrough(new DecompressionStream("deflate-raw"));
        xml = await new Response(stream).text();
      }
      const doc = new DOMParser().parseFromString(xml, "text/xml");
      const paras = [...doc.getElementsByTagName("w:p")].map((p) =>
        [...p.getElementsByTagName("w:t")].map((t) => t.textContent).join("")
      );
      return paras.join("\n");
    }
    off += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error("document.xml not found");
}


// ---------- PDF upload: extract text with PDF.js (loaded only when needed) ----------
async function pdfToText(file) {
  if (!window.pdfjsLib) {
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
      script.onload = resolve; script.onerror = reject;
      document.head.appendChild(script);
    });
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  }
  const data = await file.arrayBuffer();
  const pdf = await window.pdfjsLib.getDocument({ data }).promise;
  let out = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    let lastY = null, line = "";
    for (const item of content.items) {
      const y = Math.round(item.transform[5]);
      if (lastY !== null && Math.abs(y - lastY) > 2) { out.push(line.trim()); line = ""; }
      line += item.str + " ";
      lastY = y;
    }
    if (line.trim()) out.push(line.trim());
  }
  return out.filter(Boolean).join("\n");
}

$("#word-file")?.addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const lower = file.name.toLowerCase();
    const text = lower.endsWith(".txt") ? await file.text()
      : lower.endsWith(".pdf") ? await pdfToText(file)
      : await docxToText(file);
    if (!text.trim()) { alert("Sorry, I could not read questions from that file."); return; }
    $("#paste-box").value = text;
    $("#btn-fix-paper").click();
  } catch (err) {
    alert("Sorry, I could not read that file. Please use a .docx or PDF file, or copy and paste the questions.");
  }
  event.target.value = "";
});

$("#btn-paste-example")?.addEventListener("click", () => {
  if ($("#paste-box").value.trim() && $("#paste-box").value !== PASTE_EXAMPLE && !confirm("Replace your pasted questions with the example?")) return;
  $("#paste-box").value = PASTE_EXAMPLE;
  try{localStorage.setItem("paste-draft",PASTE_EXAMPLE);}catch{}
  $("#paste-box").focus();
});

$("#btn-fix-paper")?.addEventListener("click", () => {
  const raw = $("#paste-box").value;
  if (!raw.trim()) { alert("First paste your questions in the box. Or tap “Show me an example”."); return; }
  const parsed = parsePastedPaper(raw);
  if (!parsed.sections.length) {
    alert("Sorry, I could not find questions. Please number them like 1. 2. 3. and try again.");
    return;
  }
  if (state.sections.some((s) => s.questions.some((q) => q.text.trim())) &&
      !confirm("Make new paper? Old paper is saved in My papers and you can undo after. Tap OK to continue.\n\nപുതിയ പേപ്പർ ഉണ്ടാക്കട്ടെ? OK അമർത്തുക.")) {
    alert("Kept your old paper. Tap Make my paper neat again and tap OK to replace it."); return; }
  // Keep existing header details if the pasted text did not include them
  backupBeforeReplace(); state = {
    school: parsed.school || state.school,
    exam: parsed.school ? parsed.exam : (parsed.exam || state.exam),
    className: romanClass(parsed.className || state.className),
    subject: parsed.subject || state.subject,
    time: String(parsed.time || state.time || "").toLowerCase().replace(/\bhrs?\b/,"hour").replace(/\b1 hour\b/,"1 hour"),
    maxMarks: parsed.maxMarks || state.maxMarks,
    answerInPaper: parsed.answerInPaper || state.answerInPaper,
    sections: parsed.sections
  };
  update();
  setView("paper"); scrollToEl("#preview-wrap");
});

// ---------- Make questions from lesson text ----------
const STOPWORDS = new Set(("the a an and or but if then else of at by for with about into through after over between out against during without before under around among is are was were be been being have has had do does did will would shall should can could may might must i you he she it we they this that these those as to in on from not no yes very also than too so such only own same don should now").split(" "));

function lessonSentences(text) {
  return text.replace(/\s+/g, " ").match(/[^.!?]+[.!?]+/g)?.map(x => x.trim())
    .filter(x => { const w = x.split(" ").length;
      const letters = (x.match(/[A-Za-z]/g)||[]).length;
      const cleanWords = x.split(" ").filter(t=>/^[A-Za-z][A-Za-z'-]*[.,]?$/.test(t)).length;
      return w >= 6 && w <= 26 && !x.includes('"') && (x.match(/,/g)||[]).length <= 2 &&
        letters / x.length > 0.82 && cleanWords / w > 0.85 && !/[<>|§~^_=+\\/@#]/.test(x) &&
        !/\b[a-z]{1,2}\d|\d[a-z]\b/i.test(x) &&
        /\b(is|are|was|were|has|have|means|called|known)\b|\b[a-z]{3,}(s|ed)\b/i.test(x) &&
        !/^(he|she|it|they|we|you|i|and|but|so|then|there|this|that)\b/i.test(x) &&
        !/chapter\s*\d|simple notes|notes for class|introduction to|table of contents|exercise|question|answer the|fill in|choose the|let us discuss|international school|class\s*\d|part\s*(i|ii|1|2)\b|emerald|school\s+class/i.test(x) && (x.match(/[A-Z]/g)||[]).length / Math.max(1,(x.match(/[A-Za-z]/g)||[]).length) < 0.45; }) || [];
}
function keywordsOf(sentence) {
  const words = sentence.replace(/[.,!?;:"'()]/g, "").split(/\s+/);
  return words.filter((w, idx) => /^[A-Za-z][A-Za-z'-]*$/.test(w) && /[aeiou]/i.test(w) && !STOPWORDS.has(w.toLowerCase()) && !/^(true|false|their|there|these|those|each|other|many|good|dark|one|two|day|way)$/i.test(w) &&
    !/(ing|ed|ly)$/i.test(w) &&
    (/^\d/.test(w) || /^[A-Z][a-z]+$/.test(w) ||
     (w.length >= 4 && w.length <= 12 && !/^(which|where|when|what|with|from|into|about|their|there|these|those|them|then|than|also|very|much|many|more|most|such|only|over|under|after|before|because|through|between|true|false|each|other|good|dark)$/i.test(w))));
}
function generateFromLesson(text, totalMarks, level = "normal", lang = "en") {
  const seed = Math.floor(Math.random()*1000);
  const LANGS = {
    ml: { mcq: "ശരിയായ ഉത്തരം തിരഞ്ഞെടുക്കുക", mcqI: "ശരിയായ ഉത്തരം തിരഞ്ഞെടുക്കുക.",
      fill: "വിട്ടുപോയ ഭാഗം പൂരിപ്പിക്കുക", fillI: "അനുയോജ്യമായ വാക്ക് ഉപയോഗിച്ച് പൂരിപ്പിക്കുക.",
      tf: "ശരിയോ തെറ്റോ", tfI: "ശരി അല്ലെങ്കിൽ തെറ്റ് എന്ന് എഴുതുക.",
      ans: "താഴെപ്പറയുന്നവയ്ക്ക് ഉത്തരം എഴുതുക", ansI: "രണ്ടോ മൂന്നോ വാക്യങ്ങളിൽ ഉത്തരം എഴുതുക.",
      true: "ശരി", false: "തെറ്റ്" },
    hi: { mcq: "सही उत्तर चुनिए", mcqI: "सही उत्तर चुनिए।",
      fill: "रिक्त स्थान भरिए", fillI: "उचित शब्दों से रिक्त स्थान भरिए।",
      tf: "सही या गलत", tfI: "सही या गलत लिखिए।",
      ans: "निम्नलिखित के उत्तर दीजिए", ansI: "दो या तीन वाक्यों में उत्तर दीजिए।",
      true: "सही", false: "गलत" },
    ur: { mcq: "صحیح جواب منتخب کریں", mcqI: "صحیح جواب منتخب کریں۔",
      fill: "خالی جگہ پُر کریں", fillI: "مناسب الفاظ سے خالی جگہ پُر کریں۔",
      tf: "صحیح یا غلط", tfI: "صحیح یا غلط لکھیں۔",
      ans: "درج ذیل کے جواب دیں", ansI: "دو یا تین جملوں میں جواب دیں۔",
      true: "صحیح", false: "غلط" },
    ar: { mcq: "اختر الإجابة الصحيحة", mcqI: "اختر الإجابة الصحيحة.",
      fill: "املأ الفراغات", fillI: "املأ الفراغات بالكلمات المناسبة.",
      tf: "صح أم خطأ", tfI: "اكتب صح أم خطأ.",
      ans: "أجب عن الأسئلة التالية", ansI: "أجب في جملتين أو ثلاث جمل.",
      true: "صح", false: "خطأ" }
  };
  const T = LANGS[lang] || {
    mcq: "Choose the correct answer", mcqI: "Choose the correct answer.",
    fill: "Fill in the blanks", fillI: "Fill in the blanks with suitable words.",
    tf: "True or False", tfI: "Write True or False.",
    ans: "Answer the following", ansI: "Answer in two or three sentences.",
    true: "True", false: "False"
  };
  const sentences = lessonSentences(text);
  const seenS = new Set(), seenK = new Set();
  sentences.sort(()=>Math.random()-0.5); const usable = sentences.map(s => ({ s, keys: keywordsOf(s) })).filter(x => {
    const best = [...x.keys].sort((a,b)=>((/^[A-Z]/.test(b)-/^[A-Z]/.test(a)) || b.length-a.length))[0].toLowerCase();
    if (!x.keys.length || seenS.has(x.s) || seenK.has(best)) return false;
    seenS.add(x.s); seenK.add(best); return true;
  });
  if (usable.length < 3) return null;
  const allKeys = [...new Set(usable.flatMap(x => x.keys))];
  const pick = (arr, seed) => arr[Math.abs(seed) % arr.length];
  const distractors = (key, seed) => {
    const cap = /^[A-Z]/.test(key);
    const pool = allKeys.filter(k => k.toLowerCase() !== key.toLowerCase() && /^[A-Z]/.test(k) === cap);
    const out = [];
    for (let i = 0; out.length < 3 && i < pool.length * 2; i++) {
      const c = pick(pool, seed + i * 7);
      if (!out.includes(c)) out.push(c);
    }
    return out;
  };
  const mix = {
    easy:     { mcq: 0.35, fill: 0.35, tf: 0.20 },
    normal:   { mcq: 0.25, fill: 0.25, tf: 0.25 },
    hard:     { mcq: 0.20, fill: 0.15, tf: 0.15 },
    creative: { mcq: 0.15, fill: 0.10, tf: 0.10 }
  }[level] || { mcq: 0.25, fill: 0.25, tf: 0.25 };
  const want = id => { const el = document.querySelector(id); return !el || el.checked; };
  const types = ["mcq","fill","tf","name","match","oneword","short"].filter(k=>want("#gen-type-"+k));
  const share = types.length ? totalMarks / types.length : totalMarks;
  const nMcq = types.includes("mcq") ? Math.max(1,Math.round(share)) : 0;
  const nFill = types.includes("fill") ? Math.max(1,Math.round(share)) : 0;
  const nTf = types.includes("tf") ? Math.max(1,Math.round(share)) : 0;
  const nName = types.includes("name") ? Math.max(1,Math.round(share)) : 0;
  const nMatch = types.includes("match") ? Math.max(2,Math.round(share)) : 0;
  const nOne = types.includes("oneword") ? Math.max(1,Math.round(share)) : 0;
  const nShort = types.includes("short") ? Math.max(1,Math.floor(share/2)) : 0;
  let idx = 0;
  const next = () => idx < usable.length ? usable[idx++] : null;
  const blank = (item) => {
    const key = [...item.keys].sort((a,b)=>((/^[A-Z]/.test(b)-/^[A-Z]/.test(a)) || b.length-a.length))[0];
    const text = item.s.replace(new RegExp("\\b" + key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b"), "_____");
    return { key, text: text.includes("_____") ? text : item.s + " _____" };
  };
  const mcq = [], fill = [], tf = [], short = [], nameQ = [], matchQ = [], oneQ = [];
  for (let i = 0; i < nMcq; i++) {
    const item = next(); if(!item) break;
    const { key, text: q } = blank(item);
    const opts = [...new Set([key, ...distractors(key, i * 13 + 3), ...distractors(key, i * 7 + 20)])].slice(0,4); while(opts.length<4) opts.push("None of these");
    const order = opts.map((_,j)=>opts[(i+j)%opts.length]);
    const letter = "abcd"[order.indexOf(key)];
    mcq.push({ type: "mcq", marks: 1, text: q, options: order.join("\n"), answer: `(${letter}) ${key}`, image: "" });
  }
  for (let i = 0; i < nFill; i++) {
    const item = next(); if(!item) break;
    const { key, text: q } = blank(item);
    fill.push({ type: "fill", marks: 1, text: q, options: "", answer: key, image: "" });
  }
  for (let i = 0; i < nTf; i++) {
    const item = next(); if(!item) break;
    if (i % 2 === 0) {
      tf.push({ type: "truefalse", marks: 1, text: `${item.s} (   )`, options: "", answer: "True", image: "" });
    } else {
      const key = [...item.keys].sort((a,b)=>b.length-a.length)[0];
      const wrong = distractors(key, i * 11 + 5).find(w=>w.toLowerCase()!==key.toLowerCase()) || "something else";
      const stmt = item.s.replace(new RegExp("\\b"+key.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"\\b"), wrong);
      tf.push({ type: "truefalse", marks: 1, text: `${stmt} (   )`, options: "", answer: `False (correct: ${key})`, image: "" });
    }
  }
  for (let i = 0; i < nName; i++) { const item = next(); if(!item) break; const {key,text:q}=blank(item); nameQ.push({type:"name",marks:1,text:q,options:"",answer:key,image:""}); }
  for (let i = 0; i < nMatch; i++) { const item = next(); if(!item) break; const {key,text:q}=blank(item); matchQ.push({type:"match",marks:1,text:key,options:q.length>80?q.slice(0,80).replace(/\s+\S*$/,"")+"…":q,answer:key,image:""}); }
  for (let i = 0; i < nOne; i++) { const item = next(); if(!item) break; const {key,text:q}=blank(item); oneQ.push({type:"oneword",marks:1,text:q,options:"",answer:key,image:""}); }
  const thinking = [
    (item) => `Why do you think this is important? "${item.s}" Give two reasons.`,
    (item) => `What will happen if this changes? Think and write: "${item.s}"`,
    (item) => `How is this useful in our daily life? "${item.s}"`,
    (item) => `Imagine you are a part of this lesson. Write what you will do: "${item.s}"`,
    (item) => `Do you agree with this? Give your opinion with reasons: "${item.s}"`,
    (item) => `Compare this with something you know from your life: "${item.s}"`
  ];
  for (let i = 0; i < nShort; i++) {
    const item = next(); if(!item) break;
    let q;
    const subj = item.s.match(/^([A-Z][A-Za-z ]{2,30}?)\s+(is|are|was|were|means)\b/);
    const key = [...item.keys].sort((a,b)=>b.length-a.length)[0];
    if (/\bbecause\b/i.test(item.s)) q = `Why ${item.s.split(/\bbecause\b/i)[0].replace(/[.!?]$/,"").replace(/^([A-Z])/,c=>c.toLowerCase())}? Give the reason from the lesson.`;
    else if (subj) q = level === "hard" ? `Explain ${subj[1].trim()} in detail and give an example.` : `What ${subj[2]==="are"?"are":"is"} ${subj[1].trim()}? Write in your own words.`;
    else if (level === "creative") q = thinking[i % thinking.length](item);
    else q = `What does the lesson say about ${key}? Write two points.`;
    short.push({ type: level === "creative" || level === "hard" ? "long" : "short",
      marks: 2, text: q, options: "",
      answer: `From the lesson: ${item.s} (Accept the student's own thinking with reasons.)`, image: "" });
  }
  const allQ = [...mcq,...fill,...tf,...nameQ,...matchQ,...oneQ,...short];
  if (allQ.length) allQ[allQ.length-1].marks += totalMarks - allQ.reduce((a,q)=>a+q.marks,0);
  const sections = [
    { title: T.mcq, instruction: T.mcqI, questions: mcq },
    { title: T.fill, instruction: T.fillI + (document.querySelector("#gen-wordbank")?.checked && fill.length ? " Word bank: " + fill.map(q=>q.answer).sort().join(", ") + "." : ""), questions: fill },
    { title: T.tf, instruction: T.tfI, questions: tf },
    { title: "Name the following", instruction: "Name the following.", questions: nameQ },
    { title: "Match the following", instruction: "Match the following.", questions: matchQ },
    { title: "One word answer", instruction: "Write one word answers.", questions: oneQ },
    { title: T.ans, instruction: T.ansI, questions: short }
  ].filter(s => s.questions.length);
  return sections;
}

$("#btn-generate")?.addEventListener("click", async () => {
  if (lessonQueue.some(f => !f._read)) {
    $("#lesson-box").value = "";
    try { localStorage.removeItem("saved-lesson"); localStorage.removeItem("saved-lesson-files"); } catch {}
    await readQueuedFiles();
  }
  const text = $("#lesson-box").value;
  if (text.trim().split(/\s+/).length < 40) {
    alert("Please paste a longer lesson (at least a few paragraphs) so I can make good questions.");
    return;
  }
  const total = Number($("#gen-marks").value) || 20;
  const sections = generateFromLesson(text, total, $("#gen-level").value, $("#gen-lang")?.value || "en");
  if (!sections) {
    alert("Sorry, I could not make questions from this text. Paste the full lesson and try again.");
    return;
  }
  if (state.sections.some(s => s.questions.some(q => q.text.trim())) &&
      !confirm("Make new paper from lesson? Old paper is saved in My papers and you can undo after. Tap OK to continue.\n\nപാഠത്തിൽ നിന്ന് പുതിയ പേപ്പർ ഉണ്ടാക്കട്ടെ? OK അമർത്തുക.")) return;
  backupBeforeReplace(); state = { ...state, maxMarks: total, sections,
            font: ({ ml: "malayalam", hi: "hindi", ur: "urdu", ar: "urdu" })[$("#gen-lang")?.value] || state.font };
  update();
  if (!state.school.trim() || !state.className.trim() || !state.subject.trim()) {
    alert("Questions ready! Now fill school name, class and subject in Step 2. They will appear at the top of the paper.\n\nചോദ്യങ്ങൾ തയ്യാർ! സ്കൂൾ പേര്, ക്ലാസ്, വിഷയം Step 2-ൽ എഴുതുക.");
    scrollToEl("#f-school");
    $("#f-school")?.focus();
  } else {
    alert("Your paper is ready with your school details. Check questions in Step 3, then download in Step 4.");
    setView("paper"); scrollToEl("#preview-wrap");
  }
});

// ---------- Upload textbook: Word/PDF/photos -> lesson text ----------
async function ocrImage(file, status, n, total) {
  if (!window.Tesseract) {
    status.textContent = "Preparing photo reader...";
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
      script.onload = resolve; script.onerror = reject;
      document.head.appendChild(script);
    });
  }
  status.textContent = `Reading photo ${n} of ${total}... please wait.`;
  const { data } = await window.Tesseract.recognize(file, "eng", {
    logger: (m) => {
      if (m.status === "recognizing text")
        status.textContent = `Reading photo ${n} of ${total}... ${Math.round(m.progress * 100)}%`;
    }
  });
  return data.text;
}

lessonQueue = lessonQueue || [];
function renderLessonQueue() {
  const host = $("#lesson-file-list");
  const readBtn = $("#btn-read-files");
  if (!lessonQueue.length) { host.innerHTML = ""; if (readBtn) readBtn.hidden = true; return; }
  host.innerHTML = "<p class='hint'><b>Selected files:</b> tap ✕ to remove a file.</p>" +
    lessonQueue.map((f, idx) =>
      `<div class="file-row"><span>📄 ${esc(f.name)}</span>
       <button type="button" class="danger-outline" data-remove="${idx}">✕ Remove</button></div>`).join("") +
    `<button type="button" class="danger-outline" id="btn-clear-files">Remove all files</button>`;
  if (readBtn) readBtn.hidden = false;
  host.querySelectorAll("[data-remove]").forEach(btn =>
    btn.addEventListener("click", () => {
      lessonQueue.splice(Number(btn.dataset.remove), 1);
      renderLessonQueue();
    }));
  host.querySelector("#btn-clear-files")?.addEventListener("click", () => {
    lessonQueue = []; renderLessonQueue();
    $("#lesson-status").textContent = "";
  });
}

$("#lesson-file")?.addEventListener("change", (event) => {
  lessonQueue.push(...event.target.files);
  event.target.value = "";
  renderLessonQueue();
  $("#lesson-status").textContent =
    `${lessonQueue.length} file(s) uploaded. Now tap "Make questions from my lesson".`;
});

async function readQueuedFiles() {
  const files = lessonQueue.filter(f => !f._read);
  if (!files.length) return;
  const status = $("#lesson-status");
  const parts = [];
  try {
    for (let n = 0; n < files.length; n++) {
      const file = files[n];
      const lower = file.name.toLowerCase();
      status.textContent = `Reading file ${n + 1} of ${files.length}...`;
      if (file.type.startsWith("image/")) parts.push(await ocrImage(file, status, n + 1, files.length));
      else if (lower.endsWith(".pdf")) parts.push(await pdfToText(file));
      else if (lower.endsWith(".txt")) parts.push(await file.text());
      else parts.push(await docxToText(file));
    }
    const text = parts.join("\n").trim();
    if (!text) { status.textContent = "Sorry, I could not read text from those files. Try clearer photos."; return; }
    const existing = $("#lesson-box").value.trim();
    $("#lesson-box").value = existing ? existing + "\n" + text : text;
    try {
      localStorage.setItem("saved-lesson", $("#lesson-box").value);
      const names = JSON.parse(localStorage.getItem("saved-lesson-files") || "[]");
      files.forEach(f => { if (!names.includes(f.name)) names.push(f.name); });
      localStorage.setItem("saved-lesson-files", JSON.stringify(names));
    } catch {}
    files.forEach(f => f._read = true);
    renderLessonQueue();
    status.textContent = "✅ Lesson read and saved in your personal place. Add more files if needed, then tap the green button below to make questions.";
  } catch (err) {
    status.textContent = "Sorry, I could not read that file. Remove it and try again, or use clearer photos.";
  }
}


// ---------- Kindergarten / LKG / UKG paper ----------
function kgPaper(cls) {
  const q = (text, answer, marks = 1) => ({ type: "short", marks, text, options: "", answer, image: "" });
  let sections;
  if (cls === "Kindergarten") {
    sections = [
      { title: "Colour the picture", instruction: "Colour neatly.", questions: [
        q("Colour the apple 🔴 🍎", "Coloured neatly"), q("Colour the banana 🟡 🍌", "Coloured neatly"),
        q("Colour the leaf 🟢 🍃", "Coloured neatly"), q("Colour the sky 🔵 ☁️", "Coloured neatly")] },
      { title: "Circle the correct one", instruction: "Circle the correct picture.", questions: [
        q("Circle the fruit: 🍎  🚗  🐶", "Apple"), q("Circle the animal: 🌳  🐱  ✏️", "Cat"),
        q("Circle the vehicle: 🍌  🚌  🌸", "Bus")] },
      { title: "Trace the letters", instruction: "Trace slowly and neatly.", questions: [
        q("A  A  A  A  A", "Traced"), q("B  B  B  B  B", "Traced"), q("C  C  C  C  C", "Traced")] }
    ];
  } else if (cls === "LKG") {
    sections = [
      { title: "Write the missing letter", instruction: "Write the missing letter.", questions: [
        q("A  B  ___  D", "C"), q("E  F  ___  H", "G"), q("I  J  ___  L", "K"), q("M  N  ___  P", "O")] },
      { title: "Count and write", instruction: "Count the pictures and write the number.", questions: [
        q("🍎 🍎 🍎  =  ___", "3"), q("⭐ ⭐ ⭐ ⭐ ⭐  =  ___", "5"), q("🐶 🐶  =  ___", "2")] },
      { title: "Match the picture", instruction: "Match the picture with its name.", questions: [
        q("🐱  —  Dog / Cat / Cow", "Cat"), q("🍌  —  Apple / Mango / Banana", "Banana"),
        q("🚌  —  Bus / Train / Cycle", "Bus")] }
    ];
  } else {
    sections = [
      { title: "Write the first letter", instruction: "Write the first letter of the picture name.", questions: [
        q("🍎  ___pple", "A"), q("🐶  ___og", "D"), q("🐱  ___at", "C"), q("🌞  ___un", "S")] },
      { title: "Write numbers", instruction: "Write the missing numbers.", questions: [
        q("1  2  ___  4  5", "3"), q("6  7  ___  9  10", "8"), q("11  12  ___  14  15", "13")] },
      { title: "Choose the correct word", instruction: "Circle the correct word.", questions: [
        q("🐘  —  Elephant / Egg / Eagle", "Elephant"), q("🍇  —  Grapes / Goat / Girl", "Grapes"),
        q("✏️  —  Pen / Pencil / Paper", "Pencil")] },
      { title: "Write your name", instruction: "Write your name in big letters.", questions: [
        q("My name is ________________________", "Student's name", 2)] }
    ];
  }
  const total = sections.reduce((a, s) => a + s.questions.reduce((x, qq) => x + qq.marks, 0), 0);
  return { sections, total };
}

$("#btn-kg")?.addEventListener("click", () => {
  const cls = $("#kg-class").value;
  if (state.sections.some(s => s.questions.some(q => q.text.trim())) &&
      !confirm(`Make a ${cls} paper? The old paper is saved in My papers and you can undo after.`)) return;
  const { sections, total } = kgPaper(cls);
  backupBeforeReplace(); state = { ...state, className: cls, subject: cls === "Kindergarten" ? "Activity" : "English",
            maxMarks: total, answerInPaper: true, textSize: 16, headingSize: 20, time: "30 minutes", sections };
  update();
  setView("paper"); scrollToEl("#preview-wrap");
  alert(`${cls} paper is ready with name lines and big letters. Check it, add pictures if you like, then download in Step 4.`);
});

$("#gen-marks")?.addEventListener("change", (e) => {
  state.maxMarks = Number(e.target.value) || 20;
  const f = $("#f-marks"); if (f) f.value = state.maxMarks;
  update();
});

$("#f-text-size")?.addEventListener("change", (e) => { state.textSize = Number(e.target.value); update(); });
$("#f-heading-size")?.addEventListener("change", (e) => { state.headingSize = Number(e.target.value); update(); });

$("#f-font")?.addEventListener("change", (e) => { state.font = e.target.value; update(); });

// ---------- Maths sums: only when subject is Maths ----------
function syncMathsCard() {
  const subj = (state.subject || "").toLowerCase();
  const card = $("#maths-card");
  if (card) card.hidden = !/(maths|math|mathematics|ganitham|കണക്ക്)/.test(subj);
}
$("#f-subject")?.addEventListener("input", () => setTimeout(syncMathsCard, 50));
setInterval(syncMathsCard, 1500);

$("#btn-maths")?.addEventListener("click", () => {
  const level = Number($("#maths-level").value);
  const count = Number($("#maths-count").value);
  const ops = [...document.querySelectorAll(".maths-op:checked")].map(x => x.value);
  if (!ops.length) { alert("Please tick at least one: Add, Subtract, Multiply or Divide."); return; }
  const max = level === 1 ? 20 : level === 2 ? 100 : 500;
  const rnd = (n) => 2 + Math.floor(Math.random() * n);
  const questions = [];
  for (let n = 0; n < count; n++) {
    const op = ops[n % ops.length];
    let a, b, ans, sym;
    if (op === "+") { a = rnd(max); b = rnd(max); ans = a + b; sym = "+"; }
    else if (op === "-") { a = rnd(max); b = rnd(a - 1); ans = a - b; sym = "-"; }
    else if (op === "x") { a = rnd(level === 1 ? 5 : level === 2 ? 12 : 25); b = rnd(level === 1 ? 5 : 12); ans = a * b; sym = "×"; }
    else { b = rnd(level === 1 ? 5 : 12); ans = rnd(level === 1 ? 5 : 12); a = b * ans; sym = "÷"; }
    questions.push({ type: "short", marks: 1, text: `${a} ${sym} ${b} = ______`,
                     options: "", answer: String(ans), image: "" });
  }
  if (state.sections.some(s => s.questions.some(q => q.text.trim())) &&
      !confirm("Make Maths sums paper? Old paper is saved in My papers. Tap OK.\n\nകണക്ക് ചോദ്യങ്ങൾ ഉണ്ടാക്കട്ടെ? OK അമർത്തുക.")) return;
  state = { ...state, maxMarks: count,
    sections: [{ title: "Do the following sums", instruction: "Write the answer.", questions }] };
  update();
  setView("paper"); scrollToEl("#preview-wrap");
});

// ---------- Word download (structured, format-safe) ----------
$("#btn-word")?.addEventListener("click", () => {
  const ts = state.textSize || 14, hs = state.headingSize || 16;
  let body = "";
  body += `<p style="text-align:center;font-size:${hs}pt;font-weight:bold;text-transform:uppercase;margin:0">${esc(state.school)}</p>`;
  body += `<p style="text-align:center;font-size:${hs}pt;font-weight:bold;text-transform:uppercase;margin:0">${esc(state.exam)}</p>`;
  if (state.subject)
    body += `<p style="text-align:center;font-size:${hs - 1}pt;font-weight:bold;text-transform:uppercase;margin:0 0 12pt">${esc(state.subject)}</p>`;
  body += `<table width="100%"><tr>
    <td align="left"><b>CLASS:</b> ${esc(romanClass(state.className))}</td>
    <td align="right"><b>TIME:</b> ${esc(state.time)}<br><b>MARKS:</b> ${esc(state.maxMarks)}</td>
  </tr></table>`;
  body += `<p style="border-top:2px solid #000;margin:8pt 0"></p>`;
  if (state.answerInPaper)
    body += `<p><b>Name:</b> ________________________ &nbsp; <b>Class:</b> __________ &nbsp; <b>Roll No:</b> __________</p><p style="border-top:2px solid #000;margin:8pt 0"></p>`;
  state.sections.filter(sec => sec.questions.some(q => q.text.trim())).forEach((section, si) => {
    body += `<table width="100%" style="margin-top:14pt"><tr>
      <td align="left"><b>${LETTERS[si] || si + 1}. ${esc(section.title.toUpperCase())}</b></td>
      <td align="right"><b>(${sectionMarks(section)} ${sectionMarks(section)===1?"MARK":"MARKS"})</b></td></tr></table>`;
    if (section.instruction)
      body += `<p style="margin:2pt 0"><i>${esc(section.instruction)}</i></p>`;
    const matchQs = section.questions.filter(q=>q.type==="match" && q.text.trim());
    if (matchQs.length) {
      const rights = matchQs.map(q=>q.options||q.answer);
      const shuffled = rights.map((_,j)=>rights[(j+1)%rights.length]);
      body += `<table width="100%" border="1" cellspacing="0" cellpadding="4"><tr><td><b>A</b></td><td><b>B</b></td></tr>` +
        matchQs.map((q,j)=>`<tr><td>${j+1}. ${esc(q.text)}</td><td>${String.fromCharCode(97+j)}) ${esc(shuffled[j])}</td></tr>`).join("") + `</table>`;
    }
    section.questions.filter(q => q.text.trim() && q.type!=="match").forEach((q, qi) => {
      body += `<p style="margin:8pt 0 2pt">${qi + 1}. ${esc(q.text)}</p>`;
      if (q.type === "mcq" && q.options.trim())
        q.options.split("\n").map(o => o.trim()).filter(Boolean).forEach((o, oi) =>
          body += `<p style="margin:0 0 0 24pt">(${String.fromCharCode(97 + oi)}) ${esc(o)}</p>`);
      const lines = state.answerInPaper
        ? ({ mcq: 1, fill: 1, truefalse: 1, name: 1, oneword: 1, short: 3, long: 8, code: 8 })[q.type] || 0
        : ({ short: 2, long: 6, code: 8 })[q.type] || 0;
      for (let n = 0; n < lines; n++)
        body += `<p style="border-bottom:1px solid #999;margin:18pt 0 0">&nbsp;</p>`;
    });
  });
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta charset="utf-8"><title>Question Paper</title>
<style>@page{size:A4;margin:18mm 16mm}
body{font-family:"Times New Roman",serif;font-size:${ts}pt;line-height:1.4;margin:0}
p{margin:0;padding:0}
table{border-collapse:collapse;border:none;width:100%}
td{font-size:${ts}pt;border:none;padding:0;vertical-align:top}</style></head>
<body>${body}</body></html>`;
  const blob = new Blob(["\ufeff" + html], { type: "application/msword" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = paperFileName() + ".doc";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});

$("#btn-print-only")?.addEventListener("click", () => printOnlyPaper("paper"));


function regenerateSection(sec, typeName) {
  let text = $("#lesson-box")?.value || localStorage.getItem("saved-lesson") || "";
  if (text.trim().length < 80) text = state.sections.flatMap(x=>x.questions.map(q=>q.text+" "+(q.answer||""))).join(". ") + ". " + text;
  const sentences = lessonSentences(text);
  sentences.sort(()=>Math.random()-0.5); const usable = sentences.map(x => ({ s: x, keys: keywordsOf(x) })).filter(x => x.keys.length);
  if (usable.length < 2) return false;
  const count = Math.max(1, sec.questions.length);
  const sectionTotal = sec.questions.reduce((t,q)=>t+(Number(q.marks)||0),0) || count;
  const marksEach = Math.max(0.5, Math.floor((sectionTotal/count)*2)/2);
  const allKeys = [...new Set(usable.flatMap(x => x.keys))];
  const seen = new Set();
  const bestKey = x => [...x.keys].sort((a,b)=>((/^[A-Z]/.test(b)-/^[A-Z]/.test(a)) || b.length-a.length))[0];
  const distinct = usable.filter(x => { const k = bestKey(x).toLowerCase();
    if (seen.has(k)) return false; seen.add(k); return true; });
  const pool = distinct;
  sec.questions = Array.from({ length: Math.min(count, pool.length) }, (_, i) => {
    const item = pool[i];
    const key = bestKey(item);
    if (typeName === "fill") return { type: "fill", marks: marksEach, text: item.s.replace(new RegExp("\\b" + key + "\\b"), "_____"), options: "", answer: key, image: "" };
    if (typeName === "mcq") {
      const opts = [key, ...allKeys.filter(k => k !== key).slice(i, i + 3)]; while(opts.length<4) opts.push("None of these");
      return { type: "mcq", marks: marksEach, text: item.s.replace(new RegExp("\\b" + key + "\\b"), "_____"), options: opts.join("\n"), answer: key, image: "" };
    }
    if (typeName === "name") return { type: "name", marks: marksEach, text: item.s.replace(new RegExp("\\b"+key+"\\b","g"),"_____"), options: "", answer: key, image: "" };
    if (typeName === "match") { const capKey = key;
      let clue = item.s.replace(new RegExp("\\b"+capKey+"\\b","g"),"_____");
      clue = clue.replace(/_____\s*$/,"").trim();
      if (clue.length>80) clue = clue.slice(0,80).replace(/\s+\S*$/,"")+"…";
      return { type: "match", marks: marksEach, text: capKey, options: clue, answer: capKey, image: "" }; }
    if (typeName === "truefalse") { const other = allKeys[(i+2)%allKeys.length]||key; const isTrue = i%2===0;
      return { type: "truefalse", marks: marksEach, text: (isTrue?item.s:item.s.replace(new RegExp("\\b"+key+"\\b"),other)) + " (   )", options: "", answer: isTrue?"True":"False", image: "" }; }
    if (typeName === "oneword") return { type: "oneword", marks: marksEach, text: item.s.replace(new RegExp("\\b" + key + "\\b","g"), "_____"), options: "", answer: key, image: "" };
    return { type: "short", marks: marksEach, text: `Write about ${key} from the lesson.`, options: "", answer: item.s, image: "" };
  });
  sec.title = { fill: "Fill in the blanks", mcq: "Choose the correct answer", name: "Name the following",
    truefalse: "True or False", oneword: "One word answer", match: "Match the following", short: "Answer the following" }[typeName] || sec.title;
  return true;
}

// ---------- Tell-me edits (type or speak) ----------
function applyTellEdit(raw, quiet) {
  let t = String(raw || "").trim().replace(/^please\s+/i,"");
  const WORDNUM={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,fifteen:15,twenty:20,twentyfive:25,thirty:30,forty:40,fifty:50};
  t=t.replace(/\btwenty[-\s]five\b/gi,"25").replace(/\bthirty\s+five\b/gi,"35");
  t=t.replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty)\b(?=\s*(?:marks?\b|and\b|$))/gi,(w)=>WORDNUM[w.toLowerCase()]||w);
  if (!quiet && /\s+and\s+/i.test(t)) {
    const parts = t.split(/\s+and\s+/i).map(x=>x.trim()).filter(Boolean);
    const kw = /^(change\s+|set\s+|make\s+(?:the\s+)?)?(class|subject|school|exam|total\s+marks|marks|time|font|remove question|add question)\b/i;
    if (parts.length > 1 && parts.every(p=>kw.test(p))) {
      const results = parts.map(p=>applyTellEdit(p, true));
      if (results.every(Boolean)) { const box=$("#tell-box"); if(box) box.value=""; update(); setView("paper"); alert("✅ " + results.join("\n")); return; }
      alert("Sorry, one part was not understood. Please do one change at a time.\n\nഒരു സമയം ഒരു മാറ്റം മാത്രം ചെയ്യുക."); return;
    }
  }
  const low = t.toLowerCase();
  let done = "";
  let m;
  if ((m = t.match(/section\s*([a-c1-3])\s*(?:name\s*)?(?:to|=|is)?\s*(.+)/i))) {
    const idx = "abc123".indexOf(m[1].toLowerCase()) % 3;
    if (state.sections[idx]) { state.sections[idx].title = m[2].trim(); done = "Section name changed to " + m[2].trim(); }
  }
  else if ((m = t.match(/(?:change\s+)?school\s*(?:name\s*)?(?:to|=)?\s*(.+)/i))) { state.school = m[1].split(/\s+and\s+/i)[0].trim(); done = "School name changed"; }
  else if ((m = t.match(/(?:change\s+)?subject\s*(?:to|=)?\s*(.+)/i))) { state.subject = m[1].split(/\s+and\s+/i)[0].trim(); done = "Subject changed to " + state.subject; }
  else if ((m = t.match(/exam\s*(?:name\s*)?(?:to|=)?\s*(.+)/i))) { state.exam = m[1].trim(); done = "Exam changed to " + state.exam; }
  else if ((m = low.match(/^(?:change\s+|set\s+|make\s+)?(?:the\s+)?(?:total\s+)?marks?\s*(?:to|=)?\s*(\d+)$/))) { state.maxMarks = m[1]; done = "Total marks changed to " + m[1]; }
  else if ((m = low.match(/^(?:change\s+|set\s+)?class\s*(?:to|=)?\s*(\d+|[ivx]+)$/))) {
    const n = /^\d+$/.test(m[1]) ? Number(m[1]) : null;
    if (n !== null && (n < 1 || n > 12)) { if(!quiet) alert("Class must be 1 to 12."); return ""; }
    state.className = m[1].toUpperCase(); done = "Class changed to " + state.className;
  }
  else if ((m = t.match(/change\s+(.+?)\s+to\s+(.+)/i))) {
    const from = m[1].trim(), to = m[2].trim();
    let hit = false;
    const typeMap = { "fill in the blanks": "fill", "fill in the blank": "fill", "short answer": "short",
      "answer the following": "short", "multiple choice": "mcq", "choose the correct answer": "mcq",
      "name the following": "name", "true or false": "truefalse", "one word": "oneword", "one word answer": "oneword" };
    const newType = typeMap[to.toLowerCase()];
    if (newType) {
      for (const sec of state.sections) {
        if (sec.title.toLowerCase().includes(from.toLowerCase().slice(0, 12))) {
          if (regenerateSection(sec, newType)) hit = true;
        }
      }
    }
    for (const sec of state.sections) {
      if (sec.title.toLowerCase().includes(from.toLowerCase())) { sec.title = to; hit = true; }
      for (const q of sec.questions) if (q.text.toLowerCase().includes(from.toLowerCase())) { q.text = q.text.replace(new RegExp(from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), to); hit = true; }
    }
    if (state.school.toLowerCase().includes(from.toLowerCase())) { state.school = to; hit = true; }
    if (state.subject.toLowerCase().includes(from.toLowerCase())) { state.subject = to; hit = true; }
    done = hit ? `Changed "${from}" to "${to}"` : "";
  }
  else if ((m = low.match(/class\s*(?:to|=)?\s*([0-9]+|[ivx]+)/))) { state.className = m[1].toUpperCase(); done = "Class changed to " + state.className; }
  else if ((m = t.match(/subject\s*(?:to|=)?\s*(.+)/i))) { state.subject = m[1].split(/\s+and\s+/i)[0].trim(); done = "Subject changed to " + state.subject; }
  else if ((m = t.match(/school\s*(?:name\s*)?(?:to|=)?\s*(.+)/i))) { state.school = m[1].split(/\s+and\s+/i)[0].trim(); done = "School name changed"; }
  else if ((m = low.match(/(?:change\s+)?(?:total\s+)?marks?\s*(?:to|=)?\s*(\d+)/))) { state.maxMarks = m[1]; done = "Total marks changed to " + m[1]; }
  else if ((m = low.match(/time\s*(?:to|=)?\s*(.+)/))) { state.time = m[1].trim(); done = "Time changed to " + state.time; }
  else if (/font.*(big|bigger|increase)|bigger/.test(low)) { state.textSize = Math.min(16, (state.textSize || 14) + 1); done = "Text size " + state.textSize; }
  else if (/font.*(small|smaller|decrease)|smaller/.test(low)) { state.textSize = Math.max(11, (state.textSize || 14) - 1); done = "Text size " + state.textSize; }
  else if ((m = low.match(/remove question\s*(\d+)/))) {
    let n = Number(m[1]), found = false;
    for (const sec of state.sections) {
      if (n <= sec.questions.length) { sec.questions.splice(n - 1, 1); found = true; break; }
      n -= sec.questions.length;
    }
    done = found ? "Question removed" : "Question number not found";
  }
  else if ((m = t.match(/add question[:\s]+(.+)/i))) {
    if (!state.sections.length) state.sections.push({ title: "Questions", instruction: "", questions: [] });
    state.sections[state.sections.length - 1].questions.push(
      { type: "short", marks: 1, text: m[1].trim(), options: "", answer: "", image: "" });
    done = "Question added";
  }
  if (!done) {
    if (quiet) return "";
    alert("Sorry, I did not understand. Try: change class to 5, subject Maths, marks 20, remove question 2, font bigger.\n\nമനസ്സിലായില്ല. വീണ്ടും ശ്രമിക്കുക.");
    return;
  }
  if (quiet) return done;
  const tellBox = $("#tell-box"); if (tellBox) tellBox.value = "";
  update(); setView("paper");
  alert("✅ " + done);
}
$("#btn-tell")?.addEventListener("click", () => applyTellEdit($("#tell-box").value));
$("#btn-mic")?.addEventListener("click", () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { alert("Voice typing is not available in this browser. Please type the change."); return; }
  const rec = new SR();
  rec.lang = "en-IN";
  rec.onresult = (e) => {
    const said = e.results[0][0].transcript;
    $("#tell-box").value = said;
    applyTellEdit(said);
  };
  rec.onerror = () => alert("Could not hear. Please try again or type.");
  rec.start();
  alert("🎤 Listening... speak your change now.");
});

$("#pv-pdf")?.addEventListener("click", () => $("#btn-print-paper")?.click());
$("#pv-print")?.addEventListener("click", () => $("#btn-print-only")?.click());
$("#pv-word")?.addEventListener("click", () => $("#btn-word")?.click());
$("#pv-answers")?.addEventListener("click", () => $("#btn-print-key")?.click());

// ---------- Correct download file name ----------
function paperFileName() {
  const parts = [state.className && ("Class " + state.className), state.subject, state.exam]
    .filter(Boolean).join(" - ").replace(/[\\/:*?"<>|]/g, "").trim();
  return parts || "Question Paper";
}
function exportProblem() {
  const problems = [];
  const total = totalMarks(), max = Number(state.maxMarks);
  if (state.maxMarks && !Number.isNaN(max) && total !== max) problems.push(`Questions total ${total} marks, but paper says ${max} marks.`);
  const qs = state.sections.flatMap(sec=>sec.questions.filter(q=>q.text.trim()));
  if (!qs.length) problems.push("There are no questions yet.");
  if (qs.some(q=>/new question/i.test(q.text))) problems.push("A question still says 'New question — tap to edit'.");
  const seen = new Set(), dup = [];
  qs.forEach(q=>{ const k=q.text.trim().toLowerCase().replace(/\s+/g," "); if(seen.has(k)) dup.push(q.text.trim().slice(0,60)); seen.add(k); });
  if (dup.length) problems.push("Duplicate question: " + dup[0]);
  const missing = qs.filter(q=>!String(q.answer||"").trim()).length;
  if (missing) problems.push(missing + " question(s) have no answer in the answer key.");
  if (!String(state.school||"").trim()) problems.push("School name is blank.");
  if (!String(state.subject||"").trim()) problems.push("Subject is blank.");
  if (state.sections.some(sec=>/^\d+$/.test(String(sec.title||"").trim()))) problems.push("A section title is only a number. Please rename it.");
  const badMcq = qs.filter(q=>q.type==="mcq" && new Set(String(q.options||"").split("\n").map(x=>x.trim().toLowerCase()).filter(Boolean)).size < 4);
  if (badMcq.length) problems.push(badMcq.length + " MCQ question(s) do not have 4 different options.");
  const matchCount = qs.filter(q=>q.type==="match").length;
  if (matchCount === 1) problems.push("Match the following needs at least 2 pairs.");
  if (qs.some(q=>/picture|image|shown below|look at the/i.test(q.text) && !q.image)) problems.push("A question mentions a picture, but no picture is added. Add the picture or change the question.");
  return problems.join("\n");
}
["btn-print-paper","btn-print-only","pv-pdf","pv-print","btn-word","pv-word","btn-print-key","pv-answers"].forEach(id =>
  document.getElementById(id)?.addEventListener("click", (e) => {
    const problem = exportProblem();
    if (problem && !confirm("⚠ Please check before download:\n" + problem + "\n\nDownload anyway?")) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true));
["btn-print-paper","btn-print-only","pv-pdf","pv-print"].forEach(id =>
  document.getElementById(id)?.addEventListener("click", () => { document.title = paperFileName(); }, true));
["btn-print-key","pv-answers"].forEach(id =>
  document.getElementById(id)?.addEventListener("click", () => { document.title = paperFileName() + " - Answers"; }, true));

$("#btn-new-paper")?.addEventListener("click", () => {
  if (!confirm("Start a new paper? Current questions will be cleaned. Download first if you need it.\n\nപുതിയ ചോദ്യപേപ്പർ തുടങ്ങണോ?")) return;
  state = { ...blankPaper(), school: state.school, font: state.font,
            textSize: state.textSize, headingSize: state.headingSize };
  update(); setView("paper"); window.scrollTo({top:0,behavior:"smooth"});
});

// Auto-check for new version, no manual refresh needed
(async () => {
  try {
    const html = await (await fetch(location.pathname, { cache: "no-store" })).text();
    const latest = html.match(/app\.js\?v=(\d+)/)?.[1];
    const current = document.querySelector('script[src*="app.js"]')?.src.match(/v=(\d+)/)?.[1];
    if (latest && current && Number(latest) > Number(current)) {
      const bar = document.createElement("button");
      bar.textContent = "🔄 New update ready — tap to refresh";
      bar.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:9999;background:#16a34a;color:#fff;padding:14px;font-size:17px;font-weight:700;border:0";
      bar.onclick = () => location.reload();
      document.body.appendChild(bar);
    }
  } catch {}
})();

function romanClass(v) {
  const n = parseInt(String(v).trim(), 10);
  if (!n || String(n) !== String(v).trim()) return String(v || "");
  const table = [[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]];
  let out = "", x = n;
  for (const [num, sym] of table) while (x >= num) { out += sym; x -= num; }
  return out;
}

// ---------- My papers history ----------
function saveToHistory() {
  try {
    const key = "exam-papers-history";
    let list = JSON.parse(localStorage.getItem(key) || "[]");
    const name = paperFileName();
    const snap = JSON.stringify(state);
    if (list[0]?.snap === snap) return;
    list=list.filter(x=>x.snap!==snap); list.unshift({ name, when: new Date().toLocaleString("en-IN"), snap });
    localStorage.setItem(key, JSON.stringify(list.slice(0, 5)));
    renderHistory();
  } catch {}
}
function renderHistory() {
  const host = $("#my-papers");
  if (!host) return;
  let list = [];
  try { list = JSON.parse(localStorage.getItem("exam-papers-history") || "[]"); } catch {}
  const seenSnaps = new Set();
  const cleaned = list.filter(p => { const k=p.snap||p.name+p.when; if (seenSnaps.has(k)) return false; seenSnaps.add(k); return true; }).slice(0,5);
  if (cleaned.length !== list.length) { list = cleaned; try{localStorage.setItem("exam-papers-history", JSON.stringify(list));}catch{} }
  if (!list.length) {
    host.innerHTML = "<p class='hint'><b>📚 My papers</b> — your created papers will appear here. Generate or download a paper first.</p>";
    return;
  }
  host.innerHTML = "<p class='hint'><b>📚 My papers</b> — tap to open an old paper:</p>" +
    list.map((p, idx) =>
      `<div class="file-row"><button type="button" data-open-paper="${idx}">📄 ${esc(p.name)}<br><small>${esc(p.when)}</small></button>
       <button type="button" class="danger-outline" data-del-paper="${idx}" aria-label="Delete saved paper ${esc(p.name)}">✕</button></div>`).join("");
  host.querySelectorAll("[data-open-paper]").forEach(btn =>
    btn.addEventListener("click", () => {
      const p = list[Number(btn.dataset.openPaper)];
      if (!p) return;
      state = JSON.parse(p.snap);
      document.body.classList.remove("start-screen");
      update(); setView("paper"); scrollToEl("#preview-wrap");
    }));
  host.querySelectorAll("[data-del-paper]").forEach(btn =>
    btn.addEventListener("click", () => {
      list.splice(Number(btn.dataset.delPaper), 1);
      localStorage.setItem("exam-papers-history", JSON.stringify(list));
      renderHistory();
    }));
}
["pv-pdf","pv-word","btn-print-paper","btn-word","btn-generate","btn-kg","btn-maths","btn-fix-paper"].forEach(id =>
  document.getElementById(id)?.addEventListener("click", () => setTimeout(saveToHistory, 800)));
renderHistory();

// Saved school names on this device
function renderSchoolOptions() {
  const dl = $("#school-options");
  if (!dl) return;
  let list = [];
  try { list = JSON.parse(localStorage.getItem("saved-schools") || "[]"); } catch {}
  dl.innerHTML = list.map(n => `<option value="${esc(n)}"></option>`).join("");
}
$("#f-school")?.addEventListener("change", (e) => {
  const name = e.target.value.trim();
  if (!name) return;
  let list = [];
  try { list = JSON.parse(localStorage.getItem("saved-schools") || "[]"); } catch {}
  if (!list.includes(name)) {
    list.unshift(name);
    localStorage.setItem("saved-schools", JSON.stringify(list.slice(0, 20)));
  }
  renderSchoolOptions();
});
renderSchoolOptions();

// ---------- Separate screens per option ----------
function showOnlyMode(id) {
  const heads = ["sec-paste","sec-fix","sec-generate","sec-kg"]
    .map(x => document.getElementById(x)).filter(Boolean);
  heads.forEach(h => {
    const show = h.id === id;
    let el = h;
    while (el) {
      el.style.display = show ? "" : "none";
      el = el.nextElementSibling;
      if (el && heads.includes(el)) break;
      if (el && el.tagName === "H2") break;
    }
  });
}
document.querySelectorAll(".hero-card").forEach(card =>
  card.addEventListener("click", () => {
    const id = (card.getAttribute("href") || "").replace("#", "");
    if (id) { document.body.classList.remove("start-screen"); showOnlyMode(id); }
  }));

document.body.classList.add("start-screen");

// Hide manual read button (auto-read) and apply mode from URL hash

function applyHashMode() {
  if (location.hash.startsWith("#sec-")) {
    document.body.classList.remove("start-screen");
    showOnlyMode(location.hash.slice(1));
  }
}
applyHashMode();
window.addEventListener("hashchange", applyHashMode);

// Personal place: saved lesson + file names, restored on reopen
function renderSavedLesson() {
  const host = $("#lesson-file-list");
  if (!host) return;
  let names = [];
  try { names = JSON.parse(localStorage.getItem("saved-lesson-files") || "[]"); } catch {}
  if (names.length && !lessonQueue.length && host)
    host.innerHTML = "<p class='hint'><b>📁 Your saved chapter files:</b></p>" +
      names.map(n => `<div class="file-row"><span>📄 ${esc(n)}</span></div>`).join("") +
      `<button type="button" class="danger-outline" id="btn-clear-lesson">Clear saved lesson</button>`;
  host.querySelector("#btn-clear-lesson")?.addEventListener("click", () => {
    localStorage.removeItem("saved-lesson");
    localStorage.removeItem("saved-lesson-files");
    $("#lesson-box").value = "";
    renderSavedLesson();
  });
}
try {
  const savedLesson = localStorage.getItem("saved-lesson");
  if (savedLesson && $("#lesson-box") && !$("#lesson-box").value)
    $("#lesson-box").value = savedLesson;
} catch {}
$("#lesson-box")?.addEventListener("input", (e) => {
  try { localStorage.setItem("saved-lesson", e.target.value); } catch {}
});
renderSavedLesson();


// Preview is directly editable, no button needed
const pvEl = $("#preview");
if (pvEl) { pvEl.contentEditable = "true"; pvEl.title = "Tap to edit"; }

document.addEventListener("click", (e) => {
  const b = e.target.closest(".btn-more-options");
  if (!b) return;
  const fs = b.closest("fieldset");
  fs.classList.toggle("show-questions");
  b.textContent = fs.classList.contains("show-questions") ? "Hide questions" : "More options — see questions";
});

document.addEventListener("click", (e) => {
  const b = e.target.closest(".btn-swap-question");
  if (!b) return;
  const fs = [...document.querySelectorAll("#sections-editor fieldset")];
  const si = fs.indexOf(b.closest("fieldset"));
  const qEditors = [...b.closest("fieldset").querySelectorAll(".question-editor")];
  const qi = qEditors.indexOf(b.closest(".question-editor"));
  const sec = state.sections[si]; if (!sec || !sec.questions[qi]) return;
  const tmp = { title: sec.title, questions: [{...sec.questions[qi]}] };
  if (regenerateSection(tmp, sec.questions[qi].type)) {
    sec.questions[qi] = tmp.questions[0]; update();
    document.querySelectorAll("#sections-editor fieldset")[si]?.classList.add("show-questions");
  } else alert("Upload/paste lesson first to swap question.");
});

document.querySelector("#gen-wordbank")?.addEventListener("change", e=>{
  alert(e.target.checked ? "Word bank will appear when you click Make questions." : "Word bank off.");
});

// Undo last replace
let lastBackup = null;
function backupBeforeReplace(){ try{ lastBackup = JSON.stringify(state); saveToHistory(); const b=document.getElementById("btn-undo-replace"); if(b) b.style.display=""; }catch{} }
(function(){ const bar=document.querySelector(".preview-actions"); if(!bar||document.getElementById("btn-undo-replace"))return;
 const b=document.createElement("button"); b.id="btn-undo-replace"; b.type="button"; b.textContent="↩ Undo last replace"; b.style.display="none";
 b.onclick=()=>{ if(!lastBackup)return; state=JSON.parse(lastBackup); lastBackup=null; b.style.display="none"; update(); setView("paper"); };
 bar.appendChild(b); })();
// Paste draft persists
(function(){ const box=$("#paste-box"); if(!box)return;
 try{ const d=localStorage.getItem("paste-draft"); if(d && !box.value) box.value=d; }catch{}
 box.addEventListener("input",()=>{ try{localStorage.setItem("paste-draft",box.value);}catch{} }); })();
