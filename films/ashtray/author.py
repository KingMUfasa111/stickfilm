"""Authoring helper for films/ashtray/film.json (the JSON is the deliverable; this only saves typing)."""
import json, sys

import os
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'film.json')
SEAT_X = [0.62, 1.1, 1.58]
def seat(r, side, i):  # seated passenger root position (side -1 = left / +1 = right)
    return [round(side * SEAT_X[i], 3), 0.31, round(-r * 0.86 - 0.25 + 0.03, 3)]

cast = {
    "rookie": {"color": "#2fb5a6", "body": "bean", "hair": "bob:#6b3a22", "hat": "pillbox", "hatOpts": {"color": "#1d5f73"},
               "extras": ["scarf:#e8503a", "nametag:ROOKIE", "wings"]},
    "captain": {"color": "#2f5fd0", "body": "capsule-tall", "hair": "sideburns:#5a5a5a", "hat": "captain-cap",
                "extras": ["collar", "tie:#1f2a55", "epaulettes", "buttons:3"], "faceExtras": ["mustache"]},
    "smoker": {"color": "#4caf50", "body": "round", "hat": "beanie", "hatOpts": {"color": "#56606e"}, "extras": ["hoodie"], "faceExtras": ["stubble"]},
    "engineer": {"color": "#e8743b", "body": "capsule", "hair": "buzz:#2b2b2b", "hat": "headset", "extras": ["pocket", "badge", "belt"]},
    "paxA": {"color": "#f28a2e", "body": "bean", "hair": "curly:#3a2414", "extras": ["stripes:rgba(255,255,255,0.35)"]},
    "paxB": {"color": "#ef6fa3", "body": "pear", "hair": "bun:#c9a24a", "extras": ["collar:#ffffff"]},
    "paxC": {"color": "#f5c518", "body": "barrel", "hair": "side-part:#5a3a22", "extras": ["tie:#2f5fd0"]},
    "paxD": {"color": "#8e5bd6", "body": "capsule", "hair": "tuft:#1d1d1d", "extras": ["hoodie"]},
}

shots = []
def shot(id, at, set, lighting, camera, actors=(), **kw):
    s = {"id": id, "at": at, "set": set, "lighting": lighting, "camera": camera, "actors": list(actors)}
    s.update(kw); shots.append(s); return s

def pax(id, cast_id, pos, pose="sit", face="neutral", mouth="line", **kw):
    a = {"id": id, "cast": cast_id, "pos": pos, "poses": [{"at": -99, "pose": pose}], "faces": [{"at": 0, "face": face, "mouth": mouth}]}
    a.update(kw); return a

DAY = {"time": "day"}; NIGHT = {"time": "night"}
ASHTRAY = [-1.16, 1.0, 1.35]

# ---------------- HOOK ----------------
shot("s01-plane", 0, "sky", "exterior-sunny",
     {"from": [-1.0, 2.2, 12.5], "to": [1.4, 1.7, 11.0], "lookAt": [1.5, 0.2, 0], "lookAtTo": [2.6, 0.2, 0], "lens": 35},
     setOpts=DAY, beat="HOOK")
shot("s02-bigsign", "w:5", "cabin", "cabin-day",
     {"from": [0.15, 1.45, -2.9], "to": [0.05, 1.55, -1.7], "lookAt": [0, 1.75, 1.4], "lens": 30},
     [pax("p1", "paxA", seat(1, -1, 0), face="back", mouth="none"), pax("p2", "paxC", seat(1, 1, 0), face="back", mouth="none"),
      pax("p3", "paxB", seat(0, 1, 1), face="back", mouth="none"),
      {"id": "rookie", "pos": [0.55, 0, 0.75], "poses": [{"at": -99, "pose": "hold-front"}], "faces": [{"at": 0, "face": "neutral"}], "hold": {"hand": "R", "prop": "cup"}}],
     setOpts=DAY, beat="HOOK", fx=[{"type": "dust", "box": [[-1.2, 0.6, -2], [1.2, 2.2, 1.2]], "count": 60}])
