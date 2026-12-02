import json
import os
import re
import time
from typing import Any, Dict, List, Optional, Tuple

import httpx

from db_service import execute_readonly_query, get_schema_prompt_text


GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions"


def _get_ai_model() -> str:
    return os.getenv("UNIVERSE_AI_MODEL", "openai/gpt-oss-120b")


def _get_ai_api_key() -> Optional[str]:
    return os.getenv("GROQ_API_KEY") or os.getenv("UNIVERSE_AI_KEY")


def _is_unclear_or_chitchat(question: str) -> Optional[str]:
    q = question.strip().lower()
    if len(q) < 3 or re.fullmatch(r"[^a-z0-9]+", q):
        return (
            "Your request appears incomplete. Try asking a specific question about university "
            "students, courses, attendance, assessments, faculty, or fee payments — for example: "
            '"Compare average attendance and marks across departments" or "Show students with pending fees".'
        )
    greetings = {"hi", "hello", "hey", "hii", "hola", "good morning", "good evening", "thanks", "thank you"}
    if q in greetings:
        return (
            "Hello! I am UniVerse AI, your Autonomous University Intelligence Agent. "
            "I can investigate student records, course enrollments, attendance trends, assessment scores, "
            "faculty performance, and fee payments directly from the university database. "
            "What would you like to explore?"
        )
    out_of_scope = ["weather", "stock price", "cricket", "football", "recipe", "joke", "movie"]
    if any(w in q for w in out_of_scope) and not any(
        u in q for u in ["student", "course", "fee", "attendance", "marks", "department", "faculty", "semester"]
    ):
        return (
            "I am designed specifically to analyze the connected university database "
            "(students, courses, enrollments, attendance, assessments, and fee payments). "
            "The university database does not contain external information for that topic."
        )
    return None


def _extract_context_hints(question: str, history: List[Dict[str, Any]]) -> Dict[str, Optional[str]]:
    """Resolve department, semester, or course context from current question or recent history."""
    combined = question
    q_low = question.lower()

    dept = None
    if "bsc" in q_low or "data science" in q_low:
        dept = "BSc Data Science"
    elif "bca" in q_low:
        dept = "BCA"
    elif "mca" in q_low:
        dept = "MCA"

    sem_match = re.search(r"\bsem(?:ester)?\s*(\d+)\b", q_low)
    semester = sem_match.group(1) if sem_match else None

    # Follow-up inheritance if user says "what about", "them", "their", "those", "same for"
    is_followup = any(
        kw in q_low
        for kw in ["what about", "how about", "their", "them", "those", "same for", "only for", "filter by", "now show"]
    )
    if is_followup and history:
        last_q = history[-1].get("question", "")
        last_low = last_q.lower()
        if not dept:
            if "bsc" in last_low or "data science" in last_low:
                dept = "BSc Data Science"
            elif "bca" in last_low:
                dept = "BCA"
            elif "mca" in last_low:
                dept = "MCA"
        if not semester:
            m = re.search(r"\bsem(?:ester)?\s*(\d+)\b", last_low)
            if m:
                semester = m.group(1)

    return {"department": dept, "semester": semester, "is_followup": "yes" if is_followup else None}


