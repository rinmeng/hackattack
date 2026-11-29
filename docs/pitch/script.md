# Ultrasense pitch: 4-minute script for 6 presenters

The deck is the `/pitch` page of the app. Open it on the presenting laptop, press **F** for
fullscreen, and **N** on a second screen (or a quick peek) for presenter notes with a timer.
The timer starts on your first click. Clickers work too: they send PageDown and PageUp.
This script is also a page in the app, at `/script`, for rehearsing on your phone.

| Key          | Does                                       |
| ------------ | ------------------------------------------ |
| → Space PgDn | Next reveal or slide                       |
| ← PgUp       | Back                                       |
| D            | Open the live dashboard in a new tab       |
| N / F / T    | Presenter notes · fullscreen · reset timer |

## Who does what

| Presenter      | Owns                                  | On stage                            |
| -------------- | ------------------------------------- | ----------------------------------- |
| **P1 Host**    | Cold open, Mom radar bonus, close     | Center. Runs the clicker.           |
| **P2 Sonar**   | The dark-room question and the reveal | Center-left.                        |
| **P3 Tech**    | How it works                          | Center.                             |
| **P4 Demo**    | Live demo                             | By the sensor phone, ready to walk. |
| **P5 Alfred**  | Vacation mode and Alfred's lines      | Holding a phone like a call.        |
| **P6 Privacy** | Plays "you" on the call, then privacy | Next to P5.                         |

The sections add up to exactly 4:00, so aim to finish at about 3:55. When the notes timer
turns red, you're more than five seconds behind the plan: skip the lines marked _optional_.

## How we talk about the sound

We explain Ultrasense with **sonar** and the **Doppler effect** only. We never mention the
tone's frequency, so the talk stays on what it does rather than on side questions (pets and
so on).

- Say: _sonar_, _sound_, _echo_, _Doppler effect_, _like a bat_, _like a police speed gun_.
- Don't say: any number in hertz or kilohertz, _ultrasonic_, _high-pitched_, _a tone you can't
  hear_, or anything about who can or can't hear it.
- Keep the sensor phone's screen off the projector (it shows the frequency), and don't show
  the landing page during the pitch (its hero and "How it works" list it too). The dashboard
  is fine.
- If someone asks anyway, use the answers in the Q&A table and move on.

---

## 0:00–0:30 · P1 · Hands up (slide 1)

_Walk out. No "hi, we're team…". Raise your own hand as you ask._

> **Raise your hand if there's an old phone sitting in a drawer at home right now.**

_Look around, react to how many there are._

> Look at that. That's a lot of perfectly good hardware doing nothing.

**→ click**

> **Now keep your hand up if you'd be happy putting a camera in your bedroom.**

_Wait for the hands to drop. Smile._

> Yeah. That's the gap. Everyone has the hardware, nobody wants the camera.

**→ click** ("Old phone ✓ · camera ✗")

> So what if that old phone could watch your room… without ever seeing it?
> _(to P2)_ Let's do a quick test.

## 0:30–1:00 · P2 · Seeing in the dark (slide 2)

> Quick one. **Hands up if you think your phone can't tell you're in a pitch-black room
> without its camera.** _(most hands)_

**→ click**

> Okay. Then how does a **bat** catch a moth in total darkness?

_Let them shout it out ("echolocation!", "sonar!"). If nobody does, answer it yourself._

**→ click**

> **Sonar.** It sends out sound and listens for the echo. And your old phone has everything a
> bat has: a speaker and a microphone.

## 1:00–1:10 · P2 · Ultrasense (slide 3)

**→ click**

> So we gave it a job. This is **Ultrasense**: your old phone is now a sonar.

_Hand over to P3._

## 1:10–1:50 · P3 · How it works (slide 4)

> Here's the whole trick, fifty times a second.
>
> **Sonar:** the phone sends out sound, and the microphone catches the echo off everything in
> the room: the walls, the bed, you.
>
> **Doppler:** when something moves, its echo changes. Walls and furniture don't move, so
> their echoes never change, and the phone ignores them. Only motion shows up.
>
> It's the same trick police use to catch speeders with a speed gun, just with sound
> instead of radio. And it never takes a single picture.

_Optional:_ "When you set it up, it first listens to the room for 30 seconds, so the fridge
humming doesn't count as a burglar."

## 1:50–2:40 · P4 · Live demo (slide 5)

_Before the pitch: phone on the table, `/sensor` open and already scanned, volume up. The
dashboard is open in a tab (press **D** if not)._

> Talk is cheap, so let's catch one of us. That old phone on the table is the sensor. That's
> all it is: a web page, no app.

**Press D** (or switch to the dashboard tab).

> This is the dashboard. That line is the sonar. Watch it when I walk toward the phone.

_Walk slowly toward the phone, then back. Point at the screen._

> Up means toward, down means away. And when it's sure something moved…

_The "Was this you?" alert pops up._

> …it asks: **was this you?** I say "Not me", and it's logged.