shot("s03-lavdoor", "w:8", "cabin", "cabin-day",
     {"from": [-0.35, 1.38, -0.75], "lookAt": [-1.08, 1.1, 1.4], "lens": 35, "move": "pushIn"},
     [{"id": "rookie", "path": [{"at": 0, "pos": [0.9, 0, 0.75]}, {"at": 1.9, "pos": [-0.15, 0, 0.6], "ease": "linear"}],
       "poses": [{"at": -99, "pose": "walk", "side": "L"}], "faces": [{"at": 0, "face": "happy", "mouth": "smile"}], "hold": {"hand": "R", "prop": "cup"}}],
     setOpts=DAY, beat="HOOK", sfx=[{"at": 0.05, "name": "steps"}])
shot("s04-ashtray-macro", "w:14", "cabin", "cabin-day",
     {"from": [-1.06, 1.24, 1.0], "to": [-1.12, 1.2, 1.08], "lookAt": [-1.16, 0.965, 1.36], "lens": 45, "snap": {"at": "w:17", "factor": 0.8}},
     setOpts=DAY, beat="HOOK", dof={"focus": 0.34, "aperture": 0.006, "maxblur": 0.008},
     fx=[{"type": "sparkle", "points": [[-1.22, 1.05, 1.29], [-1.09, 0.99, 1.31]], "size": 0.03, "start": "w:17"}], sfx=[{"at": "w:17", "name": "glint"}])
shot("s05-butwhy", "w:18", "cabin", "cabin-day",
     {"from": [0.35, 1.32, -1.55], "lookAt": [0.2, 1.12, 0.6], "lens": 45, "move": "pushIn"},
     [{"id": "rookie", "pos": [0.2, 0, 0.6], "poses": [{"at": -99, "pose": "stand"}, {"at": "w:19", "pose": "shrug", "pop": True}],
       "faces": [{"at": 0, "face": "suspicious", "mouth": "line", "look": -1}, {"at": "w:19", "face": "worried", "mouth": "frown"}]}],
     setOpts=DAY, beat="HOOK")

# ---------------- RULE ----------------
shot("s06-rowsigns", "w:20", "cabin", "cabin-day",
     {"from": [-0.15, 1.3, 0.75], "to": [-0.1, 1.28, 0.4], "lookAt": [-1.1, 1.5, -3.0], "lens": 28, "move": "arcLeft"},
     [pax("p1", "paxA", seat(1, -1, 0), pose="hold-front", hold={"hand": "R", "prop": "magazine"}),
      pax("p2", "paxD", seat(1, -1, 1), face="sleep"), pax("p3", "paxB", seat(2, -1, 0), face="happy", mouth="smile"),
      pax("p4", "paxC", seat(2, -1, 2), face="neutral"), pax("p5", "paxA", seat(3, -1, 1), face="blank")],
     setOpts=DAY, beat="RULE")
shot("s07-captain", "w:25", "cabin", "cabin-day",
     {"from": [-0.25, 1.42, -1.2], "lookAt": [0.3, 1.3, 0.85], "lens": 40, "move": "pushIn"},
     [{"id": "captain", "pos": [0.32, 0, 0.85], "poses": [{"at": -99, "pose": "hold-phone"}],
       "faces": [{"at": 0, "face": "angry", "mouth": "line"}], "talk": "narrator", "hold": {"hand": "R", "prop": "handset", "scale": 0.8}}],
     setOpts=DAY, beat="RULE")
shot("s08-toilet", "w:30", "lavatory", "lav-fluoro",
     {"from": [0.25, 1.15, 0.75], "to": [0.05, 1.0, 0.35], "lookAt": [-0.3, 0.75, -0.62], "lens": 35},
     setState={"lidUp": 1}, beat="RULE")

