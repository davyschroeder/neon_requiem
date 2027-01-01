# Render every cue with Kokoro-82M v1.0, then trim, pitch, colour and loudness-match it with ffmpeg.
# Needs: pip install kokoro-onnx soundfile; ffmpeg with librubberband and libmp3lame;
#        kokoro-v1.0.onnx + voices-v1.0.bin (github.com/thewh1teagle/kokoro-onnx releases) in tools/kokoro/ or $KOKORO_DIR.
# Resumable: existing takes are skipped. Usage: python3 tools/generate.py tools/cues.json takes/ [limit]
# Output per take: mono 24 kHz MP3, 48 kbps, ID3 header, about -19 LUFS.
import sys, os, json, re, hashlib, subprocess, time
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro
HERE = os.path.dirname(os.path.abspath(__file__))
MODEL = os.environ.get('KOKORO_DIR', os.path.join(HERE, 'kokoro'))
CAST = {w: (c['voice'], c['speed'], c['semis'], c['filter'], c['name']) for w, c in json.load(open(os.path.join(HERE, 'cast.json'), encoding='utf8')).items()}

def tid(who, text):
    return hashlib.sha1((who + '|' + text).encode()).hexdigest()[:12]

NUM = {'0':'zero','1':'one','2':'two','3':'three','4':'four','5':'five','6':'six','7':'seven','8':'eight','9':'nine'}
def clock(m):
    h, mi = int(m.group(1)), int(m.group(2))
    hs = str(h) if h else 'zero'
    if h < 10: hs = 'oh ' + NUM[str(h)] if h else 'zero'
    return f"{hs} {'hundred' if mi==0 else (('oh ' + NUM[str(mi)]) if mi<10 else str(mi))}"
KEEP = {'WTOWN':'W-town','SVC':'service','PERS':'persons','KG':'kilos','RX':'R X','RIP':'R.I.P.','24H':'twenty-four hour','SHRIMP':'Shrimp','PIXEL':'Pixel','ECHO':'Echo','ROOK':'Rook','LACE':'Lace','OK':'okay','DNA':'D N A','AI':'A I','ID':'I D','PIN':'pin','TV':'T V','VIP':'V I P','CEO':'C E O'}
def spoken(who, text):
    t = text
    t = text.replace('R██K', 'R, redacted, K')
    t = t.replace('™', '').replace('██', '').replace('//', '').replace('…', '...')
    pass
    t = t.replace('−', 'minus ').replace(' · ', '. ').replace('·', '. ').replace(' / ', '. ')
    t = re.sub(r'\b(\d{1,2}):(\d{2})\b', clock, t)
    t = re.sub(r'\bNo\.\s*(\d)', r'number \1', t)
    t = re.sub(r'\b2097\b', 'twenty ninety-seven', t)
    t = re.sub(r'\b2096\b', 'twenty ninety-six', t)
    def word(m):
        w = m.group(0)
        if w in KEEP: return KEEP[w]
        if len(w) == 1: return w
        if "'" in w: return w.lower().capitalize()
        if any(c.isdigit() for c in w): return w
        return w.capitalize() if w.isupper() and len(w) > 1 else w
    t = re.sub(r"\b[A-ZÉ0-9][A-ZÉ0-9']*[A-ZÉ]\b|\b[A-ZÉ]{2,}\b", word, t)
    t = re.sub(r'\bD[Rr]\.', 'Doctor', t); t = re.sub(r'\bM[Rr]\.', 'Mister', t)
    t = re.sub(r'\b1h\b', 'one hour', t); t = re.sub(r'\b1n\b', 'one night', t)
    t = re.sub(r'[◀▶\u3000-\u9fff*]', '', t)
    t = re.sub(r'\s+', ' ', t).strip()
    if not re.search(r'[.!?…"\']$', t): t += '.'
    return t

def style(k, voice):
    # 'bm_fable:0.6+am_onyx:0.4' mixes Kokoro voices. Better than pitch shifting, which sounds robotic on slow, deep lines.
    if '+' not in voice: return voice
    return sum(float(w) * k.get_voice_style(n) for n, w in (p.split(':') for p in voice.split('+')))

