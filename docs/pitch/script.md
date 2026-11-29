# Ultrasense pitch: 4-minute script for 6 presenters

The deck is the `/pitch` page of the app. Open it on the presenting laptop, press **F** for
fullscreen, and **N** on a second screen (or a quick peek) for presenter notes with a timer.
The timer starts on your first click. Clickers work too: they send PageDown and PageUp.

| Key           | Does                                       |
| ------------- | ------------------------------------------ |
| → Space PgDn  | Next reveal or slide                       |
| ← PgUp        | Back                                       |
| 1 / 2 / 3 / S | Tone slide: play 12, 17 or 19 kHz, or stop |
| D             | Open the live dashboard in a new tab       |
| N / F / T     | Presenter notes · fullscreen · reset timer |

## Who does what

| Presenter      | Owns                                  | On stage                            |
| -------------- | ------------------------------------- | ----------------------------------- |
| **P1 Host**    | Cold open, Mom radar bonus, close     | Center. Runs the clicker.           |
| **P2 Sound**   | The hearing test and the reveal       | Next to the laptop (keys 1, 2, 3).  |
| **P3 Tech**    | How it works                          | Center, hands free for the wave.    |
| **P4 Demo**    | Live demo                             | By the sensor phone, ready to walk. |
| **P5 Alfred**  | Vacation mode and Alfred's lines      | Holding a phone like a call.        |
| **P6 Privacy** | Plays "you" on the call, then privacy | Next to P5.                         |

The sections add up to exactly 4:00, so aim to finish at about 3:55. When the notes timer
turns red, you're more than five seconds behind the plan: skip the lines marked _optional_.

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

## 0:30–1:00 · P2 · Can you hear this? (slide 2)

> We need your ears for ten seconds. Hands up if you can hear this.

**Press 1** (12 kHz). _Hands go up everywhere._

> Easy. Keep your hand up as long as you can still hear it.

**Press 2** (17 kHz). _Hands drop, mostly older ones._

> Oh, some of you just found out how old your ears are. _(pause for the laugh)_

**Press 3** (19 kHz).

> And now? _(almost nobody)_ Almost nobody. But a phone's microphone hears that perfectly.

**→ click** (the reveal line)

## 1:00–1:10 · P2 · Ultrasense (slide 3)

**→ click**

> So we turned that sound into a sensor. This is **Ultrasense**: your old phone is now a sonar.

_Hand over to P3._

## 1:10–1:50 · P3 · How it works (slide 4)

> Three things happen, fifty times a second.
>
> One: the phone's speaker plays a tone between 18 and 20.5 kilohertz. You just proved you
> can't hear it.
>
> Two: that tone is about 1.8 centimetres long, so it bounces off a hand, a body, a door.
>
> Three: the mic listens to the echo. When something moves toward the phone, the echo's pitch
> goes up, the same Doppler effect as a passing ambulance. A slow walk shifts it by about
> 89 hertz. Walls and furniture don't move, so they're invisible to it. Only motion shows up.

**→ click** ("Everyone, wave at us.")

> Everyone, wave at us. _(wave back)_ If a sensor were in this room, it just caught all of
> that. And it didn't take a single picture.

_Optional:_ "It also scans the room's own noise for 30 seconds first, so the fridge doesn't
count as a burglar."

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
`ultrasense-pitch-v2.mp4` from 0:14 to 0:25, then carry on.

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
| Can my dog hear it? Does it hurt?         | P3    | Some pets can hear that range, so the sensor plays the tone at a low volume. We haven't tested it with pets yet.          |
| Does it work through walls?               | P3    | No. High-pitched sound barely gets through walls, so it's one sensor per room. That's also part of the privacy story.     |
| What about pets and false alarms?         | P4    | A moving pet is motion, so it can trigger. That's why it asks "Was this you?": you answer, and it's logged.               |
| What devices work?                        | P4    | Anything with a speaker, a mic and a modern browser over HTTPS. No app. Old Android phones and laptops are the easy case. |
| How is it different from a motion sensor? | P1    | No new hardware, no camera, and it tells you direction (toward or away), using a phone you already own.                   |
| Is Alfred a real person? Which AI?        | P5    | It's a voice agent: an LLM writes the replies and a text-to-speech voice speaks them over a normal phone call (Twilio).   |
| What happens to the call data?            | P5    | Calls only happen with vacation mode on; the alert and your answer are logged on your dashboard.                          |
| What's the range?                         | P3    | Room scale: a few metres. We haven't measured an exact range yet. _(Don't invent a number.)_                              |
| Business model / what's next?             | P1    | _Agree as a team before the pitch._                                                                                       |

If nobody knows: "Good question. We haven't measured that yet, but we'd love to talk after."

## Rehearsal checklist

- [ ] Run the whole thing twice with a timer. Target 3:55.
- [ ] **Room speakers at 19 kHz:** some projector speakers can't play it at all. If 17 kHz is
      silent too, use the laptop's own speakers.
- [ ] Sensor phone charged, on `/sensor` over HTTPS, scanned in the actual room, volume up.
      See [the runbook](../planning/night-watch/runbook.md).
- [ ] Dashboard open in a second tab; know the shortcut back to the deck.
- [ ] `ultrasense-pitch-v2.mp4` on the desktop as the demo fallback.
- [ ] Alfred live call: only if Twilio works on the venue Wi-Fi. Otherwise act it out.
- [ ] Agree the "business model / what's next" answer.
- [ ] Alfred (vacation calls) comes from PR #17. Make sure it's merged and deployed if you show
      it live; the acted version works either way.