# ---------------- SKEPTIC ----------------
shot("s09-spots", "w:36", "cabin", "cabin-day",
     {"from": [0.35, 1.35, -0.95], "lookAt": [-0.75, 1.15, 1.25], "lens": 35, "move": "arcRight"},
     [{"id": "rookie", "path": [{"at": 0, "pos": [0.55, 0, 0.95]}, {"at": 0.9, "pos": [-0.3, 0, 0.95], "ease": "outSine"}],
       "poses": [{"at": -99, "pose": "walk", "side": "L"}, {"at": 0.9, "pose": "stand"}, {"at": "w:42", "pose": "point", "side": "L", "pop": True}],
       "faces": [{"at": 0, "face": "happy", "mouth": "smile"}, {"at": 0.95, "face": "suspicious", "look": -1}, {"at": "w:42", "face": "shock", "mouth": "o", "look": -1}]}],
     setOpts=DAY, beat="SKEPTIC", sfx=[{"at": 0.0, "name": "steps"}])
shot("s10-laughs", "w:43", "cabin", "cabin-day",
     {"from": [0.3, 1.32, -1.15], "to": [0.15, 1.32, -0.85], "lookAt": [-0.5, 1.12, 0.95], "lens": 35, "snap": {"at": "w:46", "factor": 0.85}},
     [{"id": "rookie", "pos": [-0.3, 0, 0.95],
       "poses": [{"at": -99, "pose": "laugh"}, {"at": "w:45", "pose": "point", "side": "L", "pop": True}, {"at": "w:47", "pose": "hand-on-hip", "side": "L"}, {"at": "w:49", "pose": "shrug"}],
       "faces": [{"at": 0, "face": "happy", "mouth": "grin-teeth"}, {"at": "w:45", "face": "smug", "mouth": "smirk"}], "talk": "rookie"}],
     setOpts=DAY, beat="SKEPTIC")

# ---------------- ACTION ----------------
shot("s11-night-plane", "w:51", "sky", "night-cell-moon",
     {"from": [4.0, 1.5, 9.0], "lookAt": [1.5, 0.2, 0], "lens": 35, "move": "pullOut"},
     setOpts=NIGHT, beat="ACTION", transitionIn={"type": "dissolve", "frames": 12})
shot("s12-sneak", "w:55", "cabin", "cabin-night",
     {"from": [-0.75, 1.3, 1.1], "to": [-0.65, 1.28, 0.95], "lookAt": [0.0, 1.0, -1.2], "lens": 30},
     [{"id": "smoker", "path": [{"at": 0, "pos": [0.05, 0, -1.9]}, {"at": 1.6, "pos": [-0.25, 0, -0.2], "ease": "linear"}],
       "poses": [{"at": -99, "pose": "sneak"}], "faces": [{"at": 0, "face": "sly", "mouth": "smirk", "look": 1}]},
      pax("p1", "paxB", seat(1, 1, 0), pose="sleep", face="sleep"),
      pax("p3", "paxC", seat(2, -1, 0), pose="sleep", face="sleep")],
     setOpts=NIGHT, beat="ACTION", sfx=[{"at": 0.0, "name": "tiptoe"}])
shot("s13-lightup", "w:59", "lavatory", "lav-night",
     {"from": [0.42, 1.36, 1.95], "to": [0.3, 1.34, 1.7], "lookAt": [-0.1, 1.12, 0.1], "lens": 38},
     [{"id": "smoker", "pos": [-0.1, 0, 0.1], "poses": [{"at": -99, "pose": "hold-up"}, {"at": "w:61", "pose": "smoke"}],
       "faces": [{"at": 0, "face": "sly", "mouth": "smirk"}],
       "holds": [{"at": -99, "hand": "R", "prop": "lighter"}, {"at": "w:61", "hand": "R", "prop": "cigarette"}]}],
     setOpts={"night": True}, beat="ACTION", charLight={"rim": {"color": "#ff9a4a", "amt": 0.6, "dir": [1, 0.3]}},
     fx=[{"type": "glow", "at": "actor:smoker:tip", "color": "#ffb347", "size": 0.12, "start": 0.15, "end": "w:61", "light": 4, "lightDist": 1.6},
         {"type": "smoke", "style": "wisp", "at": "actor:smoker:tip", "start": "w:61", "count": 10, "life": 1.6, "size": 0.14, "rise": 0.4}],
     sfx=[{"at": 0.12, "name": "lighter"}])

