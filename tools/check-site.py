#!/usr/bin/env python3
"""check-site.py — semakan statik laman KAFAI As-Syariff Telok Datok.

Guna: python tools/check-site.py

Semakan:
  1. Semua fail HTML/JSON/CSS/JS boleh dibaca sebagai UTF-8.
  2. JSON sah dan rujukan dalam search-index/sitemap wujud.
  3. Pautan, imej, skrip, stylesheet dan anchor dalaman wujud.
  4. Setiap halaman mempunyai lang, charset, viewport, title, description
     dan meta robots. Semasa draf (`data/site.json` status bukan "rasmi"),
     semua halaman awam mesti `noindex` dan mempunyai `.draft-banner`.
     Selepas laman rasmi, banner draf tidak diperlukan dan halaman `noindex`
     dilaporkan sebagai amaran supaya boleh disemak.
  5. Tiada id berganda, tiada pautan akar mutlak yang memecahkan GitHub Pages.
  6. Tiada rujukan kepada pangkalan data peribadi, nombor kad pengenalan
     atau kunci data murid dalam fail awam.
  7. Tiada sisa jenama/kandungan PERKIM dalam fail awam.
"""

from __future__ import annotations

import json
import re
import sys
from datetime import date
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent.parent
PROGRAM_DIR = ROOT / "program"
PUBLIC_PAGES = [ROOT / "index.html"] + sorted((ROOT / "pages").glob("*.html"))
INTERNAL_PAGES = sorted((ROOT / "dev").glob("*.html"))
ALL_PAGES = PUBLIC_PAGES + INTERNAL_PAGES

errors: list[str] = []
warnings: list[str] = []
checked_refs = 0
checked_json = 0


