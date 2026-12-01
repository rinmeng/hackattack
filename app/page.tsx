import Link from 'next/link';

import {
  ArrowRight,
  BellRing,
  Bot,
  CameraOff,
  ChevronDown,
  GitBranch,
  HardDrive,
  MicOff,
  PhoneCall,
  Radar,
  Radio,
  ScanLine,
  Smartphone,
  Wifi,
} from 'lucide-react';

import { TopographyBackground } from '@/components/animate-ui/backgrounds/topography';
import { HeroSonar } from '@/components/night-watch/HeroSonar';
import { DopplerShift, SonarSteps } from '@/components/night-watch/SonarPhysics';
import { UseCases } from '@/components/night-watch/UseCases';
import { Reveal } from '@/components/Reveal';
import { Slide, SlideDeck } from '@/components/Slide';
import { SlideDots } from '@/components/SlideDots';
import { Text } from '@/components/Text';
import { Button } from '@/components/ui';
import { REPO_URL, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from '@/config/site';

// Structured data so search engines can describe the app in results.
const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: SITE_NAME,
  url: SITE_URL,
  description: SITE_DESCRIPTION,
  applicationCategory: 'SecurityApplication',
  operatingSystem: 'Any (modern web browser)',
  browserRequirements: 'Requires a microphone and speaker; HTTPS for sensor access.',
  isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  featureList: [
    'Camera-free motion detection',
    'Near-ultrasonic Doppler sonar (18–20.5 kHz)',
    'No audio recorded or uploaded',
    'Runs on your local network',
    '“Was this you?” alerts with an answer log',
    'Alfred, an AI voice assistant that calls you and helps you decide what’s next',
  ],
};

const slides = [
  { id: 'intro', label: 'Intro' },
  { id: 'how', label: 'How it works' },
  { id: 'uses', label: 'Use cases' },
  { id: 'sonar', label: 'Sonar' },
  { id: 'doppler', label: 'Doppler shift' },
  { id: 'privacy', label: 'Privacy' },
  { id: 'start', label: 'Get started' },
] as const;

const heroStats = [
  { value: '18–20.5k', label: 'Hz sonar tone' },
  { value: '50×/s', label: 'motion checks' },
  { value: '0', label: 'audio recorded' },
  { value: '$0', label: 'new hardware' },
];

const steps = [
  {
    icon: Smartphone,
    title: 'Place a sensor',
    description:
      'Open the sensor page on an old phone or laptop and leave it in a room that should be empty: overnight, at work, or while you’re on vacation. No app to install.',
  },
  {
    icon: ScanLine,
    title: 'It learns the room',
    description:
      'For 30 seconds it scans the room’s background noise, so a humming fridge or a fan isn’t mistaken for someone. Then the sonar starts watching.',
  },
  {
    icon: BellRing,
    title: '“Was this you?”',
    description:
      'When the sonar picks up movement, the dashboard asks. Answer “Yes, me” or “Not me”. Every answer is kept as a log you can look back on. Away on a trip? Alfred calls you instead.',
  },
];

const privacy = [
  {
    icon: CameraOff,
    title: 'No cameras',
    description:
      'Motion comes from sonar echoes, never video. It works in the dark and in rooms where a camera would never be okay.',
  },
  {
    icon: MicOff,
    title: 'No recordings',
    description:
      'Each device turns sound into a few numbers every 100 ms. Raw audio is never stored or sent, so there’s nothing to leak.',
  },
  {
    icon: Wifi,
    title: 'Stays on your network',
    description:
      'Sensors talk to your dashboard over your own local network. No third-party services are involved.',
  },
  {
    icon: HardDrive,
    title: 'Hardware you already own',
    description:
      'Any device with a speaker, a microphone and a browser can be a sensor. Give the phone in your drawer a new job.',
  },
];

const startSteps = [
  'Point your coding agent at the repository',
  'Let it install, configure and run Ultrasense on your machine',
  'Open the sensor page on a spare device and you’re watching',
];

