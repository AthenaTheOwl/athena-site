# SPDX-License-Identifier: MIT
"""Use the same materials, lights, print and version checks as the harbour."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "extra-50"))
import look