# ---------------- CONSEQUENCE ----------------
shot("s14-detector", "w:63", "lavatory", "lav-night",
     {"from": [0.12, 1.45, 0.65], "lookAt": [0.04, 2.05, -0.1], "lens": 40, "handheld": 0.4},
     setOpts={"night": True}, beat="CONSEQUENCE",
     setState={"led": [{"at": 0, "v": 0}, {"at": "w:66", "v": 1, "ease": "step"}]},
     overlayColor="#ff2a2a", overlay=[{"at": 0, "v": 0}, {"at": "w:66", "v": 0, "ease": "step"}, {"at": "w:66+0.07", "v": 0.35, "dur": 0.07}, {"at": "w:66+0.5", "v": 0.1}],
     fx=[{"type": "smoke", "style": "puff", "pos": [0.05, 1.25, 0.05], "count": 6, "life": 1.5, "size": 0.2, "rise": 0.7},
         {"type": "alarm", "pos": [0.0, 2.0, -0.1], "start": "w:66", "intensity": 8, "pulse": 3},
         {"type": "impact", "at": "anchor:detector", "start": "w:66", "size": 0.7, "frames": 10}],
     sfx=[{"at": "w:66", "name": "alarm"}])
shot("s15-bang", "w:67", "cabin", "alarm-red",
     {"from": [0.75, 1.42, -1.0], "lookAt": [-0.7, 1.15, 1.3], "lens": 32, "handheld": 1.6, "move": "pushIn"},
     [{"id": "captain", "pos": [-0.6, 0, 0.95], "poses": [{"at": -99, "pose": "knock", "side": "L"}], "faces": [{"at": 0, "face": "angry", "mouth": "open-shout", "look": -1}]},
      {"id": "rookie", "pos": [-0.05, 0, 0.75], "poses": [{"at": -99, "pose": "alarmed"}, {"at": "w:69", "pose": "shout-with-fist-up", "impact": True}], "faces": [{"at": 0, "face": "panic", "mouth": "open-shout", "extras": ["stress-lines"]}]}],
     setOpts=NIGHT, beat="CONSEQUENCE", setState={"occupied": True}, transitionIn={"type": "flashCut", "color": "#ff3a2a"},
     fx=[{"type": "alarm", "pos": [-0.3, 2.3, 0.6], "intensity": 25, "pulse": 6},
         {"type": "impact", "at": "anchor:lavDoor:0.1:1.25:-0.1", "start": "w:69", "size": 0.5, "frames": 6},
         {"type": "impact", "at": "anchor:lavDoor:0.1:1.25:-0.1", "start": "w:72", "size": 0.55, "frames": 6}],
     sfx=[{"at": "w:69", "name": "knock"}, {"at": "w:70", "name": "knock"}, {"at": "w:72", "name": "knock"}])
shot("s16-opens", "w:73", "cabin", "alarm-red",
     {"from": [-0.25, 1.3, -0.25], "to": [-0.45, 1.3, 0.05], "lookAt": [-1.0, 0.98, 1.5], "lens": 35},
     [{"id": "smoker", "pos": [-0.95, 0, 1.75], "poses": [{"at": -99, "pose": "peek-from-behind"}],
       "faces": [{"at": 0, "face": "worried", "mouth": "grimace", "extras": ["sweat-drop"]}], "hold": {"hand": "L", "prop": "cigarette-out"}}],
     setOpts=NIGHT, beat="CONSEQUENCE", transitionIn={"type": "wipeByForeground", "color": "#cfc8b8"},
     setState={"occupied": True, "doorOpen": [{"at": 0, "v": 0}, {"at": "w:74", "v": 0, "ease": "step"}, {"at": "w:74+0.45", "v": 1, "ease": "outBack", "dur": 0.45}]},
     fx=[{"type": "alarm", "pos": [-0.45, 2.1, 0.7], "intensity": 10, "pulse": 3},
         {"type": "smoke", "style": "puff", "pos": [-1.0, 1.4, 1.55], "start": "w:74", "count": 8, "life": 1.2, "size": 0.35, "rise": 0.5}],
     sfx=[{"at": "w:74", "name": "door"}])
