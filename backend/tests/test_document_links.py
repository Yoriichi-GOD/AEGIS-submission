"""Documentation integrity is part of the compact export's setup contract."""
import json
from pathlib import Path
import runpy

ROOT = Path(__file__).resolve().parents[2]
CHECKER = runpy.run_path(str(ROOT / 'scripts/check_markdown_links.py'))


def test_compact_readme_and_documentation_have_no_missing_local_links():
    result = CHECKER['check_tree'](ROOT)
    assert result['documents_checked'] > 10
    assert result['broken_local_links'] == 0, result['problems']
    assert result['external_urls_fetched'] == 0


def test_checker_detects_missing_inline_reference_and_html_targets(tmp_path):
    document = tmp_path / 'README.md'
    document.write_text('[inline](missing.md)\n[reference]: absent.json\n<img src="lost.png" />\n', encoding='utf-8')
    failures = CHECKER['check_document'](document, tmp_path)
    assert {item['target'] for item in failures} == {'missing.md', 'absent.json', 'lost.png'}
    assert {item['line'] for item in failures} == {1, 2, 3}


def test_checker_accepts_encoded_angle_paths_fragments_directories_and_external_urls(tmp_path):
    document = tmp_path / 'README.md'
    (tmp_path / 'with spaces.md').write_text('# Present\n', encoding='utf-8')
    (tmp_path / 'docs').mkdir()
    document.write_text('[encoded](with%20spaces.md#present)\n[angle](<with spaces.md>)\n[folder](docs)\n[heading](#local)\n[web](https://example.com/missing)\n<a href="mailto:review@example.com">Email</a>\n', encoding='utf-8')
    assert CHECKER['check_document'](document, tmp_path) == []


def test_checker_ignores_fenced_examples_and_rejects_paths_outside_repository(tmp_path):
    document = tmp_path / 'README.md'
    document.write_text('```md\n[example](not-a-file.md)\n```\n[escape](../outside.md)\n', encoding='utf-8')
    assert CHECKER['check_document'](document, tmp_path) == [{'document': 'README.md', 'line': 4, 'target': '../outside.md', 'reason': 'outside repository'}]


def test_all_archival_rewrites_are_pinned_and_present_in_their_documents():
    inventory = json.loads((ROOT / 'docs/ARCHIVE_LINKS.json').read_text(encoding='utf-8'))
    revision = inventory['archive_revision']
    assert len(revision) == 40 and inventory['baseline_broken_local_links'] == 52
    assert len(inventory['rewritten_links']) == 52
    for item in inventory['rewritten_links']:
        assert item['kind'] in {'blob', 'tree'}
        assert '..' not in Path(item['archive_path']).parts
        assert item['url'].startswith(f"https://github.com/{inventory['archive_repository']}/{item['kind']}/{revision}/")
        assert item['url'] in (ROOT / item['document']).read_text(encoding='utf-8')
