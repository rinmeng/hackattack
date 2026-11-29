import { AudioWaveform, Gauge, ShieldCheck, Waves } from 'lucide-react';

import { Reveal } from '@/components/Reveal';
import { Text } from '@/components/Text';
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
    figure: `${kHz(SONAR_SWEEP_START_HZ)}–${kHz(SONAR_SWEEP_END_HZ)} kHz`,
    title: 'A near-ultrasonic tone',
    description: `The speaker plays a steady tone above what most adults can hear. A short sweep picks the frequency that stands out most clearly above the room's own noise.`,
  },
  {
    icon: Waves,
    figure: `≈${wavelengthCm.toFixed(1)} cm`,
    title: 'Echoes off the room',
    description: `That's the wavelength at ${kHz(TONE_HZ)} kHz: small enough to bounce off a hand or a body. The microphone on the same device hears the tone and every echo.`,
  },
  {
    icon: Gauge,
    figure: '± Δf',
    title: 'Movement shifts the pitch',
    description:
      'Something moving toward the device raises the echo’s pitch; moving away lowers it. Walls and furniture don’t move, so they leave it alone. Only motion shows up.',
  },
  {
    icon: ShieldCheck,
    figure: `${1000 / SONAR_TICK_MS}× / s`,
    title: 'Checked, not guessed',
    description:
      'The spectrum is checked many times a second. Motion has to hold for about 120 ms, and a guard band just below the tone throws out claps, talking and keyboard noise.',
  },
];

const examples = [
  { label: 'Hand wave', mps: 0.3 },
  { label: 'Slow walk', mps: 0.8 },
  { label: 'Brisk walk', mps: 1.4 },
];

