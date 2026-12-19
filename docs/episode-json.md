# Episode JSON
```json
{
  "slug": "my-episode",
  "out": "my-episode.mp4",
  "narration": "narration.mp3",
  "wordTimings": "word-timings.json",
  "tail": 0.6,
  "scenes": [
    {"kind":"hookGrafting","start":0,"end":2.5,"title":"HOOK?","cam":"snapZoom"},
    {"kind":"vote","start":2.5,"end":5,"question":"OO o HINDI?"},
    {"kind":"payoff","start":5,"end":8,"title":"PAYOFF!","cam":"arc180"}
  ],
  "cues": [{"t":0.2,"type":"pop","gain":0.8}]
}
```
- Paths are relative to the episode JSON folder.
- `wordTimings`: `[{w,a,b}]` word, start sec, end sec — drives karaoke
  subtitles + mouth rhythm.
- Scene kinds: hookGrafting, graftingSteps, farmingMulch, farmingRecord,
  fishingAcclimatize, fishingHapa, vote, payoff, endCard (+ engine kinds).
- Scene opts: cam, title, sign, question, phase, speedLines, impact,
  emotion {kind,x,y,s}, thought {x,y,txt,s}, parallax, transition.
- `cues` optional; auto cue sheet is generated from scenes if omitted.
  Cue types: chime, pop, snip, splash, whoosh, boom, pluck, scratch.
