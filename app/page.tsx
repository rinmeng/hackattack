import Link from 'next/link';

import {
  ArrowRight,
  AudioLines,
  BellRing,
  CameraOff,
  HardDrive,
  Laptop,
  MicOff,
  Radio,
  ScanLine,
  Smartphone,
  Wifi,
} from 'lucide-react';

import { HeroSonar } from '@/components/night-watch/HeroSonar';
import { SonarPhysics } from '@/components/night-watch/SonarPhysics';
import { Text } from '@/components/Text';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui';
import { getDelayClass } from '@/utils/animations';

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
      'Open the sensor page on an old phone or laptop and leave it in a room that is empty at night.',
  },
  {
    icon: ScanLine,
    title: 'It learns the room',
    description:
      'It scans the room’s background noise for 30 seconds, then watches for movement with a near-ultrasonic sonar tone.',
  },
  {
    icon: BellRing,
    title: '"Was this you?"',
    description:
      'When the sonar picks up movement, the dashboard alerts you. Answer “Yes, me” or “Not me”, and every answer is logged.',
  },
];

const privacy = [
  {
    icon: CameraOff,
    title: 'No cameras',
    description: 'Motion comes from sound energy and Doppler sonar, never video.',
  },
  {
    icon: MicOff,
    title: 'No recordings',
    description:
      'Each device turns audio into a few numbers every 100 ms. Raw audio is never stored or sent.',
  },
  {
    icon: Wifi,
    title: 'Stays on your network',
    description: 'Sensors talk to the dashboard over your local network.',
  },
  {
    icon: HardDrive,
    title: 'Hardware you already own',
    description: 'Any device with a microphone and a browser can be a sensor.',
  },
];

export default function Home() {
  return (
    <div className='relative overflow-hidden'>
      {/* Night-sky glow behind the hero */}
      <div
        aria-hidden
        className='pointer-events-none absolute inset-x-0 top-0 -z-10 h-[36rem]
          bg-[radial-gradient(ellipse_at_top,var(--color-primary)_0%,transparent_60%)]
          opacity-10 dark:opacity-20'
      />

      {/* Hero: fills the first screen */}
      <section
        className='mx-auto grid min-h-svh max-w-6xl grid-cols-1 items-center gap-12 px-4
          pt-28 pb-16 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:px-8'
      >
        <div
          className='flex flex-col items-center gap-6 text-center lg:items-start
            lg:text-left'
        >
          <Badge variant='outline' className='fade-in-from-bottom gap-1.5'>
            <AudioLines /> Camera-free home sensing
          </Badge>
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
            Night Watch turns spare phones and laptops into private night sensors. They
            send out a near-ultrasonic tone, catch the Doppler shift when something moves,
            and ask you &ldquo;Was this you?&rdquo;. No cameras, and no audio is ever
            recorded.
          </Text>
          <div
            className='fade-in-from-bottom flex flex-wrap justify-center gap-3
              delay-[300ms] lg:justify-start'
          >
            <Button size='lg' nativeButton={false} render={<Link href='/night-watch' />}>
              Open dashboard <ArrowRight />
            </Button>
            <Button
              size='lg'
              variant='outline'
              nativeButton={false}
              render={<Link href='/night-watch/sensor' />}
            >
              <Radio /> Make this device a sensor
            </Button>
          </div>
          <dl
            className='fade-in-from-bottom grid w-full max-w-xl grid-cols-2 gap-4 border-t
              pt-6 delay-[400ms] sm:grid-cols-4'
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
      </section>

      <div className='mx-auto flex max-w-6xl flex-col gap-24 px-4 pb-24 sm:px-6 lg:px-8'>
        {/* How it works */}
        <section className='flex flex-col gap-8'>
          <div className='flex flex-col gap-2 text-center'>
            <Text variant='hd-lg' as='h2'>
              How it works
            </Text>
            <Text variant='muted' size='md'>
              Three steps from a drawer gadget to a night sensor.
            </Text>
          </div>
          <div className='grid gap-6 md:grid-cols-3'>
            {steps.map((step, idx) => (
              <Card
                key={step.title}
                className={`fade-in-from-bottom ${getDelayClass(idx + 4)}`}
              >
                <CardHeader>
                  <div className='mb-2 flex items-center gap-3'>
                    <div className='rounded-md bg-primary/10 p-2 text-primary'>
                      <step.icon className='size-5' />
                    </div>
                    <Text variant='muted' size='xs' className='font-mono'>
                      0{idx + 1}
                    </Text>
                  </div>
                  <CardTitle>{step.title}</CardTitle>
                  <CardDescription>{step.description}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </section>

        <SonarPhysics />

        {/* Privacy */}
        <section className='grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:items-center'>
          <div className='flex flex-col gap-3'>
            <Text variant='hd-lg' as='h2'>
              Private by design
            </Text>
            <Text variant='muted' size='md'>
              Night Watch is built so that nothing it collects could embarrass you. It
              knows that a room got louder or that something moved, and nothing else.
            </Text>
          </div>
          <div className='grid gap-4 sm:grid-cols-2'>
            {privacy.map((item) => (
              <Card key={item.title} size='sm'>
                <CardContent className='flex gap-3'>
                  <item.icon className='mt-0.5 size-5 shrink-0 text-primary' />
                  <div className='flex flex-col gap-1'>
                    <Text variant='label' size='sm'>
                      {item.title}
                    </Text>
                    <Text variant='muted' size='sm'>
                      {item.description}
                    </Text>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Closing CTA */}
        <section>
          <Card>
            <CardContent
              className='flex flex-col items-center gap-4 py-6 text-center sm:flex-row
                sm:justify-between sm:text-left'
            >
              <div className='flex items-center gap-4'>
                <Laptop className='hidden size-8 text-primary sm:block' />
                <div className='flex flex-col gap-1'>
                  <Text variant='hd-sm' as='h2'>
                    Got a spare device?
                  </Text>
                  <Text variant='muted' size='sm'>
                    Open the sensor page on it, start a scan, and watch it appear on the
                    dashboard.
                  </Text>
                </div>
              </div>
              <Button
                nativeButton={false}
                render={<Link href='/night-watch/sensor' />}
                className='shrink-0'
              >
                Start a sensor <ArrowRight />
              </Button>
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  );
}
