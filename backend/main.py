import json
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

load_dotenv(Path(__file__).resolve().parent / ".env")

from agent import run_autonomous_agent
from auth import get_app_db, get_current_user, init_app_db, router as auth_router
from db_service import get_dashboard_overview, get_database_schema


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_app_db()
    yield


app = FastAPI(
    title="UniVerse — Autonomous University Intelligence System",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)


class AgentQueryRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=1000)
    session_id: str = Field(default="default", max_length=80)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "UniVerse Intelligence Engine"}


@app.get("/api/dashboard")
def dashboard_data(
    department: Optional[str] = Query(default=None),
    current_user: dict = Depends(get_current_user),
):
    return get_dashboard_overview(department=department)


@app.get("/api/schema")
def schema_data(current_user: dict = Depends(get_current_user)):
    return get_database_schema()


@app.get("/api/agent/suggestions")
def agent_suggestions(current_user: dict = Depends(get_current_user)):
    return {
        "suggestions": [
            "Compare average attendance and assessment marks across all departments",
            "Which students have attendance below 75% and what are their marks?",
            "Show department-wise fee collection and pending dues",
            "Top 10 students by average total marks across all courses",
            "Compare faculty and course performance across BCA, BSc Data Science, and MCA",
            "Show students with partial fee payments sorted by highest pending amount",
            "Analyze semester-wise attendance and assessment trends",
            "Show complete academic and fee profile for student U0001",
        ]
    }


@app.post("/api/agent/query")
async def query_agent(req: AgentQueryRequest, current_user: dict = Depends(get_current_user)):
    now = int(time.time())
    conn = get_app_db()
    try:
        rows = conn.execute(
            """
            SELECT question, answer, sql_query, created_at
            FROM query_history
            WHERE user_id = ? AND session_id = ?
            ORDER BY id DESC
            LIMIT 6
            """,
            (current_user["id"], req.session_id),
        ).fetchall()
        history = [dict(r) for r in reversed(rows)]
    finally:
        conn.close()

    result = await run_autonomous_agent(req.question, history=history)

    conn = get_app_db()
    try:
        title_snippet = req.question.strip()[:60] + ("..." if len(req.question.strip()) > 60 else "")
        existing_session = conn.execute(
            "SELECT id FROM chat_sessions WHERE id = ? AND user_id = ?",
            (req.session_id, current_user["id"]),
        ).fetchone()
        if not existing_session:
            conn.execute(
                "INSERT INTO chat_sessions (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
                (req.session_id, current_user["id"], title_snippet, now, now),
            )
        else:
            conn.execute(
                "UPDATE chat_sessions SET updated_at = ? WHERE id = ? AND user_id = ?",
                (now, req.session_id, current_user["id"]),
            )

        cur = conn.execute(
            """
            INSERT INTO query_history (
                user_id, session_id, question, answer, sql_query,
                columns_json, rows_json, chart_config_json, agent_steps_json, status, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                current_user["id"],
                req.session_id,
                req.question,
                result["answer"],
                result.get("sql_query"),
                json.dumps(result.get("columns", [])),
                json.dumps(result.get("rows", [])[:100], default=str),
                json.dumps(result.get("chart_config", {})),
                json.dumps(result.get("agent_steps", [])),
                result["status"],
                now,
            ),
        )
        conn.commit()
        record_id = cur.lastrowid
    finally:
        conn.close()

    return {"id": record_id, "session_id": req.session_id, "question": req.question, **result}


@app.get("/api/agent/sessions")
def list_sessions(current_user: dict = Depends(get_current_user)):
    conn = get_app_db()
    try:
        rows = conn.execute(
            """
            SELECT
                qh.session_id AS id,
                COALESCE(cs.title, MIN(qh.question)) AS title,
                COUNT(qh.id) AS message_count,
                MAX(qh.created_at) AS updated_at
            FROM query_history qh
            LEFT JOIN chat_sessions cs ON cs.id = qh.session_id AND cs.user_id = qh.user_id
            WHERE qh.user_id = ?
            GROUP BY qh.session_id
            ORDER BY updated_at DESC
            """,
            (current_user["id"],),
        ).fetchall()
        return {"sessions": [dict(r) for r in rows]}
    finally:
        conn.close()


@app.delete("/api/agent/sessions/{session_id}")
def delete_session(session_id: str, current_user: dict = Depends(get_current_user)):
    conn = get_app_db()
    try:
        conn.execute(
            "DELETE FROM query_history WHERE user_id = ? AND session_id = ?",
            (current_user["id"], session_id),
        )
        conn.execute(
            "DELETE FROM chat_sessions WHERE user_id = ? AND id = ?",
            (current_user["id"], session_id),
        )
        conn.commit()
        return {"message": "Chat session deleted."}
    finally:
        conn.close()


@app.get("/api/agent/history")
def get_history(
    session_id: Optional[str] = Query(default=None),
    current_user: dict = Depends(get_current_user),
):
    conn = get_app_db()
    try:
        if session_id:
            rows = conn.execute(
                """
                SELECT * FROM query_history
                WHERE user_id = ? AND session_id = ?
                ORDER BY id DESC LIMIT 40
                """,
                (current_user["id"], session_id),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT * FROM query_history
                WHERE user_id = ?
                ORDER BY id DESC LIMIT 40
                """,
                (current_user["id"],),
            ).fetchall()

        items = []
        for r in rows:
            items.append(
                {
                    "id": r["id"],
                    "session_id": r["session_id"],
                    "question": r["question"],
                    "answer": r["answer"],
                    "sql_query": r["sql_query"],
                    "columns": json.loads(r["columns_json"] or "[]"),
                    "rows": json.loads(r["rows_json"] or "[]"),
                    "chart_config": json.loads(r["chart_config_json"] or "{}"),
                    "agent_steps": json.loads(r["agent_steps_json"] or "[]"),
                    "status": r["status"],
                    "created_at": r["created_at"],
                }
            )
        return {"history": items}
    finally:
        conn.close()


@app.delete("/api/agent/history")
def clear_history(current_user: dict = Depends(get_current_user)):
    conn = get_app_db()
    try:
        conn.execute("DELETE FROM query_history WHERE user_id = ?", (current_user["id"],))
        conn.execute("DELETE FROM chat_sessions WHERE user_id = ?", (current_user["id"],))
        conn.commit()
        return {"message": "Session history cleared."}
    finally:
        conn.close()


# Serve built React frontend in production (e.g. Render)
_FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"
if _FRONTEND_DIST.exists():
    _ASSETS_DIR = _FRONTEND_DIST / "assets"
    if _ASSETS_DIR.exists():
        app.mount("/assets", StaticFiles(directory=str(_ASSETS_DIR)), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API route not found")
        candidate = _FRONTEND_DIST / full_path
        if full_path and candidate.is_file():
            return FileResponse(str(candidate))
        return FileResponse(str(_FRONTEND_DIST / "index.html"))
