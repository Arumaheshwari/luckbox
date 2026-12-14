"""LuckBox - six party games and a punishment wheel, served by Flask.

Run:  python app.py
Then open http://127.0.0.1:5000 (or the Network URL printed in the terminal
to play from a phone on the same Wi-Fi).
"""
import os
import socket
import time

from flask import Flask, jsonify, render_template

app = Flask(__name__)

# Changes on every server start so browsers always pick up fresh CSS/JS.
ASSET_VERSION = str(int(time.time()))

DEFAULT_PUNISHMENTS = [
    "Do 10 jumping jacks",
    "Sing 2 lines of any song",
    "Speak in a funny accent for 1 round",
    "Dance without music for 15 seconds",
    "Do a dramatic movie dialogue",
    "Give a sincere compliment to everyone playing",
    "Tell an embarrassing or funny story",
    "Balance on one foot for 20 seconds",
    "Make your funniest face and hold it for 10 seconds",
    "Act out an animal until someone guesses it",
    "Skip your next turn in the game",
    "Serve water or snacks to the group",
]


@app.context_processor
def inject_globals():
    return {"v": ASSET_VERSION}


@app.get("/")
def hub():
    return render_template("index.html", active="games")


@app.get("/punishment-wheel")
def punishment_wheel():
    return render_template(
        "wheel.html", active="wheel", defaults=DEFAULT_PUNISHMENTS
    )


@app.get("/api/punishments")
def api_punishments():
    """The default punishment list (the wheel page also embeds it)."""
    return jsonify(DEFAULT_PUNISHMENTS)


@app.get("/healthz")
def healthz():
    return jsonify(status="ok")


def _lan_ip():
    """Best-effort local network address, for playing from a phone."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("10.255.255.255", 1))
            return s.getsockname()[0]
    except OSError:
        return None


if __name__ == "__main__":
    host = os.environ.get("HOST", "0.0.0.0")
    port = int(os.environ.get("PORT", "5000"))
    debug = os.environ.get("FLASK_DEBUG") == "1"

    print("\n  LuckBox is running!")
    print(f"  This computer : http://127.0.0.1:{port}")
    ip = _lan_ip()
    if ip and host == "0.0.0.0":
        print(f"  Phone (same Wi-Fi) : http://{ip}:{port}")
    print("  Press Ctrl+C to stop.\n")

    app.run(host=host, port=port, debug=debug)
