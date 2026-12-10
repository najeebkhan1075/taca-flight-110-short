# TACA Flight 110 picture/sound timeline. DUR is measured voice.wav.
import json, os, wave
FPS=30
_HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(_HERE)
VOICE=os.path.join(ROOT,"voice","voice.wav")
def _voice_dur():
    with wave.open(VOICE,"rb") as w: return w.getnframes()/w.getframerate()
DUR=_voice_dur(); TOTAL=int(round(DUR*FPS)); fr=lambda f:f/FPS
WORDS=json.load(open(os.path.join(ROOT,"voice","words.json"),encoding="utf-8"))
def word_start(word,occurrence=0):
    return float([w for w in WORDS if w["word"]==word][occurrence]["start"])
def word_end(word,occurrence=0):
    return float([w for w in WORDS if w["word"]==word][occurrence]["end"])
SENT={0:0.0,1:3.9,2:9.061,3:11.648,4:15.927,5:19.397,6:22.515,7:25.557,8:27.337,9:29.319,10:33.295,11:34.596,12:37.764,13:41.688,14:45.941,15:48.277,16:53.791,17:57.464,18:60.606}
HOOK_END=SENT[1]; SETTING_END=SENT[4]; HOOP=SENT[4]; SLIP=21.502
BURST=SENT[8]; BURST_SENT=SENT[9]; BLAST=40.237; WALL=SENT[16]
GALLONS=SENT[9]; WAVE=36.041; TEA=SENT[3]; WAKE=SENT[17]; SNAP=25.014
DIED2=SENT[18]; LUCKILY=SENT[8]; UNLUCKY=SENT[9]; VAT=SENT[15]; HOOPS=SENT[15]
STRAIN=49.539; BALLOON=SENT[14]; POP=46.638; AFTER=SENT[16]; CENTURY=SENT[18]
THEATRE=SENT[18]; STILL=SENT[18]; END=DUR
QUAKE=25.014  # "flamed out" music dead stop
DROPOUT_START=QUAKE; RETURN=SENT[8]; CRASH=SNAP; BOWL_ANALOGY=SENT[15]; LAKE=SENT[18]
SECTIONS=[("hook",0.0,HOOK_END),("setting",HOOK_END,SETTING_END),("action",SETTING_END,QUAKE),("dropout",QUAKE,RETURN),("return",RETURN,BOWL_ANALOGY),("bowl",BOWL_ANALOGY,AFTER),("consequence",AFTER,LAKE),("callback",LAKE,DUR)]
def words(path): return json.load(open(path,encoding="utf-8"))