class Document(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.lang: str | None = None
        self.ids: list[str] = []
        self.refs: list[tuple[str, str]] = []
        self.meta: dict[str, str] = {}
        self.title = ""
        self._in_title = False
        self.has_draft_banner = False
        self.images_without_alt: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = {key: (value or "") for key, value in attrs}
        if tag == "html":
            self.lang = values.get("lang")
        if values.get("id"):
            self.ids.append(values["id"])
        if "draft-banner" in values.get("class", "").split():
            self.has_draft_banner = True

        if tag in {"a", "link"} and values.get("href"):
            self.refs.append(("href", values["href"]))
        if tag in {"script", "img", "source", "iframe", "video", "audio"} and values.get("src"):
            self.refs.append(("src", values["src"]))
        if tag == "img" and "alt" not in values:
            self.images_without_alt.append(values.get("src", "(tiada src)"))

        if tag == "meta":
            name = values.get("name", "").lower()
            if name:
                self.meta[name] = values.get("content", "")

        if tag == "title":
            self._in_title = True

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self.handle_starttag(tag, attrs)

    def handle_endtag(self, tag: str) -> None:
        if tag == "title":
            self._in_title = False

    def handle_data(self, data: str) -> None:
        if self._in_title:
            self.title += data


def rel(path: Path) -> str:
    try:
        return str(path.relative_to(ROOT)).replace("\\", "/")
    except ValueError:
        return str(path)


def read_text(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8")
    except UnicodeDecodeError as exc:
        errors.append(f"{rel(path)}: bukan UTF-8 yang sah ({exc})")
        return ""


def parse_html(path: Path, text: str) -> Document:
    doc = Document()
    try:
        doc.feed(text)
    except Exception as exc:  # noqa: BLE001 - laporkan dan teruskan
        errors.append(f"{rel(path)}: HTML tidak dapat dihuraikan ({exc})")
    return doc


def is_external(value: str) -> bool:
    value = value.strip()
    return (
        not value
        or value.startswith(("#", "//"))
        or value.startswith(("mailto:", "tel:", "javascript:", "data:", "blob:"))
        or bool(urlsplit(value).scheme)
    )


def resolve_local(source: Path, value: str) -> tuple[Path | None, str, bool]:
    """Pulangkan (fail sasaran, fragmen, ialah_akar_mutlak)."""
    raw = value.strip()
    if is_external(raw):
        return None, "", False
    split = urlsplit(raw)
    raw_path = unquote(split.path)
    root_absolute = raw_path.startswith("/")
    if not raw_path:
        return source, unquote(split.fragment), False
    target = Path(raw_path.lstrip("/")) if root_absolute else source.parent / raw_path
    target = target.resolve()
    if target.is_dir():
        target = target / "index.html"
    return target, unquote(split.fragment), root_absolute


def check_reference(source: Path, value: str, docs: dict[Path, Document]) -> None:
    global checked_refs
    if is_external(value):
        return
    checked_refs += 1
    target, fragment, root_absolute = resolve_local(source, value)
    if root_absolute:
        errors.append(f"{rel(source)}: pautan akar mutlak tidak sesuai untuk GitHub Pages: {value}")
    if target is None:
        return
    if not target.exists():
        errors.append(f"{rel(source)}: sasaran tidak wujud: {value}")
        return
    if fragment and target.suffix.lower() == ".html":
        target_doc = docs.get(target)
        if target_doc and fragment not in target_doc.ids:
            errors.append(f"{rel(source)}: anchor #{fragment} tiada dalam {rel(target)}")


def status_laman() -> str:
    """Status laman daripada data/site.json ('rasmi' bermaksud sudah diterbitkan)."""
    path = ROOT / "data" / "site.json"
    if not path.exists():
        return "draf"
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return "draf"
    return str(data.get("status", "draf")).strip().lower()


def check_html_pages(docs: dict[Path, Document]) -> None:
    laman_rasmi = status_laman() == "rasmi"
    for path in ALL_PAGES:
        text = read_text(path)
        doc = docs[path]
        robots = doc.meta.get("robots", "").lower()

        if doc.lang != "ms":
            errors.append(f"{rel(path)}: atribut html lang mesti 'ms'")
        if not doc.title.strip():
            errors.append(f"{rel(path)}: elemen <title> kosong")
        if not doc.meta.get("description", "").strip():
            errors.append(f"{rel(path)}: meta description kosong")
        if "viewport" not in doc.meta:
            errors.append(f"{rel(path)}: meta viewport tiada")
        if path in PUBLIC_PAGES and laman_rasmi:
            if "noindex" in robots:
                warnings.append(f"{rel(path)}: noindex pada laman rasmi")
            elif "index" not in robots:
                errors.append(f"{rel(path)}: meta robots tiada index/noindex")
            if doc.has_draft_banner:
                warnings.append(f"{rel(path)}: .draft-banner masih ada pada laman rasmi")
        else:
            if "noindex" not in robots:
                errors.append(f"{rel(path)}: meta robots mesti mengandungi noindex semasa draf")
            if path in PUBLIC_PAGES and not laman_rasmi and not doc.has_draft_banner:
                errors.append(f"{rel(path)}: .draft-banner tiada")
        if doc.images_without_alt:
            errors.append(f"{rel(path)}: img tanpa alt: {', '.join(doc.images_without_alt[:3])}")

        seen: set[str] = set()
        for item_id in doc.ids:
            if item_id in seen:
                errors.append(f"{rel(path)}: id berganda #{item_id}")
            seen.add(item_id)

        for _attr, value in doc.refs:
            check_reference(path, value, docs)


def check_css() -> None:
    for path in sorted((ROOT / "css").rglob("*.css")):
        text = read_text(path)
        for match in re.finditer(r"""@import\s+(?:url\()?["']([^"']+)["']""", text):
            value = match.group(1)
            target = (path.parent / value).resolve()
            if not target.exists():
                errors.append(f"{rel(path)}: @import tidak wujud: {value}")

        for match in re.finditer(r"""url\(\s*["']?([^"')\s]+)["']?\s*\)""", text):
            value = match.group(1)
            if value.startswith(("data:", "http://", "https://", "//", "#")):
                continue
            target = (path.parent / unquote(value)).resolve()
            if not target.exists():
                errors.append(f"{rel(path)}: aset url() tidak wujud: {value}")


IMPORT_RE = re.compile(
    r"""(?:import\s+(?:[^"'()]+?\s+from\s+)?|import\s*\(\s*)["']([^"']+)["']"""
)


def check_js() -> None:
    for path in sorted((ROOT / "js").rglob("*.js")) + sorted((ROOT / "dev").glob("*.js")):
        if "vendor" in path.parts:
            continue
        text = read_text(path)
        for match in IMPORT_RE.finditer(text):
            value = match.group(1)
            if not value.startswith("."):
                continue
            target = (path.parent / value).resolve()
            if not target.exists():
                errors.append(f"{rel(path)}: import tidak wujud: {value}")


def check_json() -> None:
    global checked_json
    json_files = sorted((ROOT / "data").glob("*.json"))
    json_files += sorted((ROOT / "web-api-module").rglob("*.json"))
    json_files += sorted(PROGRAM_DIR.rglob("*.json")) if PROGRAM_DIR.exists() else []
    parsed: dict[Path, object] = {}

    for path in json_files:
        text = read_text(path)
        if not text:
            continue
        try:
            parsed[path] = json.loads(text)
            checked_json += 1
        except json.JSONDecodeError as exc:
            errors.append(f"{rel(path)}: JSON tidak sah pada baris {exc.lineno}: {exc.msg}")

    search_path = ROOT / "data" / "search-index.json"
    if search_path in parsed and isinstance(parsed[search_path], list):
        for item in parsed[search_path]:
            url = item.get("url", "") if isinstance(item, dict) else ""
            if not url:
                errors.append("data/search-index.json: item tanpa url")
                continue
            target = (ROOT / url.lstrip("/")).resolve()
            if not target.exists():
                errors.append(f"data/search-index.json: url tidak wujud: {url}")

    sitemap_path = ROOT / "data" / "sitemap.json"
    if sitemap_path in parsed and isinstance(parsed[sitemap_path], dict):
        for item in parsed[sitemap_path].get("halaman", []):
            url = item.get("url", "") if isinstance(item, dict) else ""
            if not url:
                errors.append("data/sitemap.json: item tanpa url")
                continue
            target = (ROOT / url.lstrip("/")).resolve()
            if target.is_dir():
                target = target / "index.html"
            if not target.exists():
                errors.append(f"data/sitemap.json: url tidak wujud: {url}")

    check_programs(parsed)


ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
ISO_TIME_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
PROGRAM_SEMASA_STATUS = {"belum_mula", "aktif", "selesai"}
PROGRAM_SLOT_STATUS = {"dijadualkan", "semasa", "selesai", "ditunda"}
PROGRAM_LAPORAN_STATUS = {"belum", "draf", "disahkan"}
PROGRAM_FIELDS = (
    ("tajuk", "tajuk"),
    ("kategori", "kategori"),
    ("ringkas", "ringkas"),
    ("masa", "masa"),
    ("lokasi", "lokasi"),
    ("tarikh_mula", "tarikh"),
    ("tarikh_tamat", "tarikh_tamat"),
    ("masa_mula", "masa_mula"),
)


def valid_iso_date(value: object) -> bool:
    if not isinstance(value, str) or not ISO_DATE_RE.fullmatch(value):
        return False
    try:
        date.fromisoformat(value)
    except ValueError:
        return False
    return True


def valid_iso_time(value: object) -> bool:
    return isinstance(value, str) and bool(ISO_TIME_RE.fullmatch(value))


def check_program_image(source: str, image: object) -> None:
    if not isinstance(image, dict):
        errors.append(f"{source}: gambar mesti objek {{src, alt}}")
        return
    alt = image.get("alt")
    if not isinstance(alt, str) or not alt.strip():
        errors.append(f"{source}: gambar tanpa alt: {image.get('src')!r}")
    src = image.get("src")
    if not isinstance(src, str) or not src.strip():
        errors.append(f"{source}: gambar tanpa src")
        return
    value = src.strip()
    if value.startswith(("http://", "https://", "//")):
        return
    laluan = value.replace("\\", "/")
    if laluan.startswith("/") or ".." in laluan.split("/") or re.match(r"^[a-z][a-z0-9+.-]*:", laluan, re.I):
        errors.append(f"{source}: laluan gambar mesti relatif kepada akar laman: {value}")
        return
    if not (ROOT / laluan).resolve().exists():
        errors.append(f"{source}: gambar tidak wujud: {value}")


def check_programs(parsed: dict[Path, object]) -> None:
    """Sahkan folder program/** dan kongruensinya dengan data/aktiviti.json."""
    if not PROGRAM_DIR.exists():
        return

    templat = PROGRAM_DIR / "_templat"
    if templat.is_dir():
        for name in ("program.json", "semasa.json", "laporan.json"):
            if not (templat / name).exists():
                errors.append(f"program/_templat/{name}: templat tidak wujud")

    aktiviti = parsed.get(ROOT / "data" / "aktiviti.json")
    entries = [e for e in aktiviti if isinstance(e, dict)] if isinstance(aktiviti, list) else []
    by_slug = {e["slug"]: e for e in entries if isinstance(e.get("slug"), str) and e["slug"]}

    for slug, entry in by_slug.items():
        folder = entry.get("folder")
        if folder is None:
            continue
        if not isinstance(folder, str) or not re.fullmatch(r"[a-z0-9][a-z0-9-]*", folder):
            errors.append(f"data/aktiviti.json: medan folder tidak sah bagi '{slug}': {folder!r}")
            continue
        if not (PROGRAM_DIR / folder / "program.json").exists():
            errors.append(f"data/aktiviti.json: folder program/{folder} tiada program.json")
        if folder != slug:
            errors.append(f"data/aktiviti.json: folder '{folder}' mesti sama dengan slug '{slug}'")
        if entry.get("anyflipQr") is not None:
            check_program_image(f"data/aktiviti.json ({slug})", entry["anyflipQr"])
        if entry.get("masa_mula") not in (None, "") and not valid_iso_time(entry.get("masa_mula")):
            errors.append(
                f"data/aktiviti.json ({slug}): 'masa_mula' mesti masa HH:mm yang sah: {entry.get('masa_mula')!r}"
            )

    for folder in sorted(p for p in PROGRAM_DIR.iterdir() if p.is_dir()):
        if folder.name.startswith(("_", ".")):
            continue
        slug = folder.name
        base = f"program/{slug}"
        files: dict[str, dict] = {}
        for name in ("program.json", "semasa.json", "laporan.json"):
            path = folder / name
            if not path.exists():
                errors.append(f"{base}/{name}: fail tidak wujud")
                continue
            data = parsed.get(path)
            if isinstance(data, dict):
                files[name] = data
            elif path in parsed:
                errors.append(f"{base}/{name}: kandungan mesti objek JSON")

        if slug not in by_slug:
            errors.append(f"{base}: tiada entri sepadan dalam data/aktiviti.json (slug: {slug})")

        program = files.get("program.json")
        if program is not None:
            if program.get("slug") != slug:
                errors.append(f"{base}/program.json: slug mesti '{slug}'")
            for field in ("tajuk", "ringkas", "kategori", "tarikh_mula"):
                if not isinstance(program.get(field), str) or not program.get(field, "").strip():
                    errors.append(f"{base}/program.json: medan '{field}' wajib diisi")
            for field in ("tarikh_mula", "tarikh_tamat", "dikemaskini"):
                value = program.get(field)
                if value not in (None, "") and not valid_iso_date(value):
                    errors.append(f"{base}/program.json: '{field}' mesti tarikh YYYY-MM-DD yang sah: {value!r}")
            if program.get("masa_mula") not in (None, "") and not valid_iso_time(program.get("masa_mula")):
                errors.append(
                    f"{base}/program.json: 'masa_mula' mesti masa HH:mm yang sah: {program.get('masa_mula')!r}"
                )
            mula = program.get("tarikh_mula")
            tamat = program.get("tarikh_tamat")
            if valid_iso_date(mula) and tamat not in (None, ""):
                if not valid_iso_date(tamat) or tamat < mula:
                    errors.append(f"{base}/program.json: tarikh_tamat mesti sama atau selepas tarikh_mula")
            gambar = program.get("gambar")
            if gambar is not None:
                if not isinstance(gambar, list):
                    errors.append(f"{base}/program.json: 'gambar' mesti senarai")
                else:
                    for img in gambar:
                        check_program_image(f"{base}/program.json", img)
            tentatif = program.get("tentatif")
            if tentatif is not None:
                if not isinstance(tentatif, list):
                    errors.append(f"{base}/program.json: 'tentatif' mesti senarai")
                else:
                    for day in tentatif:
                        if not isinstance(day, dict) or not isinstance(day.get("item"), list):
                            errors.append(f"{base}/program.json: setiap hari tentatif mesti ada senarai 'item'")
            entry = by_slug.get(slug)
            if entry is not None:
                for pfield, efield in PROGRAM_FIELDS:
                    pv = program.get(pfield)
                    ev = entry.get(efield)
                    if isinstance(pv, str) and pv.strip() and isinstance(ev, str) and pv.strip() != ev.strip():
                        errors.append(
                            f"{base}/program.json: '{pfield}' tidak sepadan dengan data/aktiviti.json '{efield}'"
                        )
                if entry.get("folder") != slug:
                    errors.append(f"data/aktiviti.json: entri '{slug}' mesti mempunyai folder '{slug}'")

        semasa = files.get("semasa.json")
        if semasa is not None:
            if "status" in semasa and semasa["status"] not in PROGRAM_SEMASA_STATUS:
                errors.append(f"{base}/semasa.json: status tidak sah: {semasa['status']!r}")
            if semasa.get("dikemaskini") not in (None, "") and not valid_iso_date(semasa.get("dikemaskini")):
                errors.append(f"{base}/semasa.json: 'dikemaskini' mesti tarikh YYYY-MM-DD yang sah")
            kemas_kini = semasa.get("kemas_kini")
            if kemas_kini is not None:
                if not isinstance(kemas_kini, list):
                    errors.append(f"{base}/semasa.json: 'kemas_kini' mesti senarai")
                else:
                    for update in kemas_kini:
                        if not isinstance(update, dict) or not isinstance(update.get("tajuk"), str) or not update["tajuk"].strip():
                            errors.append(f"{base}/semasa.json: setiap kemas_kini mesti ada 'tajuk'")
            slot = semasa.get("slot")
            if slot is not None:
                if not isinstance(slot, list):
                    errors.append(f"{base}/semasa.json: 'slot' mesti senarai")
                else:
                    for item in slot:
                        if not isinstance(item, dict) or not isinstance(item.get("no"), int):
                            errors.append(f"{base}/semasa.json: setiap slot mesti ada nombor 'no'")
                            continue
                        if item.get("status") not in PROGRAM_SLOT_STATUS:
                            errors.append(
                                f"{base}/semasa.json: status slot {item.get('no')} tidak sah: {item.get('status')!r}"
                            )

        laporan = files.get("laporan.json")
        if laporan is not None:
            if laporan.get("status") not in PROGRAM_LAPORAN_STATUS:
                errors.append(f"{base}/laporan.json: status tidak sah: {laporan.get('status')!r}")
            if laporan.get("dikemaskini") not in (None, "") and not valid_iso_date(laporan.get("dikemaskini")):
                errors.append(f"{base}/laporan.json: 'dikemaskini' mesti tarikh YYYY-MM-DD yang sah")
            for key in ("laporan", "dokumentasi", "rumusan"):
                if key in laporan and not isinstance(laporan[key], dict):
                    errors.append(f"{base}/laporan.json: '{key}' mesti objek")
            for key in ("kelebihan", "penambahbaikan", "tindakan_susulan"):
                if key in laporan and not isinstance(laporan[key], list):
                    errors.append(f"{base}/laporan.json: '{key}' mesti senarai")
            lap = laporan.get("laporan") if isinstance(laporan.get("laporan"), dict) else {}
            for key in ("metrik", "hasil", "dapatan"):
                if key in lap and not isinstance(lap[key], list):
                    errors.append(f"{base}/laporan.json: laporan.{key} mesti senarai")
                if key == "metrik" and isinstance(lap.get(key), list):
                    for metric in lap[key]:
                        if not isinstance(metric, dict):
                            errors.append(f"{base}/laporan.json: metrik mesti objek {{label, nilai}}")
            dok = laporan.get("dokumentasi") if isinstance(laporan.get("dokumentasi"), dict) else {}
            if "gambar" in dok:
                if not isinstance(dok["gambar"], list):
                    errors.append(f"{base}/laporan.json: dokumentasi.gambar mesti senarai")
                else:
                    for img in dok["gambar"]:
                        check_program_image(f"{base}/laporan.json", img)
            rum = laporan.get("rumusan") if isinstance(laporan.get("rumusan"), dict) else {}
            if "perenggan" in rum and not isinstance(rum["perenggan"], list):
                errors.append(f"{base}/laporan.json: rumusan.perenggan mesti senarai")
            if "petikan" in rum and not isinstance(rum["petikan"], dict):
                errors.append(f"{base}/laporan.json: rumusan.petikan mesti objek")


PRIVATE_REF_RE = re.compile(r"kafa[-_]db", re.IGNORECASE)
IC_RE = re.compile(r"\b\d{6}-\d{2}-\d{4}\b")
STUDENT_KEY_RE = re.compile(
    r'"(namaMurid|noKp|nokp|markah|kehadiran|disiplin)"\s*:', re.IGNORECASE
)
PERKIM_RE = re.compile(r"PERKIM", re.IGNORECASE)


def scan_public_text() -> None:
    files: list[Path] = []
    files += PUBLIC_PAGES
    files += INTERNAL_PAGES
    files += sorted((ROOT / "data").glob("*.json"))
    files += sorted((ROOT / "program").rglob("*.json"))
    files += sorted((ROOT / "program").rglob("*.md"))
    files += [p for p in sorted((ROOT / "js").rglob("*.js")) if "vendor" not in p.parts]
    files += sorted((ROOT / "dev").glob("*.js"))
    files += sorted((ROOT / "css").rglob("*.css"))
    files += [p for p in sorted((ROOT / "web-api-module").rglob("*")) if p.suffix in {".js", ".json", ".md"}]
    files = list(dict.fromkeys(files))

    for path in files:
        if not path.exists() or not path.is_file():
            continue
        text = read_text(path)
        if not text:
            continue
        for number, line in enumerate(text.splitlines(), 1):
            if PRIVATE_REF_RE.search(line) and path.name != "push.js":
                errors.append(f"{rel(path)}:{number}: rujukan pangkalan data peribadi")
            if IC_RE.search(line):
                errors.append(f"{rel(path)}:{number}: corak nombor kad pengenalan")
            if STUDENT_KEY_RE.search(line):
                errors.append(f"{rel(path)}:{number}: kunci data murid dikesan")
            if PERKIM_RE.search(line):
                errors.append(f"{rel(path)}:{number}: sisa jenama PERKIM")
            if "file://" in line:
                errors.append(f"{rel(path)}:{number}: rujukan file:// tidak dibenarkan")


PRIVATE_LOCAL_FILES = (
    ".env",
    "kafa-db.json",
    "status.txt",
    "semak-perkim.ps1",
    "Guru dan Murid terkini.txt",
)


def check_private_local_files() -> None:
    """Fail peribadi boleh wujud di PC, tetapi mesti diabaikan oleh Git."""
    gitignore_path = ROOT / ".gitignore"
    gitignore = read_text(gitignore_path) if gitignore_path.exists() else ""
    for name in PRIVATE_LOCAL_FILES:
        if (ROOT / name).exists() and name not in gitignore:
            errors.append(f"{name}: fail peribadi wujud tetapi tiada dalam .gitignore")


def main() -> int:
    docs: dict[Path, Document] = {}
    for path in ALL_PAGES:
        docs[path] = parse_html(path, read_text(path))

    check_html_pages(docs)
    check_css()
    check_js()
    check_json()
    scan_public_text()
    check_private_local_files()

    print("\n  Semakan laman KAFAI As-Syariff Telok Datok")
    print("  " + "-" * 48)
    print(f"  Halaman HTML : {len(ALL_PAGES)}")
    print(f"  Fail JSON    : {checked_json}")
    print(f"  Rujukan      : {checked_refs}")
    print(f"  Ralat        : {len(errors)}")
    print(f"  Amaran       : {len(warnings)}")

    if warnings:
        print("\n  Amaran:")
        for warning in warnings[:20]:
            print(f"   - {warning}")

    if errors:
        print("\n  Ralat:")
        for error in errors[:40]:
            print(f"   x {error}")
        if len(errors) > 40:
            print(f"   ... dan {len(errors) - 40} lagi")
        print("")
        return 1

    print("\n  Lulus: tiada ralat.\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
