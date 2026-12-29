"""Records the narrator: every line in src/content/narration.json becomes src/audio/voice/<id>.mp3.

Only needed after changing a line. The game itself ships the finished files.
Voice: Kokoro-82M (Apache 2.0), "af_heart". Needs `pip install kokoro-onnx`, ffmpeg, and the two
model files from the kokoro-onnx releases page (kokoro-v1.0.onnx, voices-v1.0.bin) in one folder.

    python scripts/voice.py <model folder> [line id ...]
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from kokoro_onnx import Kokoro

VOICE, SPEED = 'af_heart', 0.96
LOUD = 0.1  # typical loudness of the spoken parts
PEAK = 0.84
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'src/audio/voice'


def polish(x: np.ndarray, rate: int) -> np.ndarray:
    """Cut the silence at both ends, bring every line to the same loudness, soften the edges."""
    loud = np.flatnonzero(np.abs(x) > 0.012)
    x = x[max(0, loud[0] - rate // 25): loud[-1] + rate // 6]
    n = rate // 50
    frames = np.sqrt((x[: len(x) // n * n].reshape(-1, n) ** 2).mean(1))
    x = x * min(LOUD / np.sqrt((frames[frames > 0.02] ** 2).mean()), PEAK / np.abs(x).max())
    edge = np.linspace(0, 1, rate // 100)
    x[: len(edge)] *= edge
    x[-len(edge):] *= edge[::-1]
    return x.astype(np.float32)


def main() -> None:
    models, only = Path(sys.argv[1]), sys.argv[2:]
    lines = json.loads((ROOT / 'src/content/narration.json').read_text('utf8'))
    voice = Kokoro(str(models / 'kokoro-v1.0.onnx'), str(models / 'voices-v1.0.bin'))
    OUT.mkdir(parents=True, exist_ok=True)
    for name, text in lines.items():
        if only and name not in only:
            continue
        x, rate = voice.create(text, voice=VOICE, speed=SPEED, lang='en-us')
        x = polish(np.asarray(x), rate)
        file = OUT / f"{name.replace(':', '.')}.mp3"
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-b:a', '56k', str(file)], input=x.tobytes(), check=True)
        print(f'{name:16} {len(x) / rate:4.1f} s  {file.stat().st_size // 1024} KB')


main()
