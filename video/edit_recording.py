"""Cut actual studio recordings into short, close-up hero films.

Run after record_hero.mjs: python video/edit_recording.py
"""
from pathlib import Path
import subprocess
import imageio_ffmpeg

ROOT = Path(__file__).resolve().parent
RAW = ROOT / "raw"
OUT = ROOT.parent / "frontend" / "media"
OUT.mkdir(exist_ok=True)
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()


def run(*args):
    subprocess.run([FFMPEG, "-hide_banner", "-loglevel", "error", "-y", *map(str, args)], check=True)


def edit(name, shots, width, height, poster_time):
    source = RAW / f"{name}.webm"
    suffix = "-mobile" if name == "mobile" else ""
    target = OUT / f"launchbill-hero{suffix}.mp4"
    temporary = RAW / f"{name}-edited.mp4"
    filters = []
    duration = 0
    for i, (start, length, speed, crop) in enumerate(shots):
        duration += length / speed
        x, y, w, h = crop
        filters.append(
            f"[0:v]trim=start={start}:duration={length},"
            f"setpts=(PTS-STARTPTS)/{speed},"
            f"crop={w}:{h}:{x}:{y},"
            f"scale={width}:{height}:flags=lanczos,fps=24,"
            f"setsar=1[v{i}]"
        )
    inputs = "".join(f"[v{i}]" for i in range(len(shots)))
    filters.append(
        f"{inputs}concat=n={len(shots)}:v=1:a=0,"
        f"fade=t=in:st=0:d=0.18,fade=t=out:st={duration - .35:.3f}:d=0.35,"
        "format=yuv420p[out]"
    )
    run("-i", source, "-filter_complex", ";".join(filters), "-map", "[out]", "-an",
        "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-movflags", "+faststart", temporary)
    temporary.replace(target)
    poster = OUT / f"launchbill-hero{suffix}-poster.jpg"
    run("-ss", poster_time, "-i", target, "-frames:v", 1, "-q:v", 2, poster)
    print(target, target.stat().st_size, "bytes;", round(duration, 1), "seconds")
    print(poster, poster.stat().st_size, "bytes")


if __name__ == "__main__":
    edit("desktop", [
        # Keep the entire browser-rendered studio in frame: no digital zoom.
        (3.0, 5.5, 1.4, (0, 0, 1600, 900)),
        (9.5, 8.0, 1.7, (0, 0, 1600, 900)),
        (19.3, 1.9, 1.3, (0, 0, 1600, 900)),
    ], 1600, 900, 6.0)
    edit("mobile", [
        (1.0, 4.8, 1.3, (0, 0, 390, 500)),
        (7.3, 4.1, 1.2, (0, 0, 390, 500)),
        (12.1, 1.9, 1.0, (0, 0, 390, 500)),
    ], 390, 500, 5.7)
