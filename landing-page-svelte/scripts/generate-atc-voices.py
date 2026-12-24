"""Makes the radio clips of the landing simulator (src/labs/ldg/audio/radio/) from src/labs/ldg/content/atc.js.

Voices: Kokoro 82M (Apache-2.0), run on this computer; nothing is sent anywhere. Not needed for the build: the clips are committed.
  pip install sherpa-onnx==1.13.8 numpy        (ffmpeg and node must be installed)
  https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-int8-en-v0_19.tar.bz2, unpacked in <model>
  python scripts/generate-atc-voices.py <model> [id ...]
"""
import json, pathlib, subprocess, sys
import numpy as np
import sherpa_onnx

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'src/labs/ldg'
OUT = ROOT / 'audio/radio'
# Speaker number and speed of each role.
VOICES = {'tower': (9, 1.17), 'copilot': (6, 1.15), 'p1': (5, 1.2), 'p2': (3, 1.2), 'p3': (10, 1.2), 'p4': (7, 1.15)}
# An aeronautical radio passes about 300 to 3,000 Hz and flattens the loudness; the noise is the open channel.
RADIO = 'highpass=f=350:p=2,lowpass=f=2900:p=2,acompressor=threshold=-24dB:ratio=8:attack=3:release=60:makeup=8,asoftclip=type=tanh:threshold=0.7,loudnorm=I=-17:TP=-2'


def main():
    model = pathlib.Path(sys.argv[1])
    only = set(sys.argv[2:])
    code = f"import({json.dumps((ROOT / 'content/atc.js').as_uri())}).then((m) => console.log(JSON.stringify(m.LINES)))"
    lines = json.loads(subprocess.run(['node', '-e', code], check=True, capture_output=True, text=True).stdout)
    tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(
        kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(model=str(model / 'model.int8.onnx'), voices=str(model / 'voices.bin'), tokens=str(model / 'tokens.txt'), data_dir=str(model / 'espeak-ng-data')), num_threads=2)))
    OUT.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(1)
    for line in lines:
        if only and line['id'] not in only:
            continue
        sid, speed = VOICES[line['by']]
        audio = tts.generate(line['say'], sid=sid, speed=speed)
        x, rate = np.array(audio.samples, dtype=np.float32), audio.sample_rate
        loud = np.flatnonzero(np.abs(x) > 0.02)
        x = x[max(0, loud[0] - rate // 50):loud[-1] + rate // 12]
        x = np.concatenate([np.zeros(int(0.09 * rate), np.float32), x, np.zeros(int(0.05 * rate), np.float32)])
        x = x + rng.normal(0, 0.004, len(x)).astype(np.float32)
        # The key of the transmitter: a click at the start and a short tail of noise at the end.
        x[:120] += rng.normal(0, 0.12, 120).astype(np.float32)
        tail = int(0.07 * rate)
        x = np.concatenate([x, rng.normal(0, 0.05, tail).astype(np.float32) * np.linspace(1, 0.3, tail, dtype=np.float32)])
        file = OUT / f"{line['id']}.mp3"
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-', '-af', RADIO, '-ar', '16000', '-b:a', '24k', '-map_metadata', '-1', str(file)], input=x.tobytes(), check=True)
        print(line['id'], file.stat().st_size, flush=True)
    seconds = lambda f: round(float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(f)], check=True, capture_output=True, text=True).stdout), 2)
    durations = {line['id']: seconds(OUT / f"{line['id']}.mp3") for line in lines if (OUT / f"{line['id']}.mp3").exists()}
    (OUT / 'durations.json').write_text(json.dumps(durations, indent=1) + '\n')


main()