_Click "Not me". Switch back to the deck tab._

**If the demo fails:** "Live demos, right? Here's one we recorded earlier." Play
`ultrasense-pitch-v2.mp4` from **0:25 to 0:32** (the dashboard alert), then carry on. Don't
use 0:14–0:25: that part names the frequency.

## 2:40–3:15 · P5 + P6 · Alfred calls you (slide 6)

> Quick one: **who here has gone on holiday and wondered, halfway through, if everything's
> okay at home?** _(hands)_ Same.
>
> Turn on vacation mode, and if a sensor picks something up while you're away, Ultrasense
> doesn't just send a notification. It **calls you**. Meet Alfred.

_P5 lifts a phone to their ear. P6 "answers" theirs._

**→ click** (P5 as Alfred, warm and calm)

> "Hey, it's Alfred with Ultrasense. We noticed movement in the living room while vacation
> mode's on. Quick check: are you safe right now?"

**→ click** (P6 as you, relaxed)

> "Yeah, I'm fine. That was probably the cat."

**→ click** (P5 as Alfred)

> "Gotcha. I'll treat that as a false alarm. Sensors stay on. Talk soon."

_P5, back to the audience:_

> It's a real back-and-forth conversation, not a robocall menu. And if you say you're not
> safe, it tells you to call emergency services and logs everything.

**Live option** (only if it worked in rehearsal): skip the acted lines, press **Test call**
on the dashboard's vacation card, and let P6's phone ring on speaker.

## 3:15–3:35 · P6 · Private by design (slide 7)

**→ click**

> And here's why you'd actually let this into your home.
> **Zero** cameras. **Zero** seconds of audio recorded: each phone turns sound into a few
> numbers every tenth of a second, so there's nothing to leak. Sensing stays on your own
> network. And it costs **nothing** in new hardware.
>
> Calls only go out when you switch vacation mode on.

## 3:35–3:50 · P1 · Bonus: Mom radar (slide 8)

**→ click**

> One bonus use case, from a friend who games a little too late at night. Put the phone in
> the hallway…

**→ click**

> …and when someone heads for your door, your screen lights up. Alt-tab. Crisis averted.

_Let them laugh. Don't explain the joke._

## 3:50–4:00 · Everyone · Close (slide 9)

**→ click.** _All six step forward._

> **Give the phone in your drawer a new job.** We're Ultrasense. Questions?

**→ click** to leave the Q&A facts slide up behind you.

---

## Q&A: who takes what

Answer in one or two sentences, then stop. The owner answers; anyone else adds at most one line.

| Question                                  | Owner | Answer                                                                                                                    |
| ----------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------- |
| Does it record what I say?                | P6    | No. It never stores or sends audio, only a few numbers per tenth of a second (levels and the sonar's motion score).       |
| Does it make noise? Can pets hear it?     | P3    | It runs quietly in the background at low volume. We haven't tested it with pets yet; it's on our list. Then move on.      |
| Does it work through walls?               | P3    | No. The echoes don't make it through walls, so it's one sensor per room. That's also part of the privacy story.           |
| What about pets and false alarms?         | P4    | A moving pet is motion, so it can trigger. That's why it asks "Was this you?": you answer, and it's logged.               |
| What devices work?                        | P4    | Anything with a speaker, a mic and a modern browser over HTTPS. No app. Old Android phones and laptops are the easy case. |
| How is it different from a motion sensor? | P1    | No new hardware, no camera, and it tells you direction (toward or away), using a phone you already own.                   |
| Is Alfred a real person? Which AI?        | P5    | It's a voice agent: an LLM writes the replies and a text-to-speech voice speaks them over a normal phone call (Twilio).   |
| What happens to the call data?            | P5    | Calls only happen with vacation mode on; the alert and your answer are logged on your dashboard.                          |
| What's the range?                         | P3    | Room scale: a few metres. We haven't measured an exact range yet. _(Don't invent a number.)_                              |
| Business model / what's next?             | P1    | _Agree as a team before the pitch._                                                                                       |

If someone asks for the exact frequency: "It's a quiet sound most people won't notice. Happy
to go through the details after." Then take the next question.

If nobody knows: "Good question. We haven't measured that yet, but we'd love to talk after."

## Rehearsal checklist

- [ ] Run the whole thing twice with a timer. Target 3:55.
- [ ] Everyone reads "How we talk about the sound" above. No frequencies on stage.
- [ ] Sensor phone charged, on `/sensor` over HTTPS, scanned in the actual room, volume up.
      See [the runbook](../planning/night-watch/runbook.md).
- [ ] Dashboard open in a second tab; know the shortcut back to the deck.
- [ ] `ultrasense-pitch-v2.mp4` on the desktop as the demo fallback.
- [ ] Alfred live call: only if Twilio works on the venue Wi-Fi. Otherwise act it out.
- [ ] Agree the "business model / what's next" answer.
- [ ] Alfred (vacation calls) comes from PR #17. Make sure it's merged and deployed if you show
      it live; the acted version works either way.
