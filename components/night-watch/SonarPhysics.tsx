import { AudioWaveform, Gauge, ShieldCheck, Waves } from 'lucide-react';

import { Text } from '@/components/Text';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui';
import {
  SONAR_FFT_SIZE,
  SONAR_SWEEP_END_HZ,
  SONAR_SWEEP_START_HZ,
  SONAR_TICK_MS,
  SPEED_OF_SOUND,
} from '@/lib/night-watch/constants';

// Worked numbers for the landing page, derived from the sensor's real constants.
const SAMPLE_RATE = 48_000;
const TONE_HZ = 19_000;
const kHz = (hz: number) => (hz / 1000).toFixed(1).replace(/\.0$/, '');
const shiftHz = (mps: number) => Math.round((2 * mps * TONE_HZ) / SPEED_OF_SOUND);
const wavelengthCm = (SPEED_OF_SOUND / TONE_HZ) * 100;
const binHz = SAMPLE_RATE / SONAR_FFT_SIZE;
const binMps = (binHz * SPEED_OF_SOUND) / (2 * TONE_HZ);

const steps = [
  {
    icon: AudioWaveform,
    title: 'A near-ultrasonic tone',
    description: `The device's speaker plays a steady tone between ${kHz(SONAR_SWEEP_START_HZ)} and ${kHz(SONAR_SWEEP_END_HZ)} kHz, above what most adults can hear. A short sweep picks the frequency that stands out most clearly above the room's noise.`,
  },
  {
    icon: Waves,
    title: 'Echoes off the room',
    description: `At ${kHz(TONE_HZ)} kHz the wavelength is about ${wavelengthCm.toFixed(1)} cm, small enough to bounce off a hand or a body. The microphone on the same device hears the tone and its echoes.`,
  },
  {
    icon: Gauge,
    title: 'Movement shifts the pitch',
    description:
      'Anything moving toward the device raises the echo’s frequency, and anything moving away lowers it. Still walls and furniture leave it alone, so only motion shows up.',
  },
  {
    icon: ShieldCheck,
    title: 'Checked, not guessed',
    description: `The sensor checks the spectrum ${1000 / SONAR_TICK_MS} times a second. Motion has to hold for about 120 ms, and a guard band below the tone drops claps, talking and keyboard noise.`,
  },
];

const examples = [
  { label: 'Hand wave', mps: 0.3 },
  { label: 'Slow walk', mps: 0.8 },
  { label: 'Brisk walk', mps: 1.4 },
];

/** Simplified spectrum: the tone's peak with a Doppler-shifted echo beside it. */
function SpectrumSketch() {
  return (
    <svg
      viewBox='0 0 320 140'
      role='img'
      aria-label='Spectrum with a tall tone peak and a smaller echo peak shifted to its right'
      className='h-auto w-full text-muted-foreground'
    >
      <line x1='10' y1='120' x2='310' y2='120' stroke='currentColor' strokeWidth='1' />
      {/* Tone */}
      <path
        d='M120 120 Q150 118 155 30 Q160 118 190 120'
        fill='none'
        stroke='var(--color-primary)'
        strokeWidth='2.5'
      />
      {/* Echo from something moving toward the device */}
      <path
        d='M195 120 Q212 119 216 82 Q220 119 238 120'
        fill='none'
        stroke='var(--color-primary)'
        strokeWidth='2'
        strokeDasharray='4 3'
      />
      <line
        x1='155'
        y1='20'
        x2='216'
        y2='20'
        stroke='currentColor'
        strokeWidth='1'
        markerEnd='url(#arrow)'
      />
      <defs>
        <marker
          id='arrow'
          viewBox='0 0 10 10'
          refX='9'
          refY='5'
          markerWidth='6'
          markerHeight='6'
          orient='auto'
        >
          <path d='M0 0 L10 5 L0 10 z' fill='currentColor' />
        </marker>
      </defs>
      <text x='186' y='14' textAnchor='middle' fontSize='10' fill='currentColor'>
        Δf
      </text>
      <text x='155' y='134' textAnchor='middle' fontSize='10' fill='currentColor'>
        tone f₀
      </text>
      <text x='216' y='134' textAnchor='middle' fontSize='10' fill='currentColor'>
        echo
      </text>
      <text x='10' y='134' fontSize='10' fill='currentColor'>
        frequency →
      </text>
    </svg>
  );
}

export function SonarPhysics() {
  return (
    <section className='flex flex-col gap-8'>
      <div className='flex flex-col gap-2 text-center'>
        <Text variant='hd-lg' as='h2'>
          Sonar, from a phone speaker
        </Text>
        <Text variant='muted' size='md' className='mx-auto max-w-2xl'>
          Night Watch senses motion the way bats and submarines do: send out sound and
          listen for how the echo changes. The physics is the Doppler effect.
        </Text>
      </div>

      <div className='grid gap-6 sm:grid-cols-2 lg:grid-cols-4'>
        {steps.map((step) => (
          <Card key={step.title}>
            <CardHeader>
              <div className='mb-2 w-fit rounded-md bg-primary/10 p-2 text-primary'>
                <step.icon className='size-5' />
              </div>
              <CardTitle>{step.title}</CardTitle>
              <CardDescription>{step.description}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className='grid gap-8 lg:grid-cols-2 lg:items-center'>
          <div className='flex flex-col gap-4'>
            <Text variant='hd-sm' as='h3'>
              The Doppler shift
            </Text>
            <div
              className='rounded-md border bg-muted/50 px-4 py-3 text-center font-mono
                text-lg'
            >
              Δf = 2 · v · f₀ / c
            </div>
            <Text variant='muted' size='sm'>
              <span className='font-mono'>v</span> is how fast something moves toward or
              away from the device, <span className='font-mono'>f₀</span> is the tone, and{' '}
              <span className='font-mono'>c</span> is the speed of sound ({SPEED_OF_SOUND}{' '}
              m/s). The factor of 2 is there because the sound is shifted twice: once when
              it reaches the moving person, and again when it bounces back.
            </Text>
            <div className='grid grid-cols-3 gap-2'>
              {examples.map((ex) => (
                <div key={ex.label} className='rounded-md border p-3 text-center'>
                  <Text variant='label' size='sm' as='p'>
                    {ex.label}
                  </Text>
                  <Text variant='muted' size='xs' as='p'>
                    {ex.mps} m/s
                  </Text>
                  <Text size='lg' as='p' className='font-mono font-semibold text-primary'>
                    ≈{shiftHz(ex.mps)} Hz
                  </Text>
                </div>
              ))}
            </div>
            <Text variant='muted' size='xs'>
              At a {kHz(TONE_HZ)} kHz tone. A {SONAR_FFT_SIZE}-point FFT at{' '}
              {SAMPLE_RATE / 1000} kHz splits the spectrum into {binHz.toFixed(1)} Hz
              bins, about {binMps.toFixed(2)} m/s each, and the sensor reads the
              echo&apos;s edge to a fraction of a bin. That is enough to see a hand wave.
            </Text>
          </div>
          <div className='flex flex-col gap-2'>
            <SpectrumSketch />
            <Text variant='muted' size='xs' className='text-center'>
              Moving toward the device puts the echo above the tone; moving away puts it
              below.
            </Text>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
