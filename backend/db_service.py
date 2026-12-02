import re
import sqlite3
from typing import Any, Dict, List, Optional, Tuple

from config import UNIVERSITY_DB_PATH

FORBIDDEN_SQL_KEYWORDS = re.compile(
    r"\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|REPLACE|TRUNCATE|ATTACH|DETACH|PRAGMA|VACUUM|REINDEX|EXEC|EXECUTE)\b",
    re.IGNORECASE,
)


def get_university_ro_connection() -> sqlite3.Connection:
    """Open the supplied university_intelligence.db strictly in read-only mode."""
    if not UNIVERSITY_DB_PATH.exists():
        raise FileNotFoundError(f"University database not found at {UNIVERSITY_DB_PATH}")
    uri = f"file:{UNIVERSITY_DB_PATH.as_posix()}?mode=ro"
    conn = sqlite3.connect(uri, uri=True, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def validate_readonly_sql(sql: str) -> str:
    """Validate that SQL is a single read-only SELECT / WITH statement."""
    cleaned = sql.strip()
    # Strip markdown code fences if an LLM wrapped the query
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:sql)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)
        cleaned = cleaned.strip()

    # Remove trailing semicolon only
    if cleaned.endswith(";"):
        cleaned = cleaned[:-1].strip()

    if not cleaned:
        raise ValueError("Empty SQL query generated.")

    # Disallow multiple statements
    # Simple check: no semicolons outside single quotes
    in_single = False
    for ch in cleaned:
        if ch == "'":
            in_single = not in_single
        elif ch == ";" and not in_single:
            raise ValueError("Multiple SQL statements are not permitted.")

    upper_start = cleaned.lstrip("(").upper()
    if not (upper_start.startswith("SELECT") or upper_start.startswith("WITH")):
        raise ValueError("Only read-only SELECT queries are permitted.")

    if FORBIDDEN_SQL_KEYWORDS.search(cleaned):
        raise ValueError("Query contains forbidden non-read-only SQL keywords.")

    return cleaned


def execute_readonly_query(sql: str, max_rows: int = 250) -> Tuple[List[str], List[Dict[str, Any]]]:
    safe_sql = validate_readonly_sql(sql)
    conn = get_university_ro_connection()
    try:
        cur = conn.execute(safe_sql)
        columns = [desc[0] for desc in cur.description] if cur.description else []
        rows_raw = cur.fetchmany(max_rows)
        rows = [dict(zip(columns, r)) for r in rows_raw]
        return columns, rows
    finally:
        conn.close()


def get_database_schema() -> Dict[str, Any]:
    """Introspect tables, columns, row counts, and foreign keys from university_intelligence.db."""
    conn = get_university_ro_connection()
    try:
        tables_meta = []
        tables = conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
        ).fetchall()

        for (table_name,) in tables:
            cols_info = conn.execute(f'PRAGMA table_info("{table_name}")').fetchall()
            fks_info = conn.execute(f'PRAGMA foreign_key_list("{table_name}")').fetchall()
            count_row = conn.execute(f'SELECT COUNT(*) AS cnt FROM "{table_name}"').fetchone()

            tables_meta.append(
                {
                    "name": table_name,
                    "row_count": count_row["cnt"] if count_row else 0,
                    "columns": [
                        {
                            "name": c["name"],
                            "type": c["type"],
                            "primary_key": bool(c["pk"]),
                            "not_null": bool(c["notnull"]),
                        }
                        for c in cols_info
                    ],
                    "foreign_keys": [
                        {
                            "column": fk["from"],
                            "references_table": fk["table"],
                            "references_column": fk["to"],
                        }
                        for fk in fks_info
                    ],
                }
            )
        return {"tables": tables_meta}
    finally:
        conn.close()


