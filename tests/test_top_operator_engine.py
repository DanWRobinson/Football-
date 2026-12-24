"""Runs the Top Operator rules tests (plain JavaScript, no browser) as part of the normal test run."""
import shutil
import subprocess
from pathlib import Path

import pytest

HERE = Path(__file__).parent / "top_operator"


@pytest.mark.skipif(not shutil.which("node"), reason="needs node")
@pytest.mark.parametrize("name", sorted(p.name for p in HERE.glob("*.test.mjs")))
def test_rules(name):
    r = subprocess.run(["node", "--test", str(HERE / name)], capture_output=True, text=True, timeout=300)
    assert r.returncode == 0, r.stdout[-6000:] + r.stderr[-2000:]
