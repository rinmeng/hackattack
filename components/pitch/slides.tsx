import Link from 'next/link';

import { BellRing, Phone, Radar } from 'lucide-react';

import { PhoneSonarIcon } from '@/components/PhoneSonarIcon';

import { TopographyBackground } from '@/components/animate-ui/backgrounds/topography';
import { Text } from '@/components/Text';
import { Button } from '@/components/ui';
import { SONAR_TICK_MS } from '@/lib/night-watch/constants';
import { cn } from '@/lib/utils';

// The pitch explains sonar and the Doppler effect but never names the tone's frequency
// (see docs/pitch/script.md), so no slide shows Hz figures.
const checksPerSecond = 1000 / SONAR_TICK_MS;

export interface PitchSlide {
  id: string;
  /** Short name, shown in the presenter notes. */
  title: string;
  presenter: string;
  /** Planned window in seconds from the start of the pitch. */
  start: number;
  end: number;
  /** Extra reveals on this slide before the next one (0 = none). */
  steps: number;
  /** What to say and do; the full script is docs/pitch/script.md. */
  notes: string[];
  render: (step: number) => React.ReactNode;
}

/** Fades in once `step` reaches `at`; keeps its space so the layout doesn't jump. */
function Step({
  step,
  at,
  children,
  className,
}: {
  step: number;
  at: number;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'transition-[opacity,translate] duration-500',
        step >= at ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0',
        className
      )}
    >
      {children}
    </div>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <Text
      as='p'
      variant='muted'
      size='lg'
      className='font-mono tracking-[0.2em] uppercase'
    >
      {children}
    </Text>
  );
}

function Backdrop() {
  return (
    <>
      <TopographyBackground
        aria-hidden
        interactive={false}
        speed={0.5}
        levels={18}
        className='pointer-events-none absolute! inset-0 -z-10 text-muted-foreground
          opacity-25 mask-[radial-gradient(ellipse_at_center,black_35%,transparent_80%)]'
      />
      <div
        aria-hidden
        className='pointer-events-none absolute inset-x-0 top-0 -z-10 h-[36rem]
          bg-[radial-gradient(ellipse_at_top,var(--color-primary)_0%,transparent_60%)]
          opacity-15'
      />
    </>
  );
}

function Bubble({ who, children }: { who: 'Alfred' | 'You'; children: React.ReactNode }) {
  const alfred = who === 'Alfred';
  return (
    <div className={cn('flex flex-col gap-2', alfred ? 'items-start' : 'items-end')}>
      <Text as='span' variant='muted' size='sm' className='font-mono tracking-[0.2em]'>
        {alfred ? 'ALFRED · ULTRASENSE' : 'YOU'}
      </Text>
      <Text
        as='p'
        size='xxl'
        className={cn(
          'max-w-2xl border px-6 py-4 font-medium',
          alfred ? 'bg-card' : 'bg-primary text-primary-foreground'
        )}
      >
        {children}
      </Text>
    </div>
  );
}

/** A phone sending out sonar rings, with a sample alert. No frequency shown. */
function SonarVisual() {
  return (
    <div
      aria-hidden
      className='relative mx-auto aspect-square w-full max-w-md select-none'
    >
      {[0.35, 0.6, 0.85].map((size) => (
        <div
          key={size}
          className='absolute inset-0 m-auto rounded-full border border-dashed
            border-border'
          style={{ width: `${size * 100}%`, height: `${size * 100}%` }}
        />
      ))}
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className='sonar-ring absolute inset-0 rounded-full border-2
            border-foreground/40'
          style={{ animationDelay: `${i * 0.9}s` }}
        />
      ))}
      <div
        className='absolute inset-0 m-auto flex size-20 items-center justify-center
          rounded-2xl border bg-card shadow-lg'
      >
        <PhoneSonarIcon className='size-9' />
      </div>
      <div
        className='fade-in-from-right absolute right-0 bottom-4 w-64 rounded-2xl border
          bg-card/95 p-4 shadow-xl delay-[600ms]'
      >
        <Text as='p' variant='label' size='lg'>
          Was this you?
        </Text>
        <Text as='p' variant='muted' size='sm' className='mb-3'>
          Living room · movement toward the sensor
        </Text>
        <div className='grid grid-cols-2 gap-2 text-center text-sm font-medium'>
          <div className='rounded-full bg-primary py-1.5 text-primary-foreground'>
            Yes, me
          </div>
          <div className='rounded-full border py-1.5'>Not me</div>
        </div>
      </div>
    </div>
  );
}

