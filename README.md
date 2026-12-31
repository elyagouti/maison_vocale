# 🏠 Maison vocale

Contrôlez une maison virtuelle 3D et un jeu éducatif **avec la voix**, grâce à un modèle CNN + BiGRU + Attention et à Whisper.

![La maison 3D](docs/maison.png)

## Fonctionnalités

- 23 commandes vocales, en anglais, français et arabe
- Notre modèle en premier (anglais), Whisper en secours
- Maison 3D interactive, jeu pour apprendre l’anglais et mode combat

![Combat](docs/combat.png)

| Jeu | Commandes et état de la maison |
|---|---|
| ![Jeu](docs/jeu.png) | ![Commandes](docs/commandes.png) |

## Comment ça marche

```
Micro -> Log-Mel (64 bandes) -> CNN -> BiGRU -> Attention -> Softmax (25 classes)
```

- **Anglais :** la réponse du modèle est acceptée si la confiance dépasse 60 %. Sinon, Whisper transcrit la voix.
- **Français et arabe :** Whisper directement.
- Les 25 classes sont les 23 commandes, `unknown` et `noise`.

## Installation

Prérequis : Python 3.12, un micro, Chrome ou Edge, et internet (three.js et premier téléchargement de Whisper).

```bash
git https://github.com/elyagouti/maison_vocale.git
cd maison-vocale
python -m pip install -r requirements.txt
python app.py
```

Ouvrez ensuite http://localhost:5000, choisissez la langue, cliquez sur le micro et parlez.

### Options (PowerShell)

```powershell
$env:ENGINE="hybrid"          # hybrid (défaut), whisper ou keras
$env:WHISPER_MODEL="small"    # modèle multilingue (sans ".en")
```

## Commandes

| Catégorie | Commandes (anglais) |
|---|---|
| Maison | open / close door, open / close window, turn on / off light, turn on / off fan, activate / deactivate alarm, turn on / off tv, play / stop music, turn on / off heater |
| Jeu | start game, next mission |
| Combat | start fight, stop fight, punch, sword attack, block |

Les phrases en français et en arabe sont dans `whisper_engine.py`.

## Dataset

- Voix de synthèse [edge-tts](https://github.com/rany2/edge-tts) pour les commandes et des phrases proches
- 1 500 fichiers Google Speech Commands (classe `unknown`)
- 600 bruits générés (classe `noise`)
- Nos enregistrements : 10 personnes, chacune a enregistré chaque commande 10 fois (soit 2 300 fichiers)
- Découpage par locuteur 70 / 15 / 15 %, avec augmentation des données

## Résultats (jeu de test)

| Accuracy | F1 macro | Rappel « unknown » |
|---|---|---|
| 98,60 % | 0,988 | 96,94 % |

Limite : le test utilise surtout des voix de synthèse. Les performances avec des voix réelles peuvent être plus faibles.

## Structure

```
├── app.py               # serveur Flask
├── whisper_engine.py    # Whisper et phrases FR / AR
├── model/               # home_model.keras
├── templates/  static/  # interface et scène 3D
├── docs/                # captures d’écran
└── requirements.txt
```

## Auteur

Abdelghani Elyagouti, 2026–2027.

## Crédits

- Modèles 3D : [Kenney Furniture Kit](https://kenney.nl/assets/furniture-kit) (CC0)
- Reconnaissance : [faster-whisper](https://github.com/SYSTRAN/faster-whisper)
