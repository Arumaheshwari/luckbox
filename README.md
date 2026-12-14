<<<<<<< HEAD
# LuckBox

Six party games and a punishment wheel, built with **Flask** (Python) and plain HTML / CSS / JavaScript.
Works on phones and laptops, with touch-friendly controls.

## Run it

You need Python 3.9 or newer.

```bash
cd luckbox

# 1. (optional but recommended) create a virtual environment
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate

# 2. install Flask
pip install -r requirements.txt

# 3. start the server
python app.py
```

Then open **http://127.0.0.1:5000**.

To play on a phone, connect it to the same Wi-Fi as your computer and open the
"Phone (same Wi-Fi)" address printed in the terminal (for example `http://192.168.1.20:5000`).

Optional settings: `PORT=8080 python app.py` changes the port, `FLASK_DEBUG=1 python app.py`
turns on auto-reload while editing.

## Pages

| URL | What it is |
| --- | --- |
| `/` | Games hub: 3D dice, number picker, tambola caller, spin the bottle, coin flip, vowel-clue word guess |
| `/punishment-wheel` | Punishment wheel with an editable list (6–12 entries) |
| `/api/punishments` | The default punishments as JSON |

## Files

```
luckbox/
├── app.py                  Flask server and routes
├── requirements.txt
├── templates/
│   ├── base.html           header, fonts, shared dialog
│   ├── index.html          the six games
│   └── wheel.html          punishment wheel + editor
└── static/
    ├── css/style.css       theme, gradients, 3D styling
    ├── js/common.js        random, shuffle, dialog, stepper helpers
    ├── js/games.js         the six hub games
    ├── js/wheel.js         wheel, spin physics, editor
    └── img/                logo (transparent) and favicon
```

## Notes

- Tambola speaks numbers with the browser's built-in speech (`speechSynthesis`). Browsers only allow speech after
  a tap or click, so press **Start** first. If your device has no voice, use **Voice off** and call numbers from the screen.
- Edited punishments are saved in your browser (`localStorage`), so they are still there next visit.
  **Reset to defaults** in the editor brings back the original 12.
- All randomness uses the browser's `crypto` generator, so rolls, picks and spins are fair.
- Fonts (Lilita One, Nunito) load from Google Fonts. Offline, the app falls back to system fonts.
=======
# luckbox
LuckBox is a vibrant Python (Flask) party game-night web app featuring 3D interactive props, a big random number picker, a 5-second voice-enabled Indian Tambola auto-caller, a vowel-clue word game, and a customizable punishment wheel.
>>>>>>> ddce894db8aad5f3238ec1d2fdc5d12ec6722c2d
