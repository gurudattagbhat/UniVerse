import base64
import hashlib
import hmac
import json
import secrets
import sqlite3
import time
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field

from config import APP_DB_PATH, JWT_SECRET, SECURITY_QUESTIONS, TOKEN_EXPIRY_SECONDS

router = APIRouter(prefix="/api/auth", tags=["Authentication"])
security = HTTPBearer(auto_error=False)


def get_app_db() -> sqlite3.Connection:
    conn = sqlite3.connect(str(APP_DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_app_db() -> None:
    conn = get_app_db()
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                role TEXT NOT NULL DEFAULT 'Analyst',
                password_hash TEXT NOT NULL,
                security_question TEXT NOT NULL,
                security_answer_hash TEXT NOT NULL,
                created_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS chat_sessions (
                id TEXT NOT NULL,
                user_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL,
                PRIMARY KEY (id, user_id),
                FOREIGN KEY(user_id) REFERENCES users(id)
            );

            CREATE TABLE IF NOT EXISTS query_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                session_id TEXT NOT NULL,
                question TEXT NOT NULL,
                answer TEXT NOT NULL,
                sql_query TEXT,
                columns_json TEXT,
                rows_json TEXT,
                chart_config_json TEXT,
                agent_steps_json TEXT,
                status TEXT NOT NULL DEFAULT 'success',
                created_at INTEGER NOT NULL,
                FOREIGN KEY(user_id) REFERENCES users(id)
            );
            """
        )
        conn.commit()
    finally:
        conn.close()


def _hash_secret(value: str, normalize: bool = False) -> str:
    if normalize:
        value = value.strip().lower()
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", value.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return f"{salt}${dk.hex()}"


def _verify_secret(value: str, stored_hash: str, normalize: bool = False) -> bool:
    if normalize:
        value = value.strip().lower()
    try:
        salt, expected_hex = stored_hash.split("$", 1)
    except ValueError:
        return False
    dk = hashlib.pbkdf2_hmac("sha256", value.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return hmac.compare_digest(dk.hex(), expected_hex)


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * ((4 - len(data) % 4) % 4)
    return base64.urlsafe_b64decode(data + padding)


def create_access_token(user_id: int, email: str) -> str:
    header = _b64url_encode(json.dumps({"alg": "HS256", "typ": "JWT"}).encode("utf-8"))
    payload_dict = {
        "sub": str(user_id),
        "email": email,
        "iat": int(time.time()),
        "exp": int(time.time()) + TOKEN_EXPIRY_SECONDS,
    }
    payload = _b64url_encode(json.dumps(payload_dict).encode("utf-8"))
    signing_input = f"{header}.{payload}".encode("ascii")
    signature = _b64url_encode(
        hmac.new(JWT_SECRET.encode("utf-8"), signing_input, hashlib.sha256).digest()
    )
    return f"{header}.{payload}.{signature}"


def decode_access_token(token: str) -> dict:
    try:
        header_b64, payload_b64, sig_b64 = token.split(".")
        signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
        expected_sig = _b64url_encode(
            hmac.new(JWT_SECRET.encode("utf-8"), signing_input, hashlib.sha256).digest()
        )
        if not hmac.compare_digest(sig_b64, expected_sig):
            raise ValueError("Invalid token signature")
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            raise ValueError("Token expired")
        return payload
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token",
        ) from exc


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
) -> dict:
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )
    payload = decode_access_token(credentials.credentials)
    user_id = int(payload["sub"])
    conn = get_app_db()
    try:
        row = conn.execute(
            "SELECT id, full_name, email, role, security_question, created_at FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()
        if not row:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User account not found",
            )
        return dict(row)
    finally:
        conn.close()


class SignupRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=150)
    password: str = Field(..., min_length=6, max_length=128)
    role: str = Field(default="University Analyst", max_length=60)
    security_question: str = Field(..., min_length=5, max_length=250)
    security_answer: str = Field(..., min_length=1, max_length=150)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=150)
    password: str = Field(..., min_length=1, max_length=128)


class SecurityQuestionLookupRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=150)


class ResetPasswordRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=150)
    security_answer: str = Field(..., min_length=1, max_length=150)
    new_password: str = Field(..., min_length=6, max_length=128)


@router.get("/security-questions")
def list_security_questions():
    return {"questions": SECURITY_QUESTIONS}


@router.post("/signup")
def signup(req: SignupRequest):
    email = req.email.strip().lower()
    if "@" not in email or "." not in email.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")

    conn = get_app_db()
    try:
        existing = conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
        if existing:
            raise HTTPException(
                status_code=409,
                detail="An account with this email already exists. Please sign in.",
            )

        password_hash = _hash_secret(req.password, normalize=False)
        answer_hash = _hash_secret(req.security_answer, normalize=True)
        now = int(time.time())

        cur = conn.execute(
            """
            INSERT INTO users (full_name, email, role, password_hash, security_question, security_answer_hash, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                req.full_name.strip(),
                email,
                req.role.strip() or "University Analyst",
                password_hash,
                req.security_question.strip(),
                answer_hash,
                now,
            ),
        )
        conn.commit()
        user_id = cur.lastrowid
        token = create_access_token(user_id, email)
        return {
            "token": token,
            "user": {
                "id": user_id,
                "full_name": req.full_name.strip(),
                "email": email,
                "role": req.role.strip() or "University Analyst",
            },
        }
    finally:
        conn.close()


@router.post("/login")
def login(req: LoginRequest):
    email = req.email.strip().lower()
    conn = get_app_db()
    try:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
        if not row or not _verify_secret(req.password, row["password_hash"], normalize=False):
            raise HTTPException(
                status_code=401,
                detail="Invalid email or password.",
            )
        token = create_access_token(row["id"], row["email"])
        return {
            "token": token,
            "user": {
                "id": row["id"],
                "full_name": row["full_name"],
                "email": row["email"],
                "role": row["role"],
            },
        }
    finally:
        conn.close()


@router.post("/security-question")
def lookup_security_question(req: SecurityQuestionLookupRequest):
    email = req.email.strip().lower()
    conn = get_app_db()
    try:
        row = conn.execute(
            "SELECT security_question FROM users WHERE email = ?",
            (email,),
        ).fetchone()
        if not row:
            raise HTTPException(
                status_code=404,
                detail="No account found with that email address.",
            )
        return {"email": email, "security_question": row["security_question"]}
    finally:
        conn.close()


@router.post("/reset-password")
def reset_password(req: ResetPasswordRequest):
    email = req.email.strip().lower()
    conn = get_app_db()
    try:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="No account found with that email address.")
        if not _verify_secret(req.security_answer, row["security_answer_hash"], normalize=True):
            raise HTTPException(
                status_code=403,
                detail="Security answer does not match our records.",
            )
        new_hash = _hash_secret(req.new_password, normalize=False)
        conn.execute("UPDATE users SET password_hash = ? WHERE id = ?", (new_hash, row["id"]))
        conn.commit()
        return {"message": "Password has been reset successfully. You can now sign in."}
    finally:
        conn.close()


@router.get("/me")
def get_me(current_user: dict = Depends(get_current_user)):
    return {"user": current_user}
