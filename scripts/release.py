#!/usr/bin/env python3
"""Construye y empaqueta el proyecto activo para respaldo, sin copias vecinas."""
import hashlib
from pathlib import Path
import sys
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import make

ROOT_FILES = [
    ".gitignore", ".gitattributes", "LICENSE", "README.md", "package.json",
    "requirements.txt", "requirements-test.txt", "requirements-audio.txt",
    "art.py", "font.py", "font_extra.py", "make.py", "template.html",
]
SOURCE_DIRS = ["src", "docs", "test", "scripts", "assets", "art", ".github"]
ALLOWED_SUFFIXES = {".py", ".js", ".mjs", ".md", ".txt", ".html", ".toml", ".png", ".json", ".wav", ".ogg", ".mp3", ".mid", ".sf2", ".sf3", ".zip", ".yml", ".yaml", ".ttf", ".otf"}
ALLOWED_FILENAMES = {"LICENSE"}


def release(dest: Path) -> None:
    if dest == ROOT or ROOT in dest.parents:
        raise SystemExit("Elige una carpeta de salida fuera del proyecto.")
    dest.mkdir(parents=True, exist_ok=True)
    make.main()  # Validar que el árbol fuente aún construye antes de empaquetarlo.
    project = dest / f"voyager-{make.VERSION}-github.zip"

    paths = {ROOT / name for name in ROOT_FILES if (ROOT / name).is_file()}
    for name in SOURCE_DIRS:
        base = ROOT / name
        if not base.exists():
            continue
        for p in base.rglob("*"):
            if (p.is_file() and not p.is_symlink()
                    and not any((part.startswith(".") and part != ".github") or part == "__pycache__" for part in p.relative_to(ROOT).parts)
                    and (p.suffix.lower() in ALLOWED_SUFFIXES or p.name in ALLOWED_FILENAMES)):
                paths.add(p)

    with ZipFile(project, "w") as z:
        for p in sorted(paths):
            name = "voyager/" + p.relative_to(ROOT).as_posix()
            info = ZipInfo(name, (2026, 12, 16, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            z.writestr(info, p.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(project) as z:
        assert z.testzip() is None
        names = set(z.namelist())
        assert "voyager/LICENSE" in names
        assert "voyager/docs/ROADMAP.md" in names
        assert "voyager/assets/audio/manifest.json" in names
        assert "voyager/assets/audio/music-manifest.json" in names
        assert "voyager/assets/audio/runtime/music/voyager-gm.sf3" in names
        assert "voyager/assets/audio/runtime/music/intro.mid" in names
        assert "voyager/assets/audio/vendor/spessasynth/LICENSE" in names
        assert not ({"voyager/index.html", "voyager/icon.png", "voyager/voyager.xdc"} & names)
    print(f"{hashlib.sha256(project.read_bytes()).hexdigest()}  {project.name}  ({project.stat().st_size} bytes)")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Uso: python3 scripts/release.py CARPETA_DE_SALIDA")
    release(Path(sys.argv[1]).resolve())