def _heuristic_sql_planner(question: str, history: List[Dict[str, Any]]) -> Tuple[str, str, str]:
    """
    Autonomous built-in NL-to-SQL planner for university_intelligence.db.
    Returns (sql_query, analysis_focus, suggested_chart_type).
    """
    q = question.lower().strip()
    hints = _extract_context_hints(question, history)
    dept = hints["department"]
    sem = hints["semester"]

    # Inherit previous topic keywords on short follow-ups like "What about MCA?" or "And for semester 6?"
    topic_keywords = ["fee", "fees", "payment", "attendance", "risk", "top", "best", "highest", "bottom", "lowest", "faculty", "course", "semester", "admission", "trend"]
    if hints["is_followup"] and history and not any(k in q for k in topic_keywords):
        q = f"{history[-1].get('question', '').lower()} {q}"

    dept_filter = f"s.department = '{dept}'" if dept else "1=1"
    sem_filter = f"s.semester = {int(sem)}" if sem and sem.isdigit() else "1=1"
    where_clause = f"WHERE {dept_filter} AND {sem_filter}"

    # 1. Specific student lookup by ID (e.g., U0001)
    student_id_match = re.search(r"\b(u\d{4})\b", q, re.IGNORECASE)
    if student_id_match:
        sid = student_id_match.group(1).upper()
        sql = f"""
        SELECT
            s.student_id, s.full_name, s.department, s.semester, s.admission_year,
            c.course_id, c.course_name, c.faculty_name,
            ROUND(CAST(a.classes_attended AS REAL) * 100.0 / NULLIF(a.total_classes, 0), 1) AS attendance_pct,
            ass.internal_marks, ass.exam_marks,
            ROUND(ass.internal_marks + ass.exam_marks, 1) AS total_marks,
            ass.assignment_score,
            f.payment_status, ROUND(f.total_fees - f.amount_paid, 0) AS pending_fees
        FROM students s
        LEFT JOIN enrollments e ON s.student_id = e.student_id
        LEFT JOIN courses c ON e.course_id = c.course_id
        LEFT JOIN attendance a ON s.student_id = a.student_id AND c.course_id = a.course_id
        LEFT JOIN assessments ass ON s.student_id = ass.student_id AND c.course_id = ass.course_id
        LEFT JOIN fee_payments f ON s.student_id = f.student_id
        WHERE s.student_id = '{sid}'
        ORDER BY c.course_id
        """
        return sql.strip(), f"Complete academic & fee profile for student {sid}", "bar"

    # 2. Fee payments / pending fees / defaulters
    if any(k in q for k in ["fee", "fees", "payment", "paid", "partial", "pending", "due", "revenue", "collection"]):
        if any(k in q for k in ["department", "breakdown", "compare", "summary", "total", "collection"]):
            sql = f"""
            SELECT
                s.department,
                COUNT(*) AS total_students,
                SUM(CASE WHEN f.payment_status = 'Paid' THEN 1 ELSE 0 END) AS paid_students,
                SUM(CASE WHEN f.payment_status = 'Partial' THEN 1 ELSE 0 END) AS partial_students,
                ROUND(SUM(f.amount_paid), 0) AS total_collected,
                ROUND(SUM(f.total_fees - f.amount_paid), 0) AS total_pending
            FROM fee_payments f
            JOIN students s ON f.student_id = s.student_id
            {where_clause}
            GROUP BY s.department
            ORDER BY total_pending DESC
            """
            return sql.strip(), "Department-wise fee collection and pending dues analysis", "bar"
        else:
            sql = f"""
            SELECT
                s.student_id, s.full_name, s.department, s.semester,
                f.total_fees, f.amount_paid,
                ROUND(f.total_fees - f.amount_paid, 0) AS pending_amount,
                f.due_date, f.payment_status
            FROM fee_payments f
            JOIN students s ON f.student_id = s.student_id
            {where_clause} AND f.payment_status = 'Partial'
            ORDER BY pending_amount DESC
            LIMIT 50
            """
            return sql.strip(), "Students with partial/pending fee payments", "table"

    # 3. At-risk / low attendance / shortage
    if any(k in q for k in ["at risk", "at-risk", "low attendance", "shortage", "below 75", "less than 75", "risk"]):
        sql = f"""
        SELECT
            s.student_id, s.full_name, s.department, s.semester,
            c.course_name,
            a.classes_attended, a.total_classes,
            ROUND(CAST(a.classes_attended AS REAL) * 100.0 / NULLIF(a.total_classes, 0), 1) AS attendance_pct,
            ROUND(ass.internal_marks + ass.exam_marks, 1) AS total_marks
        FROM attendance a
        JOIN students s ON a.student_id = s.student_id
        JOIN courses c ON a.course_id = c.course_id
        LEFT JOIN assessments ass ON a.student_id = ass.student_id AND a.course_id = ass.course_id
        {where_clause} AND (CAST(a.classes_attended AS REAL) * 100.0 / NULLIF(a.total_classes, 0)) < 75.0
        ORDER BY attendance_pct ASC
        LIMIT 50
        """
        return sql.strip(), "Students with attendance below 75% threshold", "table"

    # 4. Top / best / highest performing students
    if any(k in q for k in ["top", "best", "highest", "rank", "merit", "leader", "bottom", "lowest", "worst"]):
        order_dir = "ASC" if any(k in q for k in ["bottom", "lowest", "worst"]) else "DESC"
        limit_match = re.search(r"\b(\d+)\b", q)
        limit_n = min(int(limit_match.group(1)), 50) if limit_match else 15
        sql = f"""
        SELECT
            s.student_id, s.full_name, s.department, s.semester,
            ROUND(AVG(ass.internal_marks + ass.exam_marks), 1) AS avg_total_marks,
            ROUND(AVG(ass.assignment_score), 1) AS avg_assignment_score,
            ROUND(AVG(CAST(a.classes_attended AS REAL) * 100.0 / NULLIF(a.total_classes, 0)), 1) AS avg_attendance_pct
        FROM students s
        JOIN assessments ass ON s.student_id = ass.student_id
        LEFT JOIN attendance a ON s.student_id = a.student_id AND ass.course_id = a.course_id
        {where_clause}
        GROUP BY s.student_id
        ORDER BY avg_total_marks {order_dir}
        LIMIT {limit_n}
        """
        return sql.strip(), f"Top {limit_n} students ranked by assessment performance", "bar"

    # 5. Faculty / instructor analysis
    if any(k in q for k in ["faculty", "teacher", "professor", "instructor", "dr.", "ms.", "mr."]):
        sql = f"""
        SELECT
            c.faculty_name, c.course_id, c.course_name, c.department,
            COUNT(DISTINCT e.student_id) AS enrolled_students,
            ROUND(AVG(CAST(a.classes_attended AS REAL) * 100.0 / NULLIF(a.total_classes, 0)), 1) AS avg_attendance_pct,
            ROUND(AVG(ass.internal_marks + ass.exam_marks), 1) AS avg_total_marks
        FROM courses c
        LEFT JOIN enrollments e ON c.course_id = e.course_id
        LEFT JOIN students s ON e.student_id = s.student_id
        LEFT JOIN attendance a ON c.course_id = a.course_id AND e.student_id = a.student_id
        LEFT JOIN assessments ass ON c.course_id = ass.course_id AND e.student_id = ass.student_id
        {where_clause}
        GROUP BY c.course_id
        ORDER BY avg_total_marks DESC
        """
        return sql.strip(), "Faculty & course-wise student performance and attendance", "bar"

    # 6. Course-level breakdown
    if any(k in q for k in ["course", "subject", "enrollment", "enrolled"]):
        sql = f"""
        SELECT
            c.course_id, c.course_name, c.department, c.faculty_name,
            COUNT(DISTINCT e.student_id) AS enrolled_students,
            ROUND(AVG(CAST(a.classes_attended AS REAL) * 100.0 / NULLIF(a.total_classes, 0)), 1) AS avg_attendance_pct,
            ROUND(AVG(ass.internal_marks + ass.exam_marks), 1) AS avg_total_marks,
            ROUND(AVG(ass.assignment_score), 1) AS avg_assignment_score
        FROM courses c
        LEFT JOIN enrollments e ON c.course_id = e.course_id
        LEFT JOIN students s ON e.student_id = s.student_id
        LEFT JOIN attendance a ON c.course_id = a.course_id AND e.student_id = a.student_id
        LEFT JOIN assessments ass ON c.course_id = ass.course_id AND e.student_id = ass.student_id
        {where_clause}
        GROUP BY c.course_id
        ORDER BY enrolled_students DESC, avg_total_marks DESC
        """
        return sql.strip(), "Course enrollment, attendance, and assessment breakdown", "bar"

    # 7. Semester-wise or Admission-year trend
    if any(k in q for k in ["semester", "sem ", "admission", "year", "trend", "batch"]):
        group_col = "s.admission_year" if any(k in q for k in ["admission", "year", "batch"]) else "s.semester"
        sql = f"""
        SELECT
            {group_col} AS cohort,
            COUNT(DISTINCT s.student_id) AS student_count,
            ROUND(AVG(CAST(a.classes_attended AS REAL) * 100.0 / NULLIF(a.total_classes, 0)), 1) AS avg_attendance_pct,
            ROUND(AVG(ass.internal_marks + ass.exam_marks), 1) AS avg_total_marks,
            ROUND(AVG(ass.assignment_score), 1) AS avg_assignment_score
        FROM students s
        LEFT JOIN attendance a ON s.student_id = a.student_id
        LEFT JOIN assessments ass ON s.student_id = ass.student_id AND a.course_id = ass.course_id
        {where_clause}
        GROUP BY {group_col}
        ORDER BY {group_col} ASC
        """
        return sql.strip(), "Cohort trend across attendance and assessment performance", "line"

    # 8. Attendance vs Marks correlation / department comparison (default analytical summary)
    sql = f"""
    SELECT
        s.department,
        COUNT(DISTINCT s.student_id) AS total_students,
        ROUND(AVG(CAST(a.classes_attended AS REAL) * 100.0 / NULLIF(a.total_classes, 0)), 1) AS avg_attendance_pct,
        ROUND(AVG(ass.internal_marks), 1) AS avg_internal_marks,
        ROUND(AVG(ass.exam_marks), 1) AS avg_exam_marks,
        ROUND(AVG(ass.internal_marks + ass.exam_marks), 1) AS avg_total_marks,
        ROUND(AVG(ass.assignment_score), 1) AS avg_assignment_score
    FROM students s
    LEFT JOIN attendance a ON s.student_id = a.student_id
    LEFT JOIN assessments ass ON s.student_id = ass.student_id AND a.course_id = ass.course_id
    {where_clause}
    GROUP BY s.department
    ORDER BY avg_total_marks DESC
    """
    return sql.strip(), "Department-wise academic performance and attendance overview", "bar"


