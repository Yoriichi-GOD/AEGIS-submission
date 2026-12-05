"""Offline integrity check for local links in README.md and docs/*.md.

External URLs are not fetched. Archival links are separately inventoried in
ARCHIVE_LINKS.json after verification against the original public Git tree.
"""
from __future__ import annotations
import argparse
import json
from pathlib import Path
import re
from urllib.parse import unquote, urlsplit

INLINE = re.compile(r'!?\[[^\]\n]*\]\(\s*(<[^>\n]+>|[^\s)]+)(?:\s+[^\n]*?)?\)')
REFERENCE = re.compile(r'^ {0,3}\[[^\]\n]+\]:\s*(<[^>\n]+>|\S+)', re.MULTILINE)
HTML = re.compile(r'\b(?:href|src)\s*=\s*["\']([^"\']+)["\']', re.IGNORECASE)


def without_fenced_code(text: str) -> str:
    """Blank fenced examples while preserving offsets and line numbers."""
    output = []
    fence = None
    for line in text.splitlines(keepends=True):
        marker = re.match(r'^ {0,3}(`{3,}|~{3,})', line)
        if fence is None and marker:
            fence = marker.group(1)
            output.append(''.join('\n' if c == '\n' else ' ' for c in line))
        elif fence is not None:
            output.append(''.join('\n' if c == '\n' else ' ' for c in line))
            if marker and marker.group(1)[0] == fence[0] and len(marker.group(1)) >= len(fence):
                fence = None
        else:
            output.append(line)
    return ''.join(output)


def targets(text: str):
    content = without_fenced_code(text)
    for pattern in (INLINE, REFERENCE, HTML):
        for match in pattern.finditer(content):
            yield match.group(1).strip('<>'), content.count('\n', 0, match.start()) + 1


def check_document(document: Path, root: Path) -> list[dict]:
    root = root.resolve()
    problems = []
    for target, line in targets(document.read_text(encoding='utf-8-sig')):
        parsed = urlsplit(target)
        if not target or target.startswith(('#', '//')) or parsed.scheme:
            continue
        relative = unquote(parsed.path)
        path = (root / relative.lstrip('/') if relative.startswith('/') else document.parent / relative).resolve()
        reason = 'outside repository' if not path.is_relative_to(root) else 'missing local target' if not path.exists() else None
        if reason:
            problems.append({'document': document.relative_to(root).as_posix(), 'line': line, 'target': target, 'reason': reason})
    return problems


def check_tree(root: Path) -> dict:
    root = root.resolve()
    documents = [root / 'README.md', *sorted((root / 'docs').rglob('*.md'))]
    problems = [problem for document in documents for problem in check_document(document, root)]
    return {'schema_version': '1', 'scope': ['README.md', 'docs/**/*.md'], 'documents_checked': len(documents), 'broken_local_links': len(problems), 'problems': problems, 'external_urls_fetched': 0}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument('--json', action='store_true', help='print a machine-readable report')
    args = parser.parse_args()
    report = check_tree(args.root)
    if args.json:
        print(json.dumps(report, indent=2))
    else:
        for item in report['problems']:
            print(f"{item['document']}:{item['line']}: {item['reason']}: {item['target']}")
        print(f"Checked {report['documents_checked']} documents: {report['broken_local_links']} broken local links. External URLs were not fetched.")
    return 1 if report['broken_local_links'] else 0


if __name__ == '__main__':
    raise SystemExit(main())