/** Slide body: the four stages of sonar sensing, revealed one at a time. */
export function SonarSteps() {
  return (
    <div className='flex flex-col gap-12'>
      <Reveal className='flex max-w-3xl flex-col gap-4'>
        <Text variant='muted' size='sm' className='font-mono tracking-widest uppercase'>
          What powers it
        </Text>
        <Text variant='hd-xl' as='h2' className='tracking-tight'>
          Sonar, from a phone speaker
        </Text>
        <Text variant='muted' size='lg'>
          Night Watch senses motion the way bats and submarines do: send out sound and
          listen to how the echo comes back.
        </Text>
      </Reveal>

      <ol className='grid gap-x-12 gap-y-10 md:grid-cols-2'>
        {steps.map((step, idx) => (
          <li key={step.title}>
            <Reveal index={idx + 1} className='flex gap-5'>
              <div
                className='flex size-14 shrink-0 items-center justify-center rounded-2xl
                  border bg-card shadow-sm'
              >
                <step.icon className='size-7' />
              </div>
              <div className='flex flex-col gap-2'>
                <Text
                  variant='hd-md'
                  as='p'
                  className='font-mono font-semibold tracking-tight'
                >
                  {step.figure}
                </Text>
                <Text variant='hd-sm' as='h3'>
                  {step.title}
                </Text>
                <Text variant='muted' size='md'>
                  {step.description}
                </Text>
              </div>
            </Reveal>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Slide body: the Doppler formula, a spectrum sketch and worked examples. */
export function DopplerShift() {
  return (
    <div className='flex flex-col gap-12'>
      <div className='grid gap-12 lg:grid-cols-2 lg:items-center'>
        <Reveal className='flex flex-col gap-6'>
          <Text variant='muted' size='sm' className='font-mono tracking-widest uppercase'>
            The physics
          </Text>
          <Text variant='hd-xl' as='h2' className='tracking-tight'>
            The Doppler shift
          </Text>
          <div
            className='rounded-2xl border bg-card px-6 py-8 text-center font-mono text-2xl
              whitespace-nowrap font-semibold tracking-tight shadow-sm sm:text-4xl'
          >
            Δf = 2 · v · f₀ / c
          </div>
          <Text variant='muted' size='md'>
            <span className='font-mono text-foreground'>v</span> is how fast something
            moves toward or away from the device,{' '}
            <span className='font-mono text-foreground'>f₀</span> is the tone, and{' '}
            <span className='font-mono text-foreground'>c</span> is the speed of sound (
            {SPEED_OF_SOUND} m/s). The 2 is there because the sound shifts twice: once
            when it reaches the moving person, and again on the way back.
          </Text>
        </Reveal>
        <Reveal index={1} from='right' className='flex flex-col gap-3'>
          <SpectrumSketch />
          <Text variant='muted' size='sm' className='text-center'>
            Moving toward the device puts the echo above the tone; moving away puts it
            below.
          </Text>
        </Reveal>
      </div>

      <div className='flex flex-col gap-4'>
        <div className='grid gap-4 sm:grid-cols-3'>
          {examples.map((ex, idx) => (
            <Reveal
              key={ex.label}
              index={idx + 2}
              className='flex flex-col gap-1 rounded-2xl border bg-card p-6 shadow-sm'
            >
              <Text variant='muted' size='sm'>
                {ex.label} · {ex.mps} m/s
              </Text>
              <Text
                variant='hd-xl'
                as='p'
                className='font-mono font-semibold tracking-tight'
              >
                ≈{shiftHz(ex.mps)} Hz
              </Text>
              <Text variant='muted' size='xs'>
                shift at a {kHz(TONE_HZ)} kHz tone
              </Text>
            </Reveal>
          ))}
        </div>
        <Reveal index={5}>
          <Text variant='muted' size='sm'>
            A {SONAR_FFT_SIZE}-point FFT at {SAMPLE_RATE / 1000} kHz splits the spectrum
            into {binHz.toFixed(1)} Hz bins, about {binMps.toFixed(2)} m/s each, and the
            sensor reads the echo&apos;s edge to a fraction of a bin. That&apos;s enough
            to see a hand wave.
          </Text>
        </Reveal>
      </div>
    </div>
  );
}

/** Simplified spectrum: the tone's peak with a Doppler-shifted echo beside it. */
function SpectrumSketch() {
  return (
    <svg
      viewBox='0 0 320 150'
      role='img'
      aria-label='Spectrum with a tall tone peak and a smaller echo peak shifted to its right'
      className='h-auto w-full text-muted-foreground'
    >
      <defs>
        <marker
          id='doppler-arrow'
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
      <line x1='10' y1='125' x2='310' y2='125' stroke='currentColor' strokeWidth='1' />
      {/* Echo from something moving away (below the tone) */}
      <path
        d='M78 125 Q96 124 100 100 Q104 124 120 125'
        fill='none'
        stroke='currentColor'
        strokeWidth='1.5'
        strokeDasharray='3 3'
        opacity='0.5'
      />
      {/* Tone */}
      <path
        d='M120 125 Q150 123 155 30 Q160 123 190 125'
        fill='none'
        stroke='var(--color-foreground)'
        strokeWidth='2.5'
      />
      {/* Echo from something moving toward the device */}
      <path
        d='M195 125 Q212 124 216 80 Q220 124 238 125'
        fill='none'
        stroke='var(--color-foreground)'
        strokeWidth='2'
        strokeDasharray='4 3'
      />
      <line
        x1='158'
        y1='20'
        x2='214'
        y2='20'
        stroke='currentColor'
        strokeWidth='1'
        markerEnd='url(#doppler-arrow)'
      />
      <text x='186' y='14' textAnchor='middle' fontSize='10' fill='currentColor'>
        +Δf (toward)
      </text>
      <text x='100' y='140' textAnchor='middle' fontSize='10' fill='currentColor'>
        away
      </text>
      <text x='155' y='140' textAnchor='middle' fontSize='10' fill='currentColor'>
        tone f₀
      </text>
      <text x='216' y='140' textAnchor='middle' fontSize='10' fill='currentColor'>
        toward
      </text>
    </svg>
  );
}