async def _call_universe_ai_llm(
    question: str,
    schema_text: str,
    history: List[Dict[str, Any]],
    error_feedback: Optional[str] = None,
) -> Optional[Dict[str, Any]]:
    """Call Groq-hosted LLM under UniVerse AI branding to generate SQL + plan."""
    api_key = _get_ai_api_key()
    if not api_key:
        return None

    recent_context = ""
    if history:
        turns = []
        for item in history[-4:]:
            turns.append(f"User: {item.get('question', '')}\nSQL: {item.get('sql_query', '')}")
        recent_context = "\n\nRecent conversation context:\n" + "\n---\n".join(turns)

    error_section = ""
    if error_feedback:
        error_section = (
            f"\n\nPREVIOUS SQL FAILED WITH ERROR: {error_feedback}\n"
            "Fix the SQL query carefully using only valid columns from the schema."
        )

    system_prompt = f"""You are UniVerse AI, an Autonomous University Intelligence Agent.
Your job is to translate natural language questions about university data into safe, read-only SQLite SELECT queries, and plan the best visualization.

{schema_text}

Rules:
1. Return ONLY valid JSON with keys:
   - "can_answer": boolean (false ONLY if the request is completely unrelated to the university database or impossible to answer from the schema)
   - "clarification": string (if can_answer is false, explain politely what is missing or out of scope without mentioning internal tech)
   - "tables_used": list of table names
   - "plan_summary": short 1-sentence description of your query plan
   - "sql": a single valid SQLite SELECT or WITH...SELECT query (NO semicolons, NO INSERT/UPDATE/DELETE/PRAGMA/DROP, LIMIT <= 100 for row lists)
   - "chart_type": one of "bar", "line", "pie", "table", "metric"
2. Use ROUND(..., 1) for percentages/averages. Attendance % is CAST(classes_attended AS REAL) * 100.0 / NULLIF(total_classes, 0). Total marks is (internal_marks + exam_marks). Pending fees is (total_fees - amount_paid).
3. Never fabricate data. Always query the database.
{recent_context}{error_section}"""

    payload = {
        "model": _get_ai_model(),
        "temperature": 0.1,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": question},
        ],
    }

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                GROQ_ENDPOINT,
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json=payload,
            )
            if resp.status_code != 200:
                return None
            data = resp.json()
            content = data["choices"][0]["message"]["content"]
            return json.loads(content)
    except Exception:
        return None


