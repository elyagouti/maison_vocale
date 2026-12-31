"""Whisper multilingue (faster-whisper) : commandes en anglais, français et arabe."""
import os, unicodedata
from faster_whisper import WhisperModel

# Modèle MULTILINGUE (sans ".en"). medium = plus précis en arabe, mais plus lent
model = WhisperModel(os.environ.get("WHISPER_MODEL", "small"), device="cpu", compute_type="int8")

# Phrases français / arabe séparées par "|". Ajoutez-y ce que Whisper entend chez vous.
PHRASES = {
    "OPEN_DOOR": "ouvre la porte|ouvrir la porte|افتح الباب|حل الباب",
    "CLOSE_DOOR": "ferme la porte|fermer la porte|أغلق الباب|سكر الباب|سد الباب",
    "OPEN_WINDOW": "ouvre la fenêtre|ouvrir la fenêtre|افتح النافذة|حل الشرجم",
    "CLOSE_WINDOW": "ferme la fenêtre|fermer la fenêtre|أغلق النافذة|سد الشرجم",
    "TURN_ON_LIGHT": "allume la lumière|allumer la lumière|شغل الضوء|أشعل الضوء|شعل الضو",
    "TURN_OFF_LIGHT": "éteins la lumière|éteindre la lumière|éteint la lumière|أطفئ الضوء|اطفي الضوء|طفي الضو",
    "TURN_ON_FAN": "allume le ventilateur|allumer le ventilateur|شغل المروحة",
    "TURN_OFF_FAN": "éteins le ventilateur|éteindre le ventilateur|أطفئ المروحة|طفي المروحة",
    "ACTIVATE_ALARM": "active l'alarme|activer l'alarme|شغل الإنذار|فعل الإنذار",
    "DEACTIVATE_ALARM": "désactive l'alarme|désactiver l'alarme|أوقف الإنذار|عطل الإنذار",
    "TURN_ON_TV": "allume la télé|allume la télévision|شغل التلفاز|شعل التلفزة",
    "TURN_OFF_TV": "éteins la télé|éteins la télévision|أطفئ التلفاز|طفي التلفزة",
    "PLAY_MUSIC": "mets la musique|mets de la musique|lance la musique|شغل الموسيقى",
    "STOP_MUSIC": "arrête la musique|stop la musique|أوقف الموسيقى",
    "TURN_ON_HEATER": "allume le chauffage|شغل المدفأة",
    "TURN_OFF_HEATER": "éteins le chauffage|أطفئ المدفأة",
    "START_GAME": "commence le jeu|lance le jeu|ابدأ اللعبة",
    "NEXT_MISSION": "mission suivante|المهمة التالية",
    "START_FIGHT": "commence le combat|ابدأ القتال",
    "STOP_FIGHT": "arrête le combat|أوقف القتال",
    "PUNCH": "coup de poing|لكمة|اضرب",
    "SWORD_ATTACK": "attaque à l'épée|coup d'épée|هجوم بالسيف",
    "BLOCK": "bloque|bloquer|دافع|صد",
}
# formes que Whisper confond à l'oreille (ouvrez, fermer, éteint...)
SAME = {w: base for base, forms in {
    "ouvre": "ouvres ouvrez ouvrir", "ferme": "fermes fermez fermer", "allume": "allumes allumez allumer",
    "eteins": "eteint eteignez eteindre", "active": "activez activer", "desactive": "desactivez desactiver",
    "arrete": "arretez arreter", "tv": "television", "light": "lights"}.items() for w in forms.split()}
IGNORED = {"the", "please", "le", "la", "les", "l", "s", "il", "te", "plait"}

def normalize(text):
    """Sans accents, sans harakat ni hamza, sans ponctuation."""
    t = unicodedata.normalize("NFKD", text.lower())
    t = "".join(c for c in t if not unicodedata.combining(c) and c != "ـ")
    t = "".join(c if c.isalpha() else " " for c in t.replace("ة", "ه").replace("ى", "ي"))
    words = [SAME.get(w, w) for w in t.split()]
    return " ".join(w for w in words if w not in IGNORED).replace("t v", "tv")

def match(text, actions):
    """Correspondance exacte avec la phrase anglaise, française ou arabe."""
    said = normalize(text)
    return next((label for label, a in actions.items()
                 if said in map(normalize, [a[0], *PHRASES[label].split("|")])), None)

def recognise(y, lang, actions):
    """Transcrit dans la langue choisie sur la page. Renvoie (commande, texte)."""
    segments, _ = model.transcribe(y, language=lang, beam_size=5, vad_filter=True,
                                   condition_on_previous_text=False)
    text = " ".join(s.text.strip() for s in segments)
    print(f"Whisper [{lang}] : {text!r}", flush=True)
    return match(text, actions), text
