"""Tests for the additive corpus-v2 batch pipeline (synthetic, clearly labelled)."""

from __future__ import annotations

import pandas as pd

from voxitech.batch.build import _doc_type_group, _theme_family, sentence_units
from voxitech.batch.discovery import date_from_url, is_within_window, normalize_url
from voxitech.batch.parse import parse_html

GROUPS = {
    "presidential_action": {"types": ["executive_order", "proclamation"]},
    "fact_sheet": {"types": ["fact_sheet"]},
}
FAMILIES = {
    "body_gender": {"themes": ["genero_y_sexo", "cuerpo_y_reproduccion"]},
    "family_childhood": {"themes": ["familia_y_parentalidad"]},
}


def test_normalize_url_strips_query_and_trailing_slash() -> None:
    assert (
        normalize_url("https://www.whitehouse.gov/releases/2025/01/x/?utm=1#frag")
        == "https://www.whitehouse.gov/releases/2025/01/x/"
    )


def test_date_from_url_and_window() -> None:
    url = "https://www.whitehouse.gov/releases/2026/03/womens-history-month-2026/"
    assert date_from_url(url) == "2026-03-01"
    assert is_within_window("2025-01-01", "2025-01-20", "2026-11-30")
    assert not is_within_window("2024-12-01", "2025-01-20", "2026-11-30")
    assert is_within_window(None, "2025-01-20", "2026-11-30")


def test_sentence_units_do_not_split_sentences() -> None:
    sentence = "This is a synthetic test sentence with exactly ten words in it."
    text = " ".join([sentence] * 30)
    units = sentence_units(text, min_words=80, max_words=200)
    assert len(units) >= 2
    for unit in units:
        assert len(unit.split()) <= 220
        assert unit.count(".") >= 1


def test_sentence_units_short_text_is_one_unit() -> None:
    units = sentence_units("One short sentence. Another short sentence.", min_words=120, max_words=220)
    assert units == ["One short sentence. Another short sentence."]


def test_doc_type_group_and_theme_family() -> None:
    assert _doc_type_group("executive_order", GROUPS) == "presidential_action"
    assert _doc_type_group("unknown", GROUPS) == "other"
    assert _theme_family("genero_y_sexo", FAMILIES) == "body_gender"
    assert _theme_family("familia_y_parentalidad", FAMILIES) == "family_childhood"


def test_parse_html_extracts_main_text_and_metadata() -> None:
    html = """
    <html>
      <head>
        <title>Synthetic proclamation – The White House</title>
        <meta property="article:published_time" content="2025-03-06T22:19:58+00:00" />
      </head>
      <body>
        <nav>Menu that must disappear</nav>
        <main>
          <h1>Synthetic proclamation</h1>
          <time datetime="2025-03-06T17:19:58-05:00">March 6, 2025</time>
          <p>By the President of the United States of America.</p>
          <p>This is a synthetic paragraph used only by the test suite.</p>
          <p>DONALD J. TRUMP</p>
        </main>
        <footer>Footer that must disappear</footer>
      </body>
    </html>
    """
    parsed = parse_html(html, "presidential-actions")
    assert parsed.title == "Synthetic proclamation"
    assert parsed.date == "2025-03-06"
    assert parsed.document_type == "proclamation"
    assert parsed.attribution_type == "signed_document"
    assert parsed.speaker == "Donald J. Trump"
    assert "Menu that must disappear" not in parsed.clean_text
    assert "Footer that must disappear" not in parsed.clean_text
    assert "synthetic paragraph" in parsed.clean_text


def test_parse_html_marks_institutional_text() -> None:
    html = "<html><body><main><h1>Fact Sheet: Example</h1><p>Text.</p></main></body></html>"
    parsed = parse_html(html, "fact-sheets", "2025-04-01")
    assert parsed.document_type == "fact_sheet"
    assert parsed.attribution_type == "institutional_statement"
    assert parsed.speaker == "The White House"


def test_synthetic_theme_table_shape() -> None:
    """A tiny, clearly synthetic table used only to document the expected schema."""
    frame = pd.DataFrame(
        {
            "theme": ["genero_y_sexo"],
            "mentions_total": [3],
            "units_present": [2],
        }
    )
    assert list(frame.columns) == ["theme", "mentions_total", "units_present"]