async def _synthesize_ai_narrative(
    question: str,
    sql_query: str,
    columns: List[str],
    rows: List[Dict[str, Any]],
) -> Optional[str]:
    """Use UniVerse AI LLM to synthesize a grounded analytical summary from real query rows."""
    api_key = _get_ai_api_key()
    if not api_key:
        return None

    preview_rows = rows[:25]
    system_prompt = (
        "You are UniVerse AI, an Autonomous University Intelligence Assistant. "
        "Summarize the retrieved SQLite query results accurately and concisely in 2-4 clear sentences or bullet points. "
        "ONLY state numbers, names, and facts directly present in the provided rows. Never invent or extrapolate records. "
        "If rows are empty, state clearly that no matching records were found in the university database."
    )
    user_msg = (
        f"Question: {question}\n"
        f"Executed SQL: {sql_query}\n"
        f"Total rows returned: {len(rows)}\n"
        f"Columns: {columns}\n"
        f"Data sample: {json.dumps(preview_rows, default=str)}"
    )

    try:
        async with httpx.AsyncClient(timeout=18.0) as client:
            resp = await client.post(
                GROQ_ENDPOINT,
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json={
                    "model": _get_ai_model(),
                    "temperature": 0.2,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_msg},
                    ],
                },
            )
            if resp.status_code != 200:
                return None
            return resp.json()["choices"][0]["message"]["content"].strip()
    except Exception:
        return None


