"""Descarga referencias públicas y construye Nova Pagos desde el código local."""

import argparse
import os
from pathlib import Path
import subprocess
import sys
import time
from tempfile import TemporaryDirectory

MOVIL = Path(__file__).resolve().parent
REFERENCIAS = MOVIL / ".herramientas" / "referencias"
REPOS = {
    "Arkano1104/YapeListener": "53ef48a33cb6868ee20b5fdfa7dc09d27202fe47",
    "EijunnN/yape-sonido": "0b37e5d57f57d07faf1c00eef4128ca281fd0f81",
}


def descargar():
    """Fija cada revisión y conserva cualquier cambio local en descargas previas."""
    REFERENCIAS.mkdir(parents=True, exist_ok=True)
    for repo, revision in REPOS.items():
        destino = REFERENCIAS / repo.split("/")[1]
        url = f"https://github.com/{repo}.git"

        def git(carpeta, *args):
            return subprocess.run(
                ["git", "-c", "credential.helper=", *args],
                cwd=carpeta,
                env={**os.environ, "GIT_TERMINAL_PROMPT": "0"},
                check=True,
                stdout=subprocess.PIPE,
                text=True,
            ).stdout.strip()

        def comprobar(carpeta):
            if not (carpeta / ".git").is_dir() or git(carpeta, "rev-parse", "HEAD") != revision:
                raise ValueError(f"Revisión inesperada en {carpeta}. Se conserva intacta.")

        if destino.exists():
            comprobar(destino)
        else:
            print(f"Descargando {url}", flush=True)
            with TemporaryDirectory(dir=REFERENCIAS) as tmp:
                fuente = Path(tmp) / "fuente"
                fuente.mkdir()
                git(fuente, "init", "-q")
                git(fuente, "remote", "add", "origin", url)
                git(fuente, "fetch", "-q", "--no-tags", "--depth=1", "origin", revision)
                git(fuente, "checkout", "-q", "--detach", revision)
                comprobar(fuente)
                # Windows puede retener el directorio brevemente tras el checkout.
                for intento in range(6):
                    try:
                        fuente.rename(destino)
                        break
                    except PermissionError:
                        if intento == 5:
                            raise
                        time.sleep(0.25 * (intento + 1))
        print(f"{destino} @ {revision[:12]}")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument(
        "accion", nargs="?", default="todo",
        choices=("todo", "referencias", "compilar", "probar"),
        help="Por defecto descarga las referencias, prueba el lector y genera la APK",
    )
    accion = cli.parse_args().accion
    if accion in ("todo", "referencias"):
        descargar()
    if accion in ("todo", "compilar"):
        subprocess.run(["node", "compilar.mjs"], cwd=MOVIL, check=True)
    if accion == "probar":
        subprocess.run(["node", "compilar.mjs", "--probar"], cwd=MOVIL, check=True)
        subprocess.run(
            ["node", "--test", "test/store.test.mjs"], cwd=MOVIL.parent, check=True
        )


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, subprocess.CalledProcessError) as exc:
        sys.exit(f"No se pudo completar la operación. {exc}")