shot("s17-crushed", "w:78", "cabin", "cabin-night",
     {"from": [-1.08, 1.22, 1.04], "to": [-1.13, 1.17, 1.12], "lookAt": [-1.16, 0.975, 1.36], "lens": 45},
     setOpts=NIGHT, beat="CONSEQUENCE", setState={"ashtrayCig": True}, dof={"focus": 0.3, "aperture": 0.006, "maxblur": 0.008},
     fx=[{"type": "smoke", "style": "wisp", "pos": [-1.16, 1.035, 1.33], "count": 7, "life": 2.0, "size": 0.035, "rise": 0.1},
         {"type": "sparkle", "points": [[-1.23, 1.06, 1.3]], "size": 0.025, "start": "w:84"}], sfx=[{"at": "w:84", "name": "glint"}, {"at": 0.1, "name": "sizzle"}])
shot("s18-yelling", "w:85", "cabin", "cabin-night",
     {"from": [-0.2, 1.42, -1.25], "lookAt": [-0.45, 1.28, 0.9], "lens": 40, "move": "pushIn"},
     [{"id": "captain", "pos": [-0.45, 0, 0.9], "poses": [{"at": -99, "pose": "hands-on-hips"}, {"at": "w:87", "pose": "shout-with-fist-up", "impact": True}],
       "faces": [{"at": 0, "face": "angry", "mouth": "frown", "look": -1}, {"at": "w:87", "face": "angry", "mouth": "open-shout", "extras": ["stress-lines"]}]}],
     setOpts=NIGHT, beat="CONSEQUENCE")
shot("s19-relieved", "w:90", "cabin", "cabin-night",
     {"from": [-0.32, 1.42, -1.0], "lookAt": [-0.45, 1.26, 0.9], "lens": 42, "snap": {"at": "w:91", "factor": 0.82}},
     [{"id": "captain", "pos": [-0.45, 0, 0.9], "poses": [{"at": -99, "pose": "stand"}, {"at": "w:91", "pose": "hand-on-chest", "impact": True}],
       "faces": [{"at": 0, "face": "blank", "mouth": "o"}, {"at": "w:91", "face": "relieved", "mouth": "smile", "extras": ["blush"]}]}],
     setOpts=NIGHT, beat="CONSEQUENCE")

# ---------------- PIVOT ----------------
shot("s20-pivot", "w:92", "lavatory", "lav-fluoro",
     {"from": [0.15, 1.2, 0.95], "to": [-0.7, 1.55, 2.5], "lookAt": [0.05, 1.18, 0.12], "lookAtTo": [0.2, 0.95, -0.1], "lens": 35, "ease": "inOutCubic"},
     [{"id": "smoker", "pos": [-0.15, 0, 0.1], "poses": [{"at": -99, "pose": "hold-up"}], "faces": [{"at": 0, "face": "neutral", "mouth": "line", "look": 1}],
       "hold": {"hand": "R", "prop": "cigarette"}}],
     setOpts={"cutaway": True}, beat="PIVOT", transitionIn={"type": "dissolve", "frames": 10},
     fx=[{"type": "smoke", "style": "wisp", "at": "actor:smoker:tip", "count": 8, "life": 1.6, "size": 0.12, "rise": 0.35}])
shot("s21-danger", "w:97", "lavatory", "lav-fluoro",
     {"from": [-0.35, 1.2, 1.55], "lookAt": [0.3, 0.72, 0.2], "lens": 40, "move": "pushIn"},
     setOpts={"cutaway": True}, beat="PIVOT", keyScale=[{"at": 0, "v": 1}, {"at": 1.2, "v": 0.45}],
     look={"grade": {"vignette": 0.5}})