# tools/direction.json: takes that need acting, as {takeId: [[sentence], [sentence, row, gain, ending], ...]}.
# Kokoro reads some short questions as statements. `row` picks another row of the voice's prosody table, `gain`
# exaggerates it and `ending` replaces the question mark for the engine. Only the melody changes, not the timbre.
DIRECTION = json.load(open(os.path.join(HERE, 'direction.json'), encoding='utf8')) if os.path.exists(os.path.join(HERE, 'direction.json')) else {}
def directed(k, parts, voice, speed, lang):
    base = style(k, voice); base = k.get_voice_style(base) if isinstance(base, str) else base
    mean = np.mean([k.get_voice_style(v) for v in k.get_voices() if v.startswith('af_')], axis=0); out = []
    for text, *how in parts:
        v = base
        if how:
            row, gain, ending = how; v = base.copy()
            src, mid = (base, mean) if row is None else (np.repeat(base[row:row+1], len(base), 0), np.repeat(mean[row:row+1], len(base), 0))
            v[..., 128:] = mid[..., 128:] + gain * (src[..., 128:] - mid[..., 128:])
            text = re.sub(r'\?("?)$', lambda m: ending + m.group(1), text)
        x, sr = k.create(text, voice=v, speed=speed, lang=lang); loud = np.where(abs(x) > .01)[0]
        x = x[max(0, loud[0] - sr // 50):loud[-1] + sr // 12]
        if out: out.append(np.zeros(int(sr * .3), x.dtype))
        out.append(x)
    return np.concatenate(out), sr

def main():
    rows = [{'who': r[1], 'text': r[2]} if isinstance(r, list) else r for r in json.load(open(sys.argv[1], encoding='utf8'))]; out = sys.argv[2]
    os.makedirs(out, exist_ok=True)
    k = Kokoro(os.path.join(MODEL, 'kokoro-v1.0.onnx'), os.path.join(MODEL, 'voices-v1.0.bin'))
    todo = [r for r in rows if not os.path.exists(os.path.join(out, tid(r['who'], r['text']) + '.mp3'))]
    if len(sys.argv) > 3: todo = todo[:int(sys.argv[3])]
    t0 = time.time()
    for n, r in enumerate(todo):
        who = r['who']; voice, speed, semis, colour, _ = CAST[who]
        say = spoken(who, r['text']); i = tid(who, r['text'])
        lang = 'en-gb' if voice[0] == 'b' else 'en-us'
        samples, sr = directed(k, DIRECTION[i], voice, speed, lang) if i in DIRECTION else k.create(say, voice=style(k, voice), speed=speed, lang=lang)
        wav = os.path.join(out, i + '.wav'); sf.write(wav, samples, sr)
        f = ['silenceremove=start_periods=1:start_threshold=-50dB', 'areverse', 'silenceremove=start_periods=1:start_threshold=-50dB', 'areverse']
        if semis: f.append(f'rubberband=pitch={2**(semis/12):.5f}:formant=preserved' if abs(semis) < 3 else f'rubberband=pitch={2**(semis/12):.5f}')
        if colour: f.append(colour)
        f += ['loudnorm=I=-19:TP=-2:LRA=9', 'aresample=24000', 'apad=pad_dur=0.12']
        mp3 = os.path.join(out, i + '.mp3')
        dur = len(samples) / sr + 1.0
        def enc(chain):
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-af', ','.join(chain), '-t', f'{dur:.2f}', '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '48k', '-id3v2_version', '3', '-write_xing', '0', mp3 + '.tmp.mp3'], check=True, timeout=90)
        try: enc(f)
        except (subprocess.TimeoutExpired, subprocess.CalledProcessError):  # rare ffmpeg stall: retry without silence trimming
            enc([x for x in f if not x.startswith(('silenceremove', 'areverse'))])
        os.replace(mp3 + '.tmp.mp3', mp3); os.remove(wav)
        if n % 20 == 0: print(n, len(todo), round(time.time() - t0), who, say[:60], flush=True)
    print('done', len(todo), round(time.time() - t0))

if __name__ == '__main__': main()