def get_schema_prompt_text() -> str:
    schema = get_database_schema()
    lines = ["SQLite Database Schema (university_intelligence.db):"]
    for t in schema["tables"]:
        cols_desc = ", ".join(
            f"{c['name']} {c['type']}{' PK' if c['primary_key'] else ''}"
            for c in t["columns"]
        )
        lines.append(f"- {t['name']} ({t['row_count']} rows): {cols_desc}")
        for fk in t["foreign_keys"]:
            lines.append(
                f"    FK: {t['name']}.{fk['column']} -> {fk['references_table']}.{fk['references_column']}"
            )
    return "\n".join(lines)


def get_dashboard_overview(department: Optional[str] = None) -> Dict[str, Any]:
    """Compute live university overview metrics and visual datasets directly from SQLite."""
    conn = get_university_ro_connection()
    dept_param = (department,) if department and department != "All" else ()
    s_where = "WHERE s.department = ?" if dept_param else ""
    c_where = "WHERE c.department = ?" if dept_param else ""
    try:
        all_departments = [
            r[0]
            for r in conn.execute(
                "SELECT department FROM students GROUP BY department ORDER BY COUNT(*) DESC"
            ).fetchall()
        ]

        if dept_param:
            kpis = conn.execute(
                """
                SELECT
                    (SELECT COUNT(*) FROM students s WHERE s.department = ?) AS total_students,
                    (SELECT COUNT(*) FROM courses c WHERE c.department = ?) AS total_courses,
                    (SELECT COUNT(*) FROM enrollments e JOIN students s ON e.student_id = s.student_id WHERE s.department = ?) AS total_enrollments,
                    (SELECT ROUND(AVG(CAST(a.classes_attended AS REAL) * 100.0 / NULLIF(a.total_classes, 0)), 1) FROM attendance a JOIN students s ON a.student_id = s.student_id WHERE s.department = ?) AS avg_attendance_pct,
                    (SELECT ROUND(AVG(ass.internal_marks + ass.exam_marks), 1) FROM assessments ass JOIN students s ON ass.student_id = s.student_id WHERE s.department = ?) AS avg_total_marks,
                    (SELECT ROUND(AVG(ass.assignment_score), 1) FROM assessments ass JOIN students s ON ass.student_id = s.student_id WHERE s.department = ?) AS avg_assignment_score,
                    (SELECT ROUND(SUM(f.amount_paid) * 100.0 / NULLIF(SUM(f.total_fees), 0), 1) FROM fee_payments f JOIN students s ON f.student_id = s.student_id WHERE s.department = ?) AS fee_collection_pct,
                    (SELECT ROUND(SUM(f.total_fees - f.amount_paid), 0) FROM fee_payments f JOIN students s ON f.student_id = s.student_id WHERE s.department = ?) AS pending_fees_total,
                    (SELECT COUNT(*) FROM fee_payments f JOIN students s ON f.student_id = s.student_id WHERE f.payment_status = 'Partial' AND s.department = ?) AS partial_fee_students
                """,
                dept_param * 9,
            ).fetchone()
        else:
            kpis = conn.execute(
                """
                SELECT
                    (SELECT COUNT(*) FROM students) AS total_students,
                    (SELECT COUNT(*) FROM courses) AS total_courses,
                    (SELECT COUNT(*) FROM enrollments) AS total_enrollments,
                    (SELECT ROUND(AVG(CAST(classes_attended AS REAL) * 100.0 / NULLIF(total_classes, 0)), 1) FROM attendance) AS avg_attendance_pct,
                    (SELECT ROUND(AVG(internal_marks + exam_marks), 1) FROM assessments) AS avg_total_marks,
                    (SELECT ROUND(AVG(assignment_score), 1) FROM assessments) AS avg_assignment_score,
                    (SELECT ROUND(SUM(amount_paid) * 100.0 / NULLIF(SUM(total_fees), 0), 1) FROM fee_payments) AS fee_collection_pct,
                    (SELECT ROUND(SUM(total_fees - amount_paid), 0) FROM fee_payments) AS pending_fees_total,
                    (SELECT COUNT(*) FROM fee_payments WHERE payment_status = 'Partial') AS partial_fee_students
                """
            ).fetchone()

        dept_summary = [
            dict(r)
            for r in conn.execute(
                f"""
                SELECT
                    s.department,
                    COUNT(DISTINCT s.student_id) AS students,
                    ROUND(AVG(CAST(a.classes_attended AS REAL) * 100.0 / NULLIF(a.total_classes, 0)), 1) AS avg_attendance,
                    ROUND(AVG(ass.internal_marks + ass.exam_marks), 1) AS avg_score,
                    ROUND(AVG(ass.assignment_score), 1) AS avg_assignment
                FROM students s
                LEFT JOIN attendance a ON s.student_id = a.student_id
                LEFT JOIN assessments ass ON s.student_id = ass.student_id AND a.course_id = ass.course_id
                {s_where}
                GROUP BY s.department
                ORDER BY students DESC
                """,
                dept_param,
            ).fetchall()
        ]

        course_performance = [
            dict(r)
            for r in conn.execute(
                f"""
                SELECT
                    c.course_id,
                    c.course_name,
                    c.department,
                    c.faculty_name,
                    COUNT(DISTINCT e.student_id) AS enrolled,
                    ROUND(AVG(CAST(a.classes_attended AS REAL) * 100.0 / NULLIF(a.total_classes, 0)), 1) AS avg_attendance,
                    ROUND(AVG(ass.internal_marks + ass.exam_marks), 1) AS avg_marks
                FROM courses c
                LEFT JOIN enrollments e ON c.course_id = e.course_id
                LEFT JOIN attendance a ON c.course_id = a.course_id AND e.student_id = a.student_id
                LEFT JOIN assessments ass ON c.course_id = ass.course_id AND e.student_id = ass.student_id
                {c_where}
                GROUP BY c.course_id
                ORDER BY avg_marks DESC
                """,
                dept_param,
            ).fetchall()
        ]

        fee_breakdown = [
            dict(r)
            for r in conn.execute(
                f"""
                SELECT
                    s.department,
                    SUM(CASE WHEN f.payment_status = 'Paid' THEN 1 ELSE 0 END) AS paid_count,
                    SUM(CASE WHEN f.payment_status = 'Partial' THEN 1 ELSE 0 END) AS partial_count,
                    ROUND(SUM(f.amount_paid), 0) AS collected_amount,
                    ROUND(SUM(f.total_fees - f.amount_paid), 0) AS pending_amount
                FROM fee_payments f
                JOIN students s ON f.student_id = s.student_id
                {s_where}
                GROUP BY s.department
                """,
                dept_param,
            ).fetchall()
        ]

        semester_distribution = [
            dict(r)
            for r in conn.execute(
                f"""
                SELECT
                    'Sem ' || semester AS semester_label,
                    semester,
                    COUNT(DISTINCT s.student_id) AS student_count,
                    ROUND(AVG(CAST(a.classes_attended AS REAL) * 100.0 / NULLIF(a.total_classes, 0)), 1) AS avg_attendance
                FROM students s
                LEFT JOIN attendance a ON s.student_id = a.student_id
                {s_where}
                GROUP BY s.semester
                ORDER BY s.semester
                """,
                dept_param,
            ).fetchall()
        ]

        at_risk_query = """
            SELECT COUNT(DISTINCT s.student_id) AS cnt
            FROM students s
            JOIN attendance a ON s.student_id = a.student_id
            WHERE (CAST(a.classes_attended AS REAL) * 100.0 / NULLIF(a.total_classes, 0)) < 75.0
        """
        if dept_param:
            at_risk_query += " AND s.department = ?"
        at_risk_count = conn.execute(at_risk_query, dept_param).fetchone()["cnt"]

        return {
            "active_department": department or "All",
            "available_departments": all_departments,
            "kpis": {**dict(kpis), "at_risk_attendance_students": at_risk_count},
            "department_summary": dept_summary,
            "course_performance": course_performance,
            "fee_breakdown": fee_breakdown,
            "semester_distribution": semester_distribution,
        }
    finally:
        conn.close()
