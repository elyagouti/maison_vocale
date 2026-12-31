import os, subprocess, tempfile, threading
import numpy as np, librosa, imageio_ffmpeg, keras
from flask import Flask, request, jsonify, render_template

# "hybrid" (Whisper + votre CNN+RNN), "whisper" ou "keras"
ENGINE = os.environ.get("ENGINE", "hybrid")
if ENGINE != "keras":
    import whisper_engine

# Same values and functions as smart_home_voice_v3.ipynb
SR, N, THRESHOLD = 16000, 40000, 0.6
ACTIONS = {  # class: (spoken phrase, device, new state). Order = training order
    "OPEN_DOOR": ("open the door", "DOOR", True), "CLOSE_DOOR": ("close the door", "DOOR", False),
    "OPEN_WINDOW": ("open the window", "WINDOW", True), "CLOSE_WINDOW": ("close the window", "WINDOW", False),
    "TURN_ON_LIGHT": ("turn on the light", "LIGHT", True), "TURN_OFF_LIGHT": ("turn off the light", "LIGHT", False),
    "TURN_ON_FAN": ("turn on the fan", "FAN", True), "TURN_OFF_FAN": ("turn off the fan", "FAN", False),
    "ACTIVATE_ALARM": ("activate the alarm", "ALARM", True), "DEACTIVATE_ALARM": ("deactivate the alarm", "ALARM", False),
    "TURN_ON_TV": ("turn on the TV", "TV", True), "TURN_OFF_TV": ("turn off the TV", "TV", False),
    "PLAY_MUSIC": ("play music", "MUSIC", True), "STOP_MUSIC": ("stop music", "MUSIC", False),
    "TURN_ON_HEATER": ("turn on the heater", "HEATER", True), "TURN_OFF_HEATER": ("turn off the heater", "HEATER", False),
    "START_GAME": ("start game", None, None), "NEXT_MISSION": ("next mission", None, None),  # game only, house unchanged
    "START_FIGHT": ("start fight", None, None), "STOP_FIGHT": ("stop fight", None, None),
    "PUNCH": ("punch", None, None), "SWORD_ATTACK": ("sword attack", None, None), "BLOCK": ("block", None, None),
}
CLASSES = list(ACTIONS) + ["unknown", "noise"]
V4_CLASSES = list(ACTIONS)[:18] + ["unknown", "noise"]  # 20 classes, before the fight commands
OLD_CLASSES = list(ACTIONS)[:10] + ["unknown", "noise"]  # the 12-class model, until retraining

def fix_length(y):
    t, _ = librosa.effects.trim(y, top_db=30)
    t = t[:N]
    t = t / (np.abs(t).max() + 1e-8) * 0.9
    out = np.zeros(N, dtype=np.float32)
    start = (N - len(t)) // 2
    out[start:start + len(t)] = t
    return out

def features(y):
    m = librosa.feature.melspectrogram(y=y, sr=SR, n_fft=512, hop_length=160, n_mels=64)
    x = np.log(m + 1e-6).T
    return ((x - x.mean()) / (x.std() + 1e-6)).astype(np.float32)

def decode(blob):
    """Browser audio (webm/ogg/mp4) -> 16 kHz mono, via ffmpeg as in the notebook."""
    with tempfile.TemporaryDirectory() as d:
        src, dst = os.path.join(d, "in"), os.path.join(d, "out.wav")
        with open(src, "wb") as f:
            f.write(blob)
        subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error", "-i", src,
                        "-ar", str(SR), "-ac", "1", dst], check=True)
        return librosa.load(dst, sr=SR)[0]

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 5 * 1024 * 1024
model = keras.models.load_model(os.path.join(app.root_path, "model", "home_model.keras"), compile=False)
n_out = model.output_shape[-1]
known = {len(c): c for c in (CLASSES, V4_CLASSES, OLD_CLASSES)}
if n_out not in known:
    raise SystemExit(f"Model has {n_out} outputs, expected one of {list(known)}.")
MODEL_CLASSES = known[n_out]
home = {d: False for d in ("DOOR", "WINDOW", "LIGHT", "FAN", "ALARM", "TV", "MUSIC", "HEATER")}
lock = threading.Lock()

def reply(ok, message, label=None, confidence=None, text=None, engine=None):
    return jsonify(ok=ok, message=message, label=label, confidence=confidence, text=text, engine=engine,
                   phrase=ACTIONS[label][0] if label in ACTIONS else None, home=home)

def recognise(y, lang):
    """Anglais : votre modèle, puis Whisper. Français / arabe : Whisper directement."""
    conf = None
    # votre modèle n'a appris que l'anglais : il ne doit pas juger le français ou l'arabe
    if ENGINE != "whisper" and lang == "en":
        p = model.predict(features(fix_length(y))[None], verbose=0)[0]
        k = int(p.argmax())
        label, conf = MODEL_CLASSES[k], float(p[k])
        if label in ACTIONS and conf > THRESHOLD:
            return label, conf, None, "keras"
        if ENGINE == "keras":
            return None, conf, None, None
    label, text = whisper_engine.recognise(y, lang, ACTIONS)
    return label, None, text, "whisper" if label else None

@app.get("/")
def index():
    return render_template("index.html", commands={c: ACTIONS[c] for c in ACTIONS
                                                   if ENGINE != "keras" or c in MODEL_CLASSES})

@app.get("/state")
def state():
    return jsonify(home)

@app.post("/state")
def set_state():
    """The game uses this to reset the house and to set up a mission. JSON only."""
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or not all(k in home and isinstance(v, bool) for k, v in data.items()):
        return jsonify(error="Expected {device: true/false}."), 400
    with lock:
        home.update(data)
        return jsonify(home)

@app.post("/predict")
def predict():
    f = request.files.get("audio")
    if not f:
        return reply(False, "No audio received."), 400
    try:
        y = decode(f.read())
    except Exception:
        app.logger.exception("decode failed")
        return reply(False, "Could not read the recording. Try again."), 400
    if len(y) == 0 or np.abs(y).max() < 0.02:
        return reply(False, "Nothing heard. Check your microphone and speak louder.")
    lang = request.form.get("lang")
    if lang not in ("en", "fr", "ar"):
        lang = "en"
    with lock:
        label, conf, text, engine = recognise(y, lang)
        if label is None:
            return reply(False, "Command not recognised. No device changed.", text=text)
        _, device, value = ACTIONS[label]
        if device:
            home[device] = value
        return reply(True, "Command executed.", label, conf, text, engine)

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000)
