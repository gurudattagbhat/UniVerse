import os
import secrets
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
BACKEND_DIR = Path(__file__).resolve().parent

UNIVERSITY_DB_PATH = BASE_DIR / "Problem stmts and DB given" / "university_intelligence.db"
APP_DB_PATH = Path(os.getenv("UNIVERSE_APP_DB_PATH", str(BACKEND_DIR / "universe_app.db")))

# Secret key for signing auth tokens (persisted locally if not set in env)
_SECRET_FILE = BACKEND_DIR / ".jwt_secret"


def get_jwt_secret() -> str:
    env_secret = os.getenv("UNIVERSE_JWT_SECRET")
    if env_secret:
        return env_secret
    if _SECRET_FILE.exists():
        return _SECRET_FILE.read_text(encoding="utf-8").strip()
    generated = secrets.token_hex(32)
    _SECRET_FILE.write_text(generated, encoding="utf-8")
    return generated


JWT_SECRET = get_jwt_secret()
TOKEN_EXPIRY_SECONDS = 60 * 60 * 24 * 7  # 7 days

SECURITY_QUESTIONS = [
    "What was the name of your first school?",
    "What is your mother's maiden name?",
    "What was the name of your first pet?",
    "In what city were you born?",
    "What is your favorite university course or subject?",
    "What was the model of your first mobile phone?",
]
