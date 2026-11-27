"""Privacy gate for sharing VERA (zip or git push): find the shareable files and prove none leak secrets or
personal data. Optionally build the zip, only when the scan is clean.

    python tools/share_check.py                      # scan only
    python tools/share_check.py --zip dist/VERA.zip  # scan, then zip the same file set

Shareable = every file git would commit (tracked + untracked, minus .gitignore): so never .env.local, .venv,
node_modules, .next, caches, QA screenshots or private/. Without git, a built-in exclude list is used instead.

Checks (prints file names and counts only, never the matched values):
  - API-key / token formats (Google, Groq, OpenAI/Anthropic, GitHub, Slack, JWT, private keys)
  - the exact secret values in web/.env.local, whatever their format
  - the git author's name, e-mail and handle, and the local account name (read at run time, never stored here)
  - any other e-mail address (except the allow-listed public ones) and private-LAN IP addresses
  - optional extra words that must not appear in the repo, one per line in private/blocked-terms.txt
    (kept outside the repo so the list itself is never published)
Exit code 1 if anything is found.
"""
from __future__ import annotations

import os
import re
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXCLUDE_DIRS = {".git", "node_modules", ".next", ".venv", "__pycache__", "dist", "shots", ".cache", "cache"}
EMAIL_OK = {"noreply@anthropic.com", "support@anthropic.com"}
EXCLUDE_DIRS.add("private")

PATTERNS = {
    "google key": r"AIza[0-9A-Za-z_\-]{30,}",
    "groq key": r"gsk_[0-9A-Za-z]{20,}",
    "openai/anthropic key": r"sk-(?:ant-)?[0-9A-Za-z_\-]{20,}",
    "github token": r"gh[pousr]_[0-9A-Za-z]{30,}",
    "slack token": r"xox[baprs]-[0-9A-Za-z\-]{10,}",
    "jwt": r"eyJ[0-9A-Za-z_\-]{10,}\.[0-9A-Za-z_\-]{10,}\.[0-9A-Za-z_\-]{10,}",
    "private key": r"-----BEGIN [A-Z ]*PRIVATE KEY",
    "key assignment": r"(?i)(?:api[_-]?key|secret|token)\s*[=:]\s*[\"']?[0-9A-Za-z_\-]{24,}",
    "private IP": r"(?<![0-9.])(?:192\.168|10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}(?![0-9])",
}


def git(*args: str) -> str:
    try:
        return subprocess.run(["git", "-C", str(ROOT), *args], capture_output=True, text=True, timeout=20).stdout
    except Exception:
        return ""


def shareable() -> list[Path]:
    out = git("ls-files", "--cached", "--others", "--exclude-standard", "-z")
    if out:
        files = [ROOT / p for p in out.split("\0") if p]
    else:  # no git: walk with a conservative exclude list
        files = []
        for dp, dns, fns in os.walk(ROOT):
            dns[:] = [d for d in dns if d not in EXCLUDE_DIRS]
            files += [Path(dp) / f for f in fns]
    keep = []
    for f in files:
        rel = f.relative_to(ROOT).as_posix()
        name = f.name
        if not f.is_file() or (name.startswith(".env") and name != ".env.example") or name.endswith(".log"):
            continue
        if any(part in EXCLUDE_DIRS for part in rel.split("/")[:-1]):
            continue
        keep.append(f)
    return sorted(keep)


def blocked_terms() -> dict[str, re.Pattern]:
    f = ROOT / "private" / "blocked-terms.txt"
    if not f.exists():
        return {}
    words = [w.strip() for w in f.read_text(encoding="utf-8").splitlines() if w.strip() and not w.startswith("#")]
    return {f"blocked word {i + 1}": re.compile(r"(?<![A-Za-z])" + re.escape(w) + r"(?![A-Za-z])", re.I) for i, w in enumerate(words)}


def personal_terms() -> dict[str, re.Pattern]:
    terms: dict[str, re.Pattern] = {}
    env = ROOT / "web" / ".env.local"
    if env.exists():
        for line in env.read_text(encoding="utf-8", errors="ignore").splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                k, v = line.split("=", 1)
                v = v.strip().strip("\"'")
                if len(v) >= 8:
                    terms[f"value of {k.strip()}"] = re.compile(re.escape(v))
    # Both scopes: the repo may commit as id+login@users.noreply.github.com while the global e-mail is personal.
    name = git("config", "user.name").strip()
    for scope in ("--global", "--local"):
        email = git("config", scope, "user.email").strip()
        if not email or email.endswith("@users.noreply.github.com"):
            continue
        terms[f"git e-mail ({scope[2:]})"] = re.compile(re.escape(email), re.I)
        handle = email.split("@")[0].split("+")[-1]
        if len(handle) >= 4:
            terms[f"git handle ({scope[2:]})"] = re.compile(re.escape(handle), re.I)
    for i, part in enumerate(sorted({p for p in [name, *name.split()] if len(p) >= 3}, key=len, reverse=True)):
        terms[f"git name part {i + 1}"] = re.compile(r"(?<![A-Za-z])" + re.escape(part) + r"(?![A-Za-z])", re.I)
    home = Path.home().name
    if len(home) >= 3:
        terms["local account name"] = re.compile(r"(?i)(?:users[\\/]+|home[\\/]+)" + re.escape(home))
    return terms


def main() -> int:
    repo_files = shareable()
    files = repo_files
    checks = {k: re.compile(v) for k, v in PATTERNS.items()} | personal_terms()
    blocked = blocked_terms()
    email_rx = re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}")
    hits: dict[str, list[str]] = {}
    for f in files:
        try:
            text = f.read_bytes().decode("utf-8", errors="ignore")
        except OSError:
            continue
        rel = f.relative_to(ROOT).as_posix()
        for label, rx in checks.items():
            if rx.search(text):
                hits.setdefault(label, []).append(rel)
        for label, rx in blocked.items():
            if rx.search(text):
                hits.setdefault(label, []).append(rel)
        others = {m.group(0).lower() for m in email_rx.finditer(text)} - EMAIL_OK
        others = {e for e in others if not e.endswith((".png", ".svg", ".jpg", ".webp", "@users.noreply.github.com")) and "example" not in e}
        if others:
            hits.setdefault("other e-mail address", []).append(rel)
    print(f"Scanned {len(files)} files.")
    for label in list(checks) + list(blocked) + ["other e-mail address"]:
        found = hits.get(label, [])
        print(f"  {'FOUND' if found else 'ok   '}  {label}" + (f": {', '.join(found[:6])}" + (" …" if len(found) > 6 else "") if found else ""))
    if hits:
        print("Not clean: fix the files above.")
        return 1
    print("Clean: no secrets or personal data in the shareable files.")
    if "--zip" in sys.argv:
        dest = Path(sys.argv[sys.argv.index("--zip") + 1]).resolve()
        dest.parent.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(dest, "w", zipfile.ZIP_DEFLATED) as z:
            for f in files:
                if f.resolve() != dest:
                    z.write(f, Path("VERA") / f.relative_to(ROOT))
        print(f"Wrote {dest} ({dest.stat().st_size / 1e6:.1f} MB, {len(files)} files).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