# ---------------- MECHANISM ----------------
shot("s22-panic", "w:101", "lavatory", "alarm-red",
     {"from": [0.18, 1.35, 1.95], "lookAt": [-0.1, 1.13, 0.1], "lens": 40, "handheld": 1.2, "move": "pushIn"},
     [{"id": "smoker", "pos": [-0.1, 0, 0.1], "poses": [{"at": -99, "pose": "alarmed"}],
       "faces": [{"at": 0, "face": "panic", "mouth": "grimace", "extras": ["sweat-drop", "stress-lines"]}], "hold": {"hand": "R", "prop": "cigarette"}}],
     setOpts={"night": True}, beat="MECHANISM",
     fx=[{"type": "alarm", "pos": [0.0, 2.0, -0.1], "intensity": 25, "pulse": 6}])
shot("s23-hole", "w:105", "lavatory", "alarm-red",
     {"from": [-0.25, 1.15, 1.75], "to": [-0.05, 1.0, 1.4], "lookAt": [0.15, 0.82, 0.2], "lens": 35},
     [{"id": "smoker", "pos": [-0.22, 0, 0.32], "poses": [{"at": -99, "pose": "stand"}, {"at": "w:107", "pose": "push-flap", "impact": True}],
       "faces": [{"at": 0, "face": "panic", "mouth": "grimace", "extras": ["sweat-drop"], "look": 1}], "holds": [{"at": -99, "hand": "R", "prop": "cigarette"}, {"at": "w:108", "hand": "R", "prop": "none"}]}],
     setOpts={"cutaway": True, "night": True}, beat="MECHANISM",
     setState={"flapOpen": [{"at": 0, "v": 0}, {"at": "w:107", "v": 0, "ease": "step"}, {"at": "w:107+0.15", "v": 1, "dur": 0.15}]},
     fx=[{"type": "alarm", "pos": [0.0, 2.0, -0.1], "intensity": 20, "pulse": 5}], sfx=[{"at": "w:107", "name": "flap"}])
shot("s24-bin", "w:109", "lavatory", "lav-fluoro",
     {"from": [0.3, 0.92, 1.1], "to": [0.45, 0.75, 0.9], "lookAt": [0.4, 0.75, 0.25], "lookAtTo": [0.56, 0.52, 0.25], "lens": 35},
     setOpts={"cutaway": True}, look={"exposure": 1.25}, beat="MECHANISM",
     fx=[{"type": "cigarette", "path": [{"at": 0, "pos": [0.28, 0.78, 0.25]}, {"at": 0.55, "pos": [0.52, 0.62, 0.25], "ease": "inCubic"}, {"at": 0.75, "pos": [0.56, 0.58, 0.25], "ease": "outCubic"}], "spin": 3, "scale": 1.6}],
     sfx=[{"at": 0.55, "name": "rustle"}])
shot("s25-exploded", "w:113", "lavatory", "fluorescent-institutional",
     {"from": [0.0, 1.3, 1.65], "lookAt": [0.5, 0.88, 0.25], "lens": 35, "move": "arcRight"},
     setOpts={"cutaway": True}, setState={"towels": False}, beat="MECHANISM",
     fx=[{"type": "paperExplode", "at": "anchor:binTop", "start": "w:116", "count": 16, "spread": 0.7, "size": 0.085, "dur": 0.6}],
     sfx=[{"at": "w:116", "name": "paper"}])
shot("s26-spark", "w:121", "lavatory", "lav-night",
     {"from": [0.42, 0.84, 0.62], "to": [0.46, 0.8, 0.52], "lookAt": [0.57, 0.62, 0.25], "lens": 60},
     setOpts={"cutaway": True, "night": True}, beat="MECHANISM", dof={"focus": 0.36, "aperture": 0.015, "maxblur": 0.014},
     fx=[{"type": "glow", "pos": [0.56, 0.63, 0.24], "color": "#ff7a2a", "size": 0.012, "start": 0.0, "light": 0.5, "lightDist": 0.8},
         {"type": "sparkle", "points": [[0.55, 0.66, 0.26], [0.59, 0.64, 0.22], [0.53, 0.65, 0.2]], "color": "#ffb347", "size": 0.02, "start": 0.03}],
     look={"exposure": 1.3, "bloom": {"strength": 0.35}}, sfx=[{"at": 0.03, "name": "spark"}])