export const PITCH_SLIDES: PitchSlide[] = [
  {
    id: 'hands',
    title: 'Hands up',
    presenter: 'P1 · Host',
    start: 0,
    end: 30,
    steps: 2,
    notes: [
      'Walk out, no intro. Ask Q1 and raise your own hand.',
      '→ Q2: “Keep it up if you’d put a camera in your bedroom.” Wait for the hands to drop.',
      '→ “That gap, between the phone in your drawer and the camera you don’t want, is our pitch.”',
    ],
    render: (step) => (
      <div className='flex flex-col items-center gap-12 text-center'>
        <Backdrop />
        <Text
          variant='hd-xxl'
          className='fade-in-from-bottom max-w-5xl tracking-tight lg:text-7xl'
        >
          Raise your hand if there’s an old phone in your drawer.
        </Text>
        <Step step={step} at={1}>
          <Text as='p' variant='muted' className='text-3xl lg:text-4xl'>
            Keep it up if you’d put a camera in your bedroom.
          </Text>
        </Step>
        <Step step={step} at={2}>
          <Text as='p' className='font-mono text-2xl tracking-[0.2em] uppercase'>
            Old phone ✓ · camera ✗
          </Text>
        </Step>
      </div>
    ),
  },
  {
    id: 'dark',
    title: 'Seeing in the dark',
    presenter: 'P2 · Sonar',
    start: 30,
    end: 60,
    steps: 2,
    notes: [
      'Q: “Hands up if you think your phone can’t tell you’re in a dark room without its camera.” Most hands.',
      '→ “Then how does a bat catch a moth in total darkness?” Let them shout it out.',
      '→ “Sonar. It sends out sound and listens for the echo. And your old phone has everything a bat has.”',
    ],
    render: (step) => (
      <div className='flex flex-col items-center gap-12 text-center'>
        <Eyebrow>Quick question</Eyebrow>
        <Text
          variant='hd-xxl'
          className='fade-in-from-bottom max-w-5xl tracking-tight lg:text-7xl'
        >
          Can your phone tell you’re in a pitch-black room, without its camera?
        </Text>
        <Step step={step} at={1}>
          <Text as='p' variant='muted' className='text-3xl lg:text-4xl'>
            How does a bat catch a moth in total darkness?
          </Text>
        </Step>
        <Step step={step} at={2}>
          <Text as='p' className='max-w-4xl text-3xl lg:text-4xl'>
            <span className='font-semibold'>Sonar.</span> A speaker and a microphone. Your
            old phone has both.
          </Text>
        </Step>
      </div>
    ),
  },
  {
    id: 'reveal',
    title: 'Ultrasense',
    presenter: 'P2 · Sonar',
    start: 60,
    end: 70,
    steps: 0,
    notes: [
      '“So we turned your old phone into a sonar. This is Ultrasense.” Hand over to P3.',
    ],
    render: () => (
      <div className='flex flex-col items-center gap-8 text-center'>
        <Backdrop />
        <div className='fade-in-from-bottom flex items-center gap-4'>
          <Radar className='size-16 lg:size-20' />
          <Text as='span' className='text-6xl font-bold tracking-tight lg:text-8xl'>
            Ultrasense
          </Text>
        </div>
        <Text
          variant='hd-xxl'
          className='fade-in-from-bottom tracking-tight delay-[300ms] lg:text-7xl'
        >
          Your old phone is now a sonar.
        </Text>
        <Text
          as='p'
          variant='muted'
          className='fade-in-from-bottom text-3xl delay-[600ms]'
        >
          Camera-free home sensors from devices you already own.
        </Text>
      </div>
    ),
  },
  {
    id: 'how',
    title: 'How it works',
    presenter: 'P3 · Tech',
    start: 70,
    end: 110,
    steps: 0,
    notes: [
      'Walk the three tiles left to right, one sentence each.',
      'Close on: “And it never takes a single picture.”',
      'Never name a frequency or call it high-pitched. If asked, see the Q&A in the script.',
    ],
    render: () => (
      <div className='flex flex-col gap-12'>
        <div className='flex flex-col gap-4'>
          <Eyebrow>How it works</Eyebrow>
          <Text variant='hd-xxl' className='tracking-tight lg:text-7xl'>
            It listens for echoes.
          </Text>
        </div>
        <div className='grid grid-cols-3 gap-6'>
          {[
            {
              figure: 'Sonar',
              text: 'The phone sends out sound and catches the echo off everything in the room.',
            },
            {
              figure: 'Doppler',
              text: 'When something moves, its echo changes. Walls don’t move, so they don’t count.',
            },
            {
              figure: `${checksPerSecond}× / s`,
              text: 'It checks the echo again and again, so it catches movement as it happens.',
            },
          ].map((tile, i) => (
            <div
              key={tile.figure}
              className={cn(
                'fade-in-from-bottom flex flex-col gap-4 border bg-card p-8',
                i === 1 && 'delay-[200ms]',
                i === 2 && 'delay-[400ms]'
              )}
            >
              <Text as='p' className='font-mono text-4xl font-semibold lg:text-5xl'>
                {tile.figure}
              </Text>
              <Text as='p' variant='muted' className='text-2xl'>
                {tile.text}
              </Text>
            </div>
          ))}
        </div>
        <Text as='p' className='fade-in-from-bottom text-3xl delay-[600ms]'>
          And it never takes a single picture.
        </Text>
      </div>
    ),
  },
  {
    id: 'demo',
    title: 'Live demo',
    presenter: 'P4 · Demo',
    start: 110,
    end: 160,
    steps: 0,
    notes: [
      'Phone on the table running /sensor, already scanned. Press D to open the dashboard.',
      'Walk toward the phone: point at the live trace going up (toward), then away (down).',
      'Stop at the phone: the “Was this you?” alert pops. Click “Not me” to show the log.',
      'If the demo fails: “Live demos, right?” and play ultrasense-pitch-v2.mp4 from 0:25 to 0:32 (the alert). Not 0:14: it names the frequency.',
    ],
    render: () => (
      <div className='grid grid-cols-[1fr_1.1fr] items-center gap-16'>
        <SonarVisual />
        <div className='flex flex-col gap-8'>
          <Eyebrow>Live demo</Eyebrow>
          <Text variant='hd-xxl' className='tracking-tight lg:text-7xl'>
            Watch it catch one of us.
          </Text>
          <ol className='flex flex-col gap-4'>
            {[
              {
                icon: PhoneSonarIcon,
                text: 'An old phone on the table runs the sensor page.',
              },
              { icon: Radar, text: 'It scanned this room’s noise for 30 seconds.' },
              {
                icon: BellRing,
                text: 'Someone walks in. The dashboard asks: “Was this you?”',
              },
            ].map(({ icon: Icon, text }, i) => (
              <li
                key={text}
                className={cn(
                  'fade-in-from-right flex items-center gap-4 border bg-card p-5',
                  i === 1 && 'delay-[200ms]',
                  i === 2 && 'delay-[400ms]'
                )}
              >
                <Icon className='size-7 shrink-0' />
                <Text as='span' size='xxl'>
                  {text}
                </Text>
              </li>
            ))}
          </ol>
          <Button
            size='lg'
            className='w-fit text-lg'
            nativeButton={false}
            render={<Link href='/dashboard' target='_blank' />}
          >
            Open the live dashboard (D)
          </Button>
        </div>
      </div>
    ),
  },
  {
    id: 'alfred',
    title: 'Alfred calls you',
    presenter: 'P5 · Alfred (P6 plays “you”)',
    start: 160,
    end: 195,
    steps: 3,
    notes: [
      'Ask: “Who here has gone on holiday and wondered if everything’s okay at home?”',
      '“Turn on vacation mode, and if a sensor trips, Ultrasense calls your phone. Meet Alfred.”',
      '→ P5 reads Alfred’s line. → P6 answers as you. → P5 reads Alfred’s reply.',
      'Live option: the dashboard’s Test call button rings P6’s phone on speaker. Only if it worked in rehearsal.',
    ],
    render: (step) => (
      <div className='grid grid-cols-[1.3fr_1fr] items-center gap-16'>
        <div className='flex flex-col gap-8'>
          <div className='flex flex-col gap-4'>
            <Eyebrow>Vacation mode</Eyebrow>
            <Text variant='hd-xxl' className='tracking-tight lg:text-7xl'>
              Away from home? Alfred calls you.
            </Text>
          </div>
          <div className='flex flex-col gap-6'>
            <Step step={step} at={1}>
              <Bubble who='Alfred'>
                Hey, it’s Alfred with Ultrasense. We noticed movement in the living room
                while vacation mode’s on. Quick check: are you safe right now?
              </Bubble>
            </Step>
            <Step step={step} at={2}>
              <Bubble who='You'>Yeah, I’m fine. That was probably the cat.</Bubble>
            </Step>
            <Step step={step} at={3}>
              <Bubble who='Alfred'>
                Gotcha. I’ll treat that as a false alarm. Sensors stay on. Talk soon.
              </Bubble>
            </Step>
          </div>
        </div>
        <div
          className='fade-in-from-right mx-auto flex aspect-[9/18] w-full max-w-sm
            flex-col items-center gap-6 border-8 border-border bg-card p-10'
        >
          <Text
            as='span'
            variant='muted'
            size='sm'
            className='font-mono tracking-[0.2em]'
          >
            INCOMING CALL
          </Text>
          <div className='relative mt-10 flex size-32 items-center justify-center'>
            {step === 0 &&
              [0, 1].map((i) => (
                <span
                  key={i}
                  className='sonar-ring absolute inset-0 rounded-full border-2
                    border-foreground/50'
                  style={{ animationDelay: `${i * 1.2}s`, animationDuration: '2.4s' }}
                />
              ))}
            <div className='flex size-28 items-center justify-center border bg-background'>
              <Radar className='size-14' />
            </div>
          </div>
          <Text as='span' className='text-4xl font-bold'>
            Alfred
          </Text>
          <Text as='span' variant='muted' size='lg'>
            {step === 0 ? 'Ultrasense · ringing…' : 'Connected'}
          </Text>
          <div className='flex-1' />
          <div
            className='flex size-20 items-center justify-center rounded-full
              bg-destructive'
          >
            <Phone className='size-9 rotate-[135deg] text-white' />
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'privacy',
    title: 'Private by design',
    presenter: 'P6 · Privacy',
    start: 195,
    end: 215,
    steps: 0,
    notes: [
      'One beat per tile. Land “zero seconds of audio recorded” hardest.',
      '“It turns sound into a few numbers every tenth of a second. There’s nothing to leak.”',
      'Calls only go out when you turn vacation mode on.',
    ],
    render: () => (
      <div className='flex flex-col gap-12'>
        <Text variant='hd-xxl' className='tracking-tight lg:text-7xl'>
          Private by design.
        </Text>
        <div className='grid grid-cols-4 gap-6'>
          {[
            { figure: '0', text: 'cameras' },
            { figure: '0 s', text: 'of audio recorded' },
            { figure: 'LAN', text: 'sensing stays on your network' },
            { figure: '$0', text: 'of new hardware' },
          ].map((tile, i) => (
            <div
              key={tile.text}
              className={cn(
                'fade-in-from-bottom flex flex-col gap-3 border bg-card p-8',
                ['', 'delay-[150ms]', 'delay-[300ms]', 'delay-[450ms]'][i]
              )}
            >
              <Text as='p' className='font-mono text-6xl font-semibold'>
                {tile.figure}
              </Text>
              <Text as='p' variant='muted' className='text-2xl'>
                {tile.text}
              </Text>
            </div>
          ))}
        </div>
        <Text as='p' variant='muted' size='xl'>
          Vacation calls go out only when you turn vacation mode on.
        </Text>
      </div>
    ),
  },
  {
    id: 'bonus',
    title: 'Bonus: Mom radar',
    presenter: 'P1 · Host',
    start: 215,
    end: 230,
    steps: 1,
    notes: [
      '“One bonus use case, from a friend who games a little too late.”',
      'Phone in the hallway → alert on the gaming PC → “Alt-tab. Crisis averted.” Let them laugh, move on.',
    ],
    render: (step) => (
      <div className='flex flex-col items-center gap-10 text-center'>
        <Eyebrow>Bonus use case</Eyebrow>
        <Text variant='hd-xxl' className='fade-in-from-bottom tracking-tight lg:text-8xl'>
          Mom radar.
        </Text>
        <div
          className='fade-in-from-bottom flex w-full max-w-3xl items-center gap-4 border-2
            border-foreground bg-card p-6 text-left delay-[300ms]'
        >
          <BellRing className='size-10 shrink-0' />
          <div>
            <Text as='p' className='text-3xl font-semibold'>
              Movement in the hallway
            </Text>
            <Text as='p' variant='muted' size='xl'>
              Toward the sensor · Was this you?
            </Text>
          </div>
        </div>
        <Step step={step} at={1}>
          <Text
            as='p'
            className='font-mono text-4xl font-semibold tracking-[0.1em] uppercase'
          >
            Alt-tab. Crisis averted.
          </Text>
        </Step>
      </div>
    ),
  },
  {
    id: 'close',
    title: 'Close',
    presenter: 'P1 · Host (everyone steps in)',
    start: 230,
    end: 240,
    steps: 0,
    notes: [
      'Everyone steps forward. “Give the phone in your drawer a new job. We’re Ultrasense. Questions?”',
      'Then → the Q&A facts slide stays up behind you.',
    ],
    render: () => (
      <div className='flex flex-col items-center gap-10 text-center'>
        <Backdrop />
        <div className='fade-in-from-bottom flex items-center gap-4'>
          <Radar className='size-14 lg:size-16' />
          <Text as='span' className='text-5xl font-bold tracking-tight lg:text-7xl'>
            Ultrasense
          </Text>
        </div>
        <Text
          variant='hd-xxl'
          className='fade-in-from-bottom tracking-tight delay-[300ms] lg:text-7xl'
        >
          Give the phone in your drawer a new job.
        </Text>
        <Text
          as='p'
          className='fade-in-from-bottom font-mono text-4xl tracking-[0.2em]
            delay-[600ms]'
        >
          QUESTIONS?
        </Text>
      </div>
    ),
  },
  {
    id: 'faq',
    title: 'Q&A facts (backup)',
    presenter: 'Whoever owns the question',
    start: 240,
    end: 240,
    steps: 0,
    notes: ['Who answers what is in docs/pitch/script.md under “Q&A”.'],
    render: () => (
      <div className='flex flex-col gap-10'>
        <Eyebrow>Quick facts</Eyebrow>
        <div className='grid grid-cols-3 gap-6'>
          {[
            [
              'Does it record audio?',
              'No. Each sensor turns sound into a few numbers every 100 ms.',
            ],
            ['Does it work in the dark?', 'Yes. It’s sound, not light.'],
            [
              'What can be a sensor?',
              'Anything with a speaker, a mic and a browser. No app to install.',
            ],
            [
              'What about pets?',
              'They move, so they count. Answer “Was this you?” and it’s logged.',
            ],
            [
              'Through walls?',
              'No. The echoes don’t make it through walls, so it’s one sensor per room.',
            ],
            [
              'Background noise?',
              'Each sensor scans its room’s noise for 30 s before it starts.',
            ],
          ].map(([q, a]) => (
            <div key={q} className='flex flex-col gap-3 border bg-card p-6'>
              <Text as='p' className='text-2xl font-semibold'>
                {q}
              </Text>
              <Text as='p' variant='muted' size='xl'>
                {a}
              </Text>
            </div>
          ))}
        </div>
      </div>
    ),
  },
];
