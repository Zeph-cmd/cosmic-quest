"""
Cosmic Quest – Game Server
Serves static files + REST API for scores (SQLite).
Zero dependencies (stdlib only).
"""

import http.server
import json
import sqlite3
import urllib.parse
import os

PORT = 8080
DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "cosmicquest.db")


def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_conn()
    conn.execute("""
        CREATE TABLE IF NOT EXISTS scores (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            player_name     TEXT    NOT NULL,
            score           INTEGER NOT NULL,
            level           INTEGER NOT NULL DEFAULT 1,
            scrolls_collected INTEGER DEFAULT 0,
            obstacles_cleared INTEGER DEFAULT 0,
            best_combo      INTEGER DEFAULT 0,
            played_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.commit()
    conn.close()


class GameHandler(http.server.SimpleHTTPRequestHandler):
    """Serves static files from CWD and handles /api/* routes."""

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)

        if parsed.path == "/api/leaderboard":
            return self._leaderboard()

        if parsed.path == "/api/history":
            params = urllib.parse.parse_qs(parsed.query)
            name = params.get("name", [""])[0].strip()
            return self._history(name)

        # Everything else → static file
        super().do_GET()

    def do_POST(self):
        if self.path == "/api/score":
            return self._save_score()
        self.send_error(404)

    # ── API handlers ──────────────────────────────────────

    def _leaderboard(self):
        conn = get_conn()
        rows = conn.execute(
            "SELECT player_name, score, level, played_at "
            "FROM scores ORDER BY score DESC LIMIT 20"
        ).fetchall()
        conn.close()
        data = [
            {"rank": i + 1, "name": r["player_name"], "score": r["score"],
             "level": r["level"], "date": r["played_at"]}
            for i, r in enumerate(rows)
        ]
        self._json_response(data)

    def _history(self, name):
        if not name:
            return self._json_response([])
        conn = get_conn()
        rows = conn.execute(
            "SELECT score, level, scrolls_collected, obstacles_cleared, "
            "best_combo, played_at FROM scores "
            "WHERE player_name = ? ORDER BY played_at DESC LIMIT 50",
            (name,),
        ).fetchall()
        conn.close()
        data = [
            {"score": r["score"], "level": r["level"], "scrolls": r["scrolls_collected"],
             "cleared": r["obstacles_cleared"], "combo": r["best_combo"],
             "date": r["played_at"]}
            for r in rows
        ]
        self._json_response(data)

    def _save_score(self):
        try:
            length = int(self.headers.get("Content-Length", 0))
            body = json.loads(self.rfile.read(length))
            name = str(body.get("name", "")).strip()
            if not name:
                return self._json_response({"error": "name required"}, 400)
            conn = get_conn()
            conn.execute(
                "INSERT INTO scores "
                "(player_name, score, level, scrolls_collected, obstacles_cleared, best_combo) "
                "VALUES (?, ?, ?, ?, ?, ?)",
                (name, int(body.get("score", 0)), int(body.get("level", 1)),
                 int(body.get("scrolls", 0)), int(body.get("cleared", 0)),
                 int(body.get("combo", 0))),
            )
            conn.commit()
            conn.close()
            self._json_response({"status": "ok"})
        except Exception as e:
            self._json_response({"error": str(e)}, 500)

    # ── Helpers ───────────────────────────────────────────

    def _json_response(self, data, code=200):
        body = json.dumps(data).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", len(body))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):
        # Quiet logs – only show API calls
        if "/api/" in (args[0] if args else ""):
            super().log_message(fmt, *args)


if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    init_db()
    server = http.server.HTTPServer(("", PORT), GameHandler)
    print(f"🚀 Cosmic Quest server running → http://localhost:{PORT}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