shot("s27-fire", "w:126", "lavatory", "lav-night",
     {"from": [-0.35, 1.25, 1.9], "lookAt": [0.65, 0.85, -0.05], "lens": 32, "move": "pushIn"},
     setOpts={"cutaway": True, "night": True}, beat="MECHANISM", charLight={"tint": "#ffb080"},
     fx=[{"type": "fire", "pos": [1.0, 0.55, -0.07], "start": 0.1, "grow": 1.2, "width": 0.3, "height": 0.6, "light": 7, "lightDist": 2.5},
         {"type": "fire", "pos": [0.57, 0.6, 0.25], "start": 0.0, "grow": 0.6, "width": 0.18, "height": 0.3, "light": 3, "embers": 8},
         {"type": "smoke", "style": "puff", "pos": [0.95, 1.1, -0.05], "count": 8, "life": 1.6, "size": 0.3, "rise": 0.5, "start": 0.4}],
     sfx=[{"at": 0.1, "name": "fire"}])
shot("s28-nobody", "w:130", "cabin", "cabin-night",
     {"from": [0.05, 1.42, 1.2], "lookAt": [0.0, 0.95, -1.6], "lens": 30, "move": "pushIn"},
     [pax("p1", "paxB", seat(1, 1, 0), pose="sleep", face="sleep"), pax("p2", "paxA", seat(1, -1, 0), pose="sleep", face="sleep", mouth="o"),
      pax("p3", "paxC", seat(2, 1, 0), pose="sleep", face="sleep"), pax("p4", "paxD", seat(3, -1, 0), pose="sleep", face="sleep")],
     setOpts=NIGHT, beat="MECHANISM", look={"exposure": 1.6}, sfx=[{"at": 0.25, "name": "snore"}])
shot("s29-sixmiles", "w:135", "sky", "night-cell-moon",
     {"from": [5.0, 1.2, 9.0], "to": [26.0, 9.0, 48.0], "lookAt": [0.5, 0.0, 0.0], "lookAtTo": [0.0, -8.0, 0.0], "lens": 35, "ease": "inOutCubic"},
     setOpts=NIGHT, beat="MECHANISM", sfx=[{"at": 0, "name": "whoosh-soft"}])
shot("s30-nowhere", "w:139", "cabin", "cabin-night",
     {"from": [0.6, 1.08, -1.02], "to": [0.61, 1.05, -0.86], "lookAt": [0.62, 1.02, -0.57], "lens": 40},
     setOpts=NIGHT, beat="MECHANISM", setState={"screen": {"alert": True}}, sfx=[{"at": 0.1, "name": "ding"}])
shot("s31-engineers", "w:144", "cabin", "cabin-day",
     {"from": [0.2, 1.38, -1.25], "lookAt": [-0.8, 1.12, 1.3], "lens": 35, "move": "pushIn"},
     [{"id": "engineer", "pos": [-0.45, 0, 0.92], "poses": [{"at": -99, "pose": "point", "side": "L"}, {"at": "w:147", "pose": "point", "side": "L", "pop": True}],
       "faces": [{"at": 0, "face": "happy", "mouth": "smile", "look": -1}, {"at": "w:147", "face": "smug", "mouth": "smirk"}], "hold": {"hand": "R", "prop": "clipboard"}}],
     setOpts=DAY, beat="MECHANISM", transitionIn={"type": "whipPan"}, camera_whip=True)