def _build_grounded_narrative(
    question: str,
    analysis_focus: str,
    columns: List[str],
    rows: List[Dict[str, Any]],
) -> str:
    if not rows:
        return (
            f"I investigated the university database for \"{question}\", but no matching records were found "
            "under the specified criteria. Try broadening your filter or checking another department or semester."
        )

    count = len(rows)
    first = rows[0]

    # Identify numeric columns for grounded summary stats
    numeric_cols = []
    for col in columns:
        vals = [r[col] for r in rows if isinstance(r.get(col), (int, float)) and not col.endswith("_id") and col != "semester"]
        if vals:
            numeric_cols.append((col, vals))

    highlights = []
    for col, vals in numeric_cols[:3]:
        avg_val = round(sum(vals) / len(vals), 1)
        max_val = max(vals)
        min_val = min(vals)
        label = col.replace("_", " ").title()
        highlights.append(f"**{label}**: avg `{avg_val}` (range `{min_val}` – `{max_val}`)")

    first_label = next(
        (str(first[c]) for c in columns if isinstance(first.get(c), str) and not c.endswith("_id")),
        str(first.get(columns[0], "")),
    )

    summary = f"**{analysis_focus}** — Retrieved **{count}** record{'s' if count != 1 else ''} from the university database."
    if first_label:
        summary += f" Top entry: **{first_label}**."
    if highlights:
        summary += " Key metrics across the retrieved set: " + "; ".join(highlights) + "."
    return summary


