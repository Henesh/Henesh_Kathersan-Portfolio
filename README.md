# Henesh Kathresan, portfolio

An explorable 3D workshop. Live at **https://henesh.github.io/Henesh_Kathersan-Portfolio/**

Fly between seven places, tap objects to see what they do, and find six hidden surprises. In a hurry? **Quick view** shows everything on one page.

| Place | What you can do |
| --- | --- |
| About | Switch the lamp and turn night into day |
| Internship | Approve an agent's work, clear a ticket, speed up the data pipeline |
| SmartSave | Scan a receipt and drop a coin in the jar |
| Projects | Spin the table and pick one of seven projects |
| Experiments | Six fun builds, with why each worked or failed and what I learned |
| Skills | Open the drawers |
| Contact | Launch a paper plane |

**Getting around:** tap a place, use the bar at the bottom, scroll, or press the left and right arrow keys. Drag to look around. Escape goes back to the whole room.

## SmartSave results

- 86.7% categorisation accuracy (137 of 158 labelled transactions, macro F1 0.868)
- 100% amount and recipient extraction on the Malaysian bank PDFs tested
- 0.57 s average image OCR, 0.17 s average PDF extraction, 4.89 s average local Mistral 7B tip

`Telegram → Activepieces → FastAPI → OCR and categoriser → Firestore → React dashboard`

## Files

```
index.html       all the text, readable without 3D
style.css        layout, panels, Quick view
js/main.js       navigation, panels, sound, surprises
js/world.js      the room, its objects and interactions
js/kit.js        shape builder, robots, screens, animation helpers
vendor/          three.js (MIT licence)
assets/          photos, fonts, icon, share image
```

No build step. To change text, edit `index.html`.

## Run it locally

```bash
python -m http.server 5500
```

Then open `http://localhost:5500`.

## How it stays fast

Every object is built in code, so there are no 3D models to download. Shapes are merged to keep drawing work low, shadows are drawn once, and the picture gets less sharp by itself if a device struggles. If 3D isn't available, visitors get Quick view.

Fonts: DM Sans and Space Grotesk, SIL Open Font License.
