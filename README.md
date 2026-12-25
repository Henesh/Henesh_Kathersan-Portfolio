# Henesh Kathresan, portfolio

Live at **https://henesh.github.io/Henesh_Kathersan-Portfolio/**

My personal site: what I'm building at my internship, my final year project SmartSave, other projects, and how to reach me.

## What's on the page

- **The office.** A small isometric scene where a robot fetches an answer and asks for approval before it acts, like the agents I build at work. It is scripted, with no language model behind it.
- **SmartSave categoriser.** Type an expense such as `nasi lemak rm8.50` and a small browser version of the weighted-keyword categoriser sorts it. Nothing is saved or sent.

## SmartSave results

| Measure | Result |
| --- | --- |
| Categorisation accuracy | 86.7% (137 of 158 labelled transactions, macro F1 0.868) |
| Amount and recipient from Malaysian bank PDFs | 100% of the test set |
| Average image OCR | 0.57 s |
| Average PDF extraction | 0.17 s |
| Average saving tip from local Mistral 7B | 4.89 s |

`Telegram → Activepieces → FastAPI → OCR and categoriser → Firestore → Mistral 7B → React dashboard`

## Files

```
index.html          all the content
style.css           colours, type and layout
js/office.js        the office scene and robot
js/categoriser.js   the expense categoriser
assets/             photos, fonts, icon and share image
```

Plain HTML, CSS and JavaScript. No build step and no outside scripts.

## Run it locally

```bash
python -m http.server 5500
```

Then open `http://localhost:5500`. GitHub Pages publishes the `main` branch.

Fonts: Anybody and Schibsted Grotesk, both under the SIL Open Font License (see `assets/fonts`).