shot("s32-safeplace", "w:148", "cabin", "cabin-day",
     {"from": [-1.0, 1.2, 0.98], "to": [-1.1, 1.18, 1.04], "lookAt": [-1.16, 0.965, 1.36], "lens": 42, "move": "arcLeft"},
     setOpts=DAY, beat="MECHANISM", dof={"focus": 0.38, "aperture": 0.005, "maxblur": 0.007}, look={"bloom": {"strength": 0.55}},
     fx=[{"type": "sparkle", "points": [[-1.25, 1.07, 1.29], [-1.07, 1.06, 1.3], [-1.16, 0.95, 1.33]], "size": 0.035, "start": "w:149"},
         {"type": "dust", "box": [[-1.4, 0.8, 1.0], [-0.9, 1.3, 1.35]], "count": 30, "opacity": 0.4}], sfx=[{"at": "w:149", "name": "glint"}])

# ---------------- BUTTON ----------------
shot("s33-respect", "w:155", "cabin", "cabin-day",
     {"from": [-0.1, 1.35, -0.6], "lookAt": [-0.7, 1.15, 1.2], "lens": 35, "move": "pushIn"},
     [{"id": "rookie", "pos": [-0.35, 0, 0.9], "poses": [{"at": -99, "pose": "hand-on-chest"}, {"at": "w:157", "pose": "point", "side": "L"}],
       "faces": [{"at": 0, "face": "relieved", "mouth": "smile", "look": -1}, {"at": "w:157", "face": "neutral", "mouth": "smile", "look": -1}]}],
     setOpts=DAY, beat="BUTTON")
shot("s34-rules", "w:160", "cabin", "cabin-day",
     {"from": [0.1, 1.55, 1.05], "to": [-0.1, 1.5, 0.75], "lookAt": [0.0, 1.0, -2.2], "lens": 28, "move": "arcLeft"},
     [pax("p1", "paxB", seat(1, 1, 0), pose="hold-front", face="happy", mouth="smile", hold={"hand": "R", "prop": "magazine"}),
      pax("p2", "paxA", seat(1, -1, 0), face="neutral", mouth="smile"), pax("p3", "paxC", seat(2, 1, 0), face="happy", mouth="smile"),
      pax("p4", "paxD", seat(2, -1, 0), pose="hold-front", face="neutral", hold={"hand": "R", "prop": "cup"}),
      pax("p5", "captain", seat(3, -1, 0), face="happy", mouth="smile")],
     setOpts=DAY, beat="BUTTON", fx=[{"type": "dust", "box": [[-1.2, 0.6, -2.5], [1.2, 2.2, 0.8]], "count": 50}])
shot("s35-wont", "w:164", "cabin", "cabin-day",
     {"from": [0.6, 1.5, -2.45], "to": [0.4, 1.46, -2.05], "lookAt": [-0.5, 0.86, 1.2], "lens": 32},
     [{"id": "smoker", "pos": [-0.15, 0, 0.15], "poses": [{"at": -99, "pose": "hands-on-hips"}, {"at": "w:169", "pose": "point", "side": "L", "pop": True}],
       "faces": [{"at": 0, "face": "sly", "mouth": "smirk", "look": 1}, {"at": "w:169", "face": "smug", "mouth": "grin-teeth", "extras": ["sunglasses"]}]}],
     setOpts=DAY, beat="BUTTON")

for s in shots:
    s.pop("camera_whip", None)
# whip pan: previous shot whips out, this one whips in
for i, s in enumerate(shots):
    tin = s.get("transitionIn")
    if isinstance(tin, dict) and tin.get("type") == "whipPan":
        shots[i - 1]["camera"]["whipOut"] = {"dir": 1, "frames": 5}
        s["camera"]["whipIn"] = {"dir": 1, "frames": 5}

film = {
    "title": "Why Airplane Bathrooms Still Have Ashtrays",
    "fps": 30, "timing": "audio/timing.json", "duration": 61.0,
    "emphasis": [17, 91, 169],
    "stamp": {"target": ASHTRAY, "frames": 14},
    "cast": cast, "shots": shots,
}
json.dump(film, open(OUT, "w"), indent=1)
print(len(shots), "shots")
