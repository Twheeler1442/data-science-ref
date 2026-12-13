"""Check the copy of the guide served to readers against the current checkout."""
from concurrent.futures import ThreadPoolExecutor
from os import environ
from pathlib import Path
from urllib.parse import urljoin
from urllib.request import urlopen


ROOT = Path(__file__).resolve().parents[1]
BASE = environ.get("GUIDE_URL", "https://twheeler1442.github.io/data-science-ref/").rstrip("/") + "/"


def check(name):
    expected = (ROOT / (name or "index.html")).read_bytes()
    try:
        with urlopen(urljoin(BASE, name), timeout=30) as response:
            actual = response.read()
    except OSError as error:
        return f"{name or '/'} failed to load ({error})"
    if not actual or actual != expected:
        return f"{name or '/'} differs (received {len(actual)} bytes, expected {len(expected)})"


def main():
    # The README links to the root. Caches can serve a different response for index.html.
    paths = ["", "index.html"]
    for pattern in ("*.js", "*.css", "studio/*.js", "studio/*.css", "data/*.json", "vendor/*.js"):
        paths.extend(p.relative_to(ROOT).as_posix() for p in sorted(ROOT.glob(pattern)))
    with ThreadPoolExecutor(max_workers=5) as workers:
        failures = [error for error in workers.map(check, paths) if error]
    if failures:
        raise SystemExit("\n".join(failures))
    print(f"All {len(paths)} responses match the checkout at {BASE}")


if __name__ == "__main__":
    main()