def _build_chart_config(
    preferred_type: str,
    columns: List[str],
    rows: List[Dict[str, Any]],
) -> Dict[str, Any]:
    if not rows or len(columns) < 2:
        return {"type": "table", "xKey": None, "yKeys": []}

    # Pick xKey: first non-numeric or label column
    x_key = columns[0]
    for c in columns:
        if any(k in c.lower() for k in ["name", "department", "course", "cohort", "semester", "faculty", "status"]):
            x_key = c
            break

    # Pick numeric yKeys
    y_keys = []
    for c in columns:
        if c == x_key or c.lower() in ("student_id", "course_id", "payment_id", "enrollment_id", "semester", "admission_year"):
            continue
        if any(isinstance(r.get(c), (int, float)) for r in rows[:5]):
            y_keys.append(c)

    if not y_keys:
        return {"type": "table", "xKey": x_key, "yKeys": []}

    chart_type = preferred_type if preferred_type in ("bar", "line", "pie", "table") else "bar"
    if len(rows) > 20 and chart_type in ("bar", "pie"):
        chart_type = "table"
    elif len(rows) <= 5 and len(y_keys) == 1 and chart_type == "bar":
        # Allow pie or bar cleanly; keep bar as default for comparisons
        chart_type = "bar"

    return {
        "type": chart_type,
        "xKey": x_key,
        "yKeys": y_keys[:3],
    }


