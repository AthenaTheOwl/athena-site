"""The essay link check must catch a dead citation that still returns success."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

from check_essay_links import classify, essay_links  # noqa: E402

PDF = "https://example.org/filings/2026/complaint.pdf"


def test_pdf_link_answered_with_a_web_page_is_broken():
    verdict, reason = classify(PDF, 200, "text/html; charset=utf-8", PDF, "<html></html>")
    assert verdict == "broken"
    assert "web page" in reason


def test_redirect_to_a_not_found_page_is_broken_despite_success_status():
    verdict, _ = classify("https://example.org/report", 200, "text/html",
                          "https://example.org/not-found", "<title>Example</title>")
    assert verdict == "broken"


def test_error_title_is_broken_despite_success_status():
    verdict, reason = classify("https://example.org/report", 200, "text/html",
                               "https://example.org/report", "<title>Example - Page Not Found</title>")
    assert verdict == "broken"
    assert "Page Not Found" in reason


def test_real_pdf_and_real_page_pass():
    assert classify(PDF, 200, "application/pdf", PDF, "%PDF-1.7")[0] == "ok"
    assert classify("https://example.org/docs/errors", 200, "text/html",
                    "https://example.org/docs/errors", "<title>API errors - Docs</title>")[0] == "ok"


def test_missing_and_refused_are_told_apart():
    assert classify(PDF, 404, "text/html", PDF, "")[0] == "broken"
    assert classify(PDF, 0, "", PDF, "")[0] == "broken"
    assert classify(PDF, 403, "text/html", PDF, "")[0] == "unchecked"
    assert classify(PDF, 502, "text/html", PDF, "")[0] == "unchecked"


def test_links_are_collected_once_per_essay_without_fragments(tmp_path):
    (tmp_path / "a.mdx").write_text(
        "See [the order](https://example.org/order.pdf#page=2) and "
        "[again](https://example.org/order.pdf#page=3).\n"
        '<a href="https://example.org/page">page</a>\n', encoding="utf-8")
    assert essay_links(tmp_path) == {
        "https://example.org/order.pdf": ["a.mdx"],
        "https://example.org/page": ["a.mdx"],
    }
