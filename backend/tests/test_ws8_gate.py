import ast
from pathlib import Path
import shutil
import subprocess
import sys
import tomllib

import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]
PYPROJECT_PATH = BACKEND_DIR / "pyproject.toml"
TESTS_DIR = BACKEND_DIR / "tests"

EXPECTED_CRITICAL_NODES = {
    "tests/test_registration_service.py::test_register_attendee_serial_final_capacity_contention",
    "tests/test_registration_service.py::test_register_attendee_check_order_duplicate_before_closed_and_full",
    "tests/test_check_in_repository.py::test_claim_check_in_first_time",
    "tests/test_check_in_repository.py::test_claim_check_in_repeat_preserves_first_timestamp",
    "tests/test_events_repository.py::test_get_owned_event_masks_cross_owner",
    "tests/test_check_in_api.py::test_check_in_api_non_owned_event_masks_404",
}


def test_pyproject_registers_critical_marker() -> None:
    data = tomllib.loads(PYPROJECT_PATH.read_text(encoding="utf-8"))
    ini_options = data.get("tool", {}).get("pytest", {}).get("ini_options", {})
    markers = ini_options.get("markers", [])
    expected_marker = "critical: M1 critical invariant gate"
    assert any(
        m == expected_marker or m.startswith("critical:") for m in markers
    ), f"Expected marker '{expected_marker}' in pyproject.toml, found: {markers}"


def test_ast_marked_critical_nodes_match_specification_exactly() -> None:
    found_critical_nodes: set[str] = set()

    for test_file in TESTS_DIR.glob("test_*.py"):
        if test_file.name == "test_ws8_gate.py":
            continue
        rel_path = f"tests/{test_file.name}"
        tree = ast.parse(test_file.read_text(encoding="utf-8"), filename=str(test_file))

        for node in ast.walk(tree):
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                is_critical = False
                for decorator in node.decorator_list:
                    # Match @pytest.mark.critical
                    if (
                        isinstance(decorator, ast.Attribute)
                        and decorator.attr == "critical"
                        and isinstance(decorator.value, ast.Attribute)
                        and decorator.value.attr == "mark"
                    ):
                        is_critical = True
                    # Match @pytest.mark.critical(...)
                    elif (
                        isinstance(decorator, ast.Call)
                        and isinstance(decorator.func, ast.Attribute)
                        and decorator.func.attr == "critical"
                        and isinstance(decorator.func.value, ast.Attribute)
                        and decorator.func.value.attr == "mark"
                    ):
                        is_critical = True

                if is_critical:
                    found_critical_nodes.add(f"{rel_path}::{node.name}")

    assert found_critical_nodes == EXPECTED_CRITICAL_NODES, (
        f"Critical nodes mismatch:\n"
        f"Missing: {EXPECTED_CRITICAL_NODES - found_critical_nodes}\n"
        f"Extra: {found_critical_nodes - EXPECTED_CRITICAL_NODES}"
    )


def test_subprocess_pytest_m_critical_passes_without_unknown_mark_warning() -> None:
    cmd = [
        sys.executable,
        "-m",
        "pytest",
        "-m",
        "critical",
        "-W",
        "error::pytest.PytestUnknownMarkWarning",
    ]
    res = subprocess.run(
        cmd,
        cwd=str(BACKEND_DIR),
        capture_output=True,
        text=True,
    )
    combined = res.stdout + "\n" + res.stderr
    assert "PytestUnknownMarkWarning" not in combined
    assert res.returncode == 0, f"pytest -m critical failed with exit code {res.returncode}:\n{combined}"
    assert "6 passed" in res.stdout, f"Expected 6 passed tests, got output:\n{res.stdout}"


@pytest.mark.skipif(shutil.which("powershell") is None, reason="powershell not available on system PATH")
def test_verify_secrets_scanner_clean_run() -> None:
    repo_root = BACKEND_DIR.parent
    script = repo_root / "scripts" / "verify-secrets.ps1"

    res_clean = subprocess.run(
        ["powershell", "-ExecutionPolicy", "Bypass", "-File", str(script)],
        cwd=str(repo_root),
        capture_output=True,
        text=True,
    )
    assert res_clean.returncode == 0, f"Scanner clean run failed: {res_clean.stdout}\n{res_clean.stderr}"
    assert "Secret scan passed" in res_clean.stdout