async def run_autonomous_agent(
    question: str,
    history: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """
    Execute the multi-stage Autonomous University Intelligence Agent pipeline.
    Returns structured response with answer, sql_query, columns, rows, chart_config, and agent_steps.
    """
    history = history or []
    steps: List[Dict[str, Any]] = []
    t0 = time.perf_counter()

    # Stage 1: Request & Context Understanding
    s1_start = time.perf_counter()
    clarification = _is_unclear_or_chitchat(question)
    if clarification:
        steps.append(
            {
                "stage": "Intent & Context Analysis",
                "status": "needs_clarification",
                "detail": "Detected incomplete, conversational, or out-of-scope input; requesting clarification without fabricating data.",
                "duration_ms": round((time.perf_counter() - s1_start) * 1000, 1),
            }
        )
        return {
            "status": "clarification",
            "answer": clarification,
            "sql_query": None,
            "columns": [],
            "rows": [],
            "chart_config": {"type": "table", "xKey": None, "yKeys": []},
            "agent_steps": steps,
            "total_duration_ms": round((time.perf_counter() - t0) * 1000, 1),
        }

    hints = _extract_context_hints(question, history)
    context_note = (
        f"Resolved follow-up context (dept={hints['department']}, sem={hints['semester']})."
        if hints["is_followup"]
        else "Parsed standalone natural language analytical request."
    )
    steps.append(
        {
            "stage": "Intent & Context Analysis",
            "status": "completed",
            "detail": context_note,
            "duration_ms": round((time.perf_counter() - s1_start) * 1000, 1),
        }
    )

    # Stage 2: Schema & Relationship Mapping
    s2_start = time.perf_counter()
    schema_text = get_schema_prompt_text()
    steps.append(
        {
            "stage": "Schema & Relationship Mapping",
            "status": "completed",
            "detail": "Inspected 6 interconnected tables (students, courses, enrollments, attendance, assessments, fee_payments).",
            "duration_ms": round((time.perf_counter() - s2_start) * 1000, 1),
        }
    )

    # Stage 3: Autonomous Query Planning (UniVerse AI LLM + Built-in Planner)
    s3_start = time.perf_counter()
    ai_plan = await _call_universe_ai_llm(question, schema_text, history)

    if ai_plan and ai_plan.get("can_answer") is False:
        steps.append(
            {
                "stage": "Autonomous Query Planning",
                "status": "needs_clarification",
                "detail": "UniVerse AI determined the database does not contain sufficient information for this request.",
                "duration_ms": round((time.perf_counter() - s3_start) * 1000, 1),
            }
        )
        return {
            "status": "clarification",
            "answer": ai_plan.get("clarification")
            or "The university database does not contain enough information to answer that question.",
            "sql_query": None,
            "columns": [],
            "rows": [],
            "chart_config": {"type": "table", "xKey": None, "yKeys": []},
            "agent_steps": steps,
            "total_duration_ms": round((time.perf_counter() - t0) * 1000, 1),
        }

    if ai_plan and ai_plan.get("sql"):
        sql_query = ai_plan["sql"]
        analysis_focus = ai_plan.get("plan_summary", "UniVerse AI dynamic query execution")
        preferred_chart = ai_plan.get("chart_type", "bar")
        planner_mode = "UniVerse AI Neural Planner"
    else:
        sql_query, analysis_focus, preferred_chart = _heuristic_sql_planner(question, history)
        planner_mode = "UniVerse AI Autonomous Rule & Graph Planner"

    steps.append(
        {
            "stage": "Autonomous Query Planning",
            "status": "completed",
            "detail": f"{planner_mode}: {analysis_focus}",
            "duration_ms": round((time.perf_counter() - s3_start) * 1000, 1),
        }
    )

    # Stage 4: Read-Only SQL Execution & Self-Correction
    s4_start = time.perf_counter()
    columns: List[str] = []
    rows: List[Dict[str, Any]] = []
    exec_status = "completed"
    exec_detail = ""

    try:
        columns, rows = execute_readonly_query(sql_query)
        exec_detail = f"Executed read-only SELECT query successfully; retrieved {len(rows)} rows across {len(columns)} columns."
    except Exception as first_err:
        # Autonomous self-correction attempt 1: ask LLM to fix SQL if available
        retry_plan = await _call_universe_ai_llm(
            question, schema_text, history, error_feedback=str(first_err)
        )
        recovered = False
        if retry_plan and retry_plan.get("sql"):
            try:
                sql_query = retry_plan["sql"]
                columns, rows = execute_readonly_query(sql_query)
                recovered = True
                exec_status = "adapted"
                exec_detail = f"Adapted query after initial validation/execution error ({first_err}); retrieved {len(rows)} rows."
            except Exception:
                recovered = False

        if not recovered:
            # Fallback to deterministic planner
            sql_query, analysis_focus, preferred_chart = _heuristic_sql_planner(question, history)
            columns, rows = execute_readonly_query(sql_query)
            exec_status = "adapted"
            exec_detail = f"Auto-recovered using deterministic relational planner; retrieved {len(rows)} rows."

    steps.append(
        {
            "stage": "Read-Only Execution & Validation",
            "status": exec_status,
            "detail": exec_detail,
            "duration_ms": round((time.perf_counter() - s4_start) * 1000, 1),
        }
    )

    # Stage 5: Data Analysis, Grounding & Visualization Selection
    s5_start = time.perf_counter()
    chart_config = _build_chart_config(preferred_chart, columns, rows)
    ai_narrative = await _synthesize_ai_narrative(question, sql_query, columns, rows)
    answer = ai_narrative or _build_grounded_narrative(question, analysis_focus, columns, rows)

    steps.append(
        {
            "stage": "Insight Synthesis & Visualization",
            "status": "completed",
            "detail": f"Grounded response in {len(rows)} verified records and selected '{chart_config['type']}' visualization.",
            "duration_ms": round((time.perf_counter() - s5_start) * 1000, 1),
        }
    )

    return {
        "status": "success",
        "answer": answer,
        "sql_query": sql_query,
        "columns": columns,
        "rows": rows,
        "chart_config": chart_config,
        "agent_steps": steps,
        "total_duration_ms": round((time.perf_counter() - t0) * 1000, 1),
    }
