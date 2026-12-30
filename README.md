# 📝 Exam Paper Generator

A free, open-source tool that helps school teachers create printable exam
question papers with answer keys — in minutes, without sign-up, and even
without an internet connection.

**[▶ Try the live demo](https://asshiique.github.io/exam-paper-generator/)**

![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)
![No dependencies](https://img.shields.io/badge/dependencies-none-blue.svg)
![Works offline](https://img.shields.io/badge/works-offline-brightgreen.svg)

## Why I built this

I'm a school teacher in Kerala, India. Every term I used to spend hours
formatting question papers in Word: aligning the school header, lettering
sections (A, B, C…), adding up marks by hand, drawing answer lines, and then
typing a separate answer key. One small change meant re-doing the marks total
all over again.

So I built the tool I needed. It follows the paper format used in many
Indian schools (school name, examination name, class, subject, time, maximum
marks, lettered sections) and checks the marks for you.

## Features

- **"Fix my paper" mode** — already typed your questions in WhatsApp or Word?
  Paste them in and the tool detects sections, question numbers, options and
  answers, then rebuilds a clean, aligned paper automatically
- **Five question types** — multiple choice, fill in the blank, short answer,
  long answer / writing, and "write the code" (for computer science papers)
- **Automatic marks checking** — section and total marks are added up live
  and compared against the maximum marks, so totals never mismatch
- **Answer key built in** — type the answer with each question; print the key
  separately for the teacher, clearly marked "do not print for students"
- **Answer lines** — ruled lines are added automatically under written answers
- **Print or save as PDF** — clean print layout using the browser's print dialog
- **Auto-save** — your paper is saved in your browser as you type
- **Export / import** — download your paper as a JSON file to back it up or
  share it with another teacher
- **Sample paper included** — tap "See a sample paper" to load a real
  Grade 7 Information Technology paper (20 marks) and see how it works.
  The tool itself opens clean and empty, ready for your own questions
- **Made for phones** — most teachers only have a mobile. Big touch targets,
  a bottom Edit / Preview / Print / Share bar, one-tap WhatsApp sharing, and
  installable to the home screen (PWA) with offline support
- **No sign-up, no server, no tracking** — everything runs in your browser
  and works offline after the first load

## How to use

1. Open the [live demo](https://asshiique.github.io/exam-paper-generator/)
   (or download this repository and open `index.html`).
2. Fill in the school name, examination, class, subject, time and maximum marks.
3. Add sections and questions. Choose a type and marks for each question,
   and type the answer for the key.
4. Watch the marks checker — it warns you if the questions don't add up.
5. Click **Print question paper** for students and **Print answer key** for
   yourself. Choose "Save as PDF" in the print dialog if you want a PDF.

## Run it locally

No build step and no dependencies. Clone and open:

```bash
git clone https://github.com/Asshiique/exam-paper-generator.git
cd exam-paper-generator
# open index.html in any browser, or serve it:
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Tech

Plain HTML, CSS and JavaScript — deliberately. Teachers often use older
school computers and slow connections, so the whole tool is three small files
with zero dependencies and loads instantly.

| File | Purpose |
| --- | --- |
| `index.html` | Page structure and editor templates |
| `style.css` | Screen layout and print stylesheet |
| `app.js` | State, rendering, marks checking, import/export |
| `manifest.json`, `sw.js`, `icon.svg` | Installable PWA + offline cache |

## Roadmap

- [ ] More paper formats (board-exam styles, two-column MCQ layout)
- [ ] Question bank: reuse questions across papers
- [ ] Malayalam and other Indian language interface options
- [ ] One-click Word (.docx) export
- [ ] Ready-made templates for common subjects and classes

Ideas and pull requests are very welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).

## Contributing

Teachers: tell me what your school's paper format looks like.
Developers: pick an issue, or suggest a feature. Small, focused pull
requests are appreciated.

## License

[MIT](LICENSE) — free to use, copy, modify and share, including in schools.

---

Built by [Muhammed Ashique](https://github.com/Asshiique), a teacher and
video editor / web designer from Kerala, India.
