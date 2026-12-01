import { ArrowLeftRight, AudioWaveform, ShieldCheck, Waves } from 'lucide-react';

import { Equation, MathText } from '@/components/Equation';
import { DopplerWave } from '@/components/night-watch/DopplerWave';
import { WorkedExamples } from '@/components/night-watch/WorkedExamples';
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
    figure: (
      <span className='flex flex-col gap-1'>
        <MathText
          tex={`\\lambda = \\dfrac{c}{f_0} \\approx ${wavelengthCm.toFixed(1)}\\,\\mathrm{cm}`}
        />
        <Text variant='caption' size='xs' className='font-normal'>
          How long one wave is. Short enough to bounce off a person.
        </Text>
      </span>
    ),
    title: 'Echoes off the room',
    description: `That's the wavelength at ${kHz(TONE_HZ)} kHz: small enough to bounce off a hand or a body. The microphone on the same device hears the tone and every echo.`,
  },
  {
    icon: ArrowLeftRight,
    figure: (
      <span className='flex flex-col gap-1'>
        <MathText tex='\pm \Delta f' />
        <Text variant='caption' size='xs' className='font-normal'>
          The pitch change: up toward the device, down when something moves away.
        </Text>
      </span>
    ),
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
    <div className='flex flex-col gap-8'>
      <Reveal className='flex max-w-3xl flex-col gap-4'>
        <Text variant='hd-xl' as='h2' className='tracking-tight'>
          Sonar, from a phone speaker
        </Text>
        <Text variant='muted' size='lg'>
          Ultrasense senses motion the way bats and submarines do: send out sound and
          listen to how the echo comes back.
        </Text>
      </Reveal>

      <ol className='grid gap-x-12 gap-y-7 md:grid-cols-2'>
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
                <Text variant='hd-md' as='div' className='font-semibold tracking-tight'>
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

/** Slide body: the Doppler formula, a moving wave, and worked examples. */
export function DopplerShift() {
  return (
    <div className='flex flex-col gap-10'>
      <div className='grid gap-10 lg:grid-cols-2 lg:items-center'>
        <Reveal className='flex min-w-0 flex-col gap-6'>
          <Text variant='hd-xl' as='h2' className='tracking-tight'>
            The Doppler shift
          </Text>
          <div className='hover-lift rounded-2xl border bg-card px-4 py-5 shadow-sm'>
            <Equation
              tex='\Delta f = \dfrac{2 v f_0}{c}'
              caption={`Speed toward the device raises the echo's pitch, and speed away lowers it. The 2 is there because the sound shifts twice: on the way out, and again on the way back. Sound travels at ${SPEED_OF_SOUND} m/s.`}
            />
          </div>
        </Reveal>
        <Reveal index={1} from='right' className='flex min-w-0 flex-col gap-3'>
          <DopplerWave />
        </Reveal>
      </div>

      <div className='flex flex-col gap-4'>
        <WorkedExamples
          items={examples.map((ex) => ({
            label: ex.label,
            mps: ex.mps,
            hz: shiftHz(ex.mps),
            caption: `shift at a ${kHz(TONE_HZ)} kHz tone`,
          }))}
        />
        <Reveal index={5}>
          <Equation
            tex={`\\Delta f_{\\mathrm{bin}} = \\dfrac{f_s}{N} \\approx ${binHz.toFixed(1)}\\,\\mathrm{Hz}`}
            caption={`A ${SONAR_FFT_SIZE}-point FFT at ${SAMPLE_RATE / 1000} kHz makes each bin about ${binMps.toFixed(2)} m/s. That is enough to see a hand wave.`}
          />
        </Reveal>
      </div>
    </div>
  );
}