export default function Home() {
  return (
    <SlideDeck>
      <script
        type='application/ld+json'
        // Escape "<" so the JSON can't close the script tag early.
        // oxlint-disable-next-line react/no-danger -- static JSON-LD built from constants
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <SlideDots slides={slides} />

      {/* 1. Intro */}
      <Slide id='intro' label='Intro'>
        {/* Slowly drifting contour lines behind the hero, fading out at the edges. */}
        <TopographyBackground
          aria-hidden
          interactive={false}
          speed={0.6}
          levels={18}
          className='pointer-events-none absolute! inset-0 -z-10 text-muted-foreground
            opacity-40 mask-[radial-gradient(ellipse_at_center,black_35%,transparent_80%)]
            dark:opacity-30'
        />
        <div
          aria-hidden
          className='pointer-events-none absolute inset-x-0 top-0 -z-10 h-[36rem]
            bg-[radial-gradient(ellipse_at_top,var(--color-primary)_0%,transparent_60%)]
            opacity-10 dark:opacity-20'
        />
        <div className='grid grid-cols-1 items-center gap-12 lg:grid-cols-[1.1fr_1fr]'>
          <div
            className='flex flex-col items-center gap-6 text-center lg:items-start
              lg:text-left'
          >
            <Text
              variant='hd-xxl'
              as='h1'
              className='fade-in-from-bottom tracking-tight delay-[100ms]'
            >
              Your old phone is now a sonar.
            </Text>
            <Text
              variant='muted'
              size='lg'
              className='fade-in-from-bottom max-w-xl delay-[200ms]'
            >
              Ultrasense turns spare phones and laptops into private home sensors. They
              send out a near-ultrasonic tone, catch the Doppler shift when something
              moves, and ask you &ldquo;Was this you?&rdquo;. No cameras, and no audio is
              ever recorded.
            </Text>
            <div
              className='fade-in-from-bottom flex flex-wrap justify-center gap-3
                delay-[300ms] lg:justify-start'
            >
              <Button size='lg' nativeButton={false} render={<Link href='/dashboard' />}>
                Open dashboard <ArrowRight />
              </Button>
              <Button
                size='lg'
                variant='outline'
                nativeButton={false}
                render={<Link href='/sensor' />}
              >
                <Radio /> Make this device a sensor
              </Button>
            </div>
            <dl
              className='fade-in-from-bottom grid w-full max-w-xl grid-cols-2 gap-4
                border-t pt-6 delay-[400ms] sm:grid-cols-4'
            >
              {heroStats.map((stat) => (
                <div key={stat.label} className='flex flex-col gap-0.5'>
                  <dt className='order-2 text-xs text-muted-foreground'>{stat.label}</dt>
                  <dd className='font-mono text-lg font-semibold'>{stat.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className='fade-in-from-bottom delay-[300ms]'>
            <HeroSonar />
          </div>
        </div>
        <a
          href='#how'
          aria-label='Next: how it works'
          className='absolute bottom-6 left-1/2 hidden -translate-x-1/2 animate-bounce
            text-muted-foreground hover:text-foreground motion-reduce:animate-none
            md:block'
        >
          <ChevronDown className='size-6' />
        </a>
      </Slide>

      {/* 2. How it works */}
      <Slide id='how' label='How it works' muted>
        <div className='flex flex-col gap-10'>
          <Reveal className='flex max-w-3xl flex-col gap-4'>
            <Text variant='hd-xl' as='h2' className='tracking-tight'>
              From a drawer gadget to a home sensor in three steps
            </Text>
          </Reveal>
          <ol className='relative grid gap-10 lg:grid-cols-3'>
            {/* Connecting line behind the step numbers */}
            <div
              aria-hidden
              className='absolute top-7 right-0 left-0 hidden h-px bg-border lg:block'
            />
            {steps.map((step, idx) => (
              <li key={step.title} className='relative'>
                <Reveal index={idx + 1} className='flex flex-col gap-5'>
                  <div className='flex items-center gap-4'>
                    <div
                      className='flex size-14 items-center justify-center border
                        bg-background shadow-sm'
                    >
                      <step.icon className='size-7' />
                    </div>
                    <Text
                      variant='hd-xl'
                      as='span'
                      className='font-mono font-semibold text-muted-foreground/40'
                    >
                      0{idx + 1}
                    </Text>
                  </div>
                  <Text variant='hd-md' as='h3'>
                    {step.title}
                  </Text>
                  <Text variant='muted' size='lg'>
                    {step.description}
                  </Text>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </Slide>

      {/* 3. Use cases */}
      <Slide id='uses' label='Use cases'>
        <UseCases />
      </Slide>

      {/* 4. Sonar */}
      <Slide id='sonar' label='Sonar' muted>
        <SonarSteps />
      </Slide>

      {/* 5. Doppler shift */}
      <Slide id='doppler' label='Doppler shift'>
        <DopplerShift />
      </Slide>

      {/* 6. Privacy */}
      <Slide id='privacy' label='Privacy' muted>
        <div className='grid gap-10 lg:grid-cols-[1fr_1.5fr] lg:items-center'>
          <Reveal from='left' className='flex flex-col gap-4'>
            <Text variant='hd-xl' as='h2' className='tracking-tight'>
              It can&apos;t spy on you.
            </Text>
            <Text variant='muted' size='lg'>
              Ultrasense is built so that nothing it collects could embarrass you. It
              knows that something moved in a room, and nothing else.
            </Text>
          </Reveal>
          <ul className='flex flex-col divide-y'>
            {privacy.map((item, idx) => (
              <li key={item.title}>
                <Reveal index={idx + 1} from='right' className='flex gap-5 py-5'>
                  <item.icon className='mt-1 size-8 shrink-0' />
                  <div className='flex flex-col gap-1.5'>
                    <Text variant='hd-sm' as='h3'>
                      {item.title}
                    </Text>
                    <Text variant='muted' size='md'>
                      {item.description}
                    </Text>
                  </div>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </Slide>

      {/* 7. Get started */}
      <Slide id='start' label='Get started'>
        <div className='flex flex-col items-center gap-8 text-center'>
          <Reveal className='flex flex-col items-center gap-5'>
            <div
              className='flex size-16 items-center justify-center border bg-background
                shadow-sm'
            >
              <Radar className='size-8' />
            </div>
            <Text variant='hd-xxl' as='h2' className='tracking-tight'>
              Got a spare device?
            </Text>
            <Text variant='muted' size='lg' className='max-w-xl'>
              Ultrasense runs on your own network, so the dashboard and sensors are set up
              locally. Get your agents to set it up for you from GitHub.
            </Text>
          </Reveal>
          <ol className='grid w-full max-w-4xl gap-4 sm:grid-cols-3'>
            {startSteps.map((step, idx) => (
              <li key={step}>
                <Reveal
                  index={idx + 1}
                  className='flex h-full flex-col items-center gap-2 border bg-background
                    p-6 shadow-sm'
                >
                  <Text variant='hd-lg' as='span' className='font-mono font-semibold'>
                    {idx + 1}
                  </Text>
                  <Text variant='muted' size='md'>
                    {step}
                  </Text>
                </Reveal>
              </li>
            ))}
          </ol>
          <Reveal
            index={4}
            className='flex w-full max-w-4xl items-start gap-4 border bg-background p-6
              text-left shadow-sm'
          >
            <PhoneCall className='mt-1 size-7 shrink-0' />
            <div className='flex flex-col gap-1.5'>
              <Text variant='hd-sm' as='h3'>
                Meet Alfred, your AI voice assistant
              </Text>
              <Text variant='muted' size='md'>
                Turn on vacation mode before a trip. If a sensor picks up movement, Alfred
                phones you, tells you which room and what it noticed, and talks it through
                with you to help you decide what&apos;s next: it was you, a false alarm,
                or time to call for help.
              </Text>
            </div>
          </Reveal>
          <Reveal index={5} className='flex flex-col items-center gap-3'>
            <Button
              size='lg'
              nativeButton={false}
              render={<a href={REPO_URL} target='_blank' rel='noopener noreferrer' />}
            >
              <Bot /> Get your agents to set this up on GitHub <ArrowRight />
            </Button>
            <Text variant='caption' className='flex items-center gap-1.5'>
              <GitBranch className='size-3.5' /> github.com/rinmeng/ultrasense
            </Text>
          </Reveal>
        </div>
      </Slide>
    </SlideDeck>
  );
}
