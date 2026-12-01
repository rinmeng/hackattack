import { DoorClosed, MoonStar, PhoneCall, Plane } from 'lucide-react';

import { Reveal } from '@/components/Reveal';
import { Text } from '@/components/Text';

const cases = [
  {
    icon: MoonStar,
    title: 'While you sleep',
    description:
      'Put a sensor in the living room or by the back door. If something moves downstairs at 3 a.m., the dashboard asks before you’re out of bed.',
    room: 'Living room',
    time: '3:12 AM',
  },
  {
    icon: Plane,
    title: 'While you’re away',
    description:
      'On vacation, a work trip or just a long day at the office, every room should be still. Each event is logged, so you see exactly when one wasn’t.',
    room: 'Hallway',
    time: 'Tue 2:47 PM',
  },
  {
    icon: DoorClosed,
    title: 'Rooms that stay shut',
    description:
      'A home office, a storage room or the garage. Know when someone walks in, without a camera in a place where people keep private things.',
    room: 'Home office',
    time: '6:05 PM',
  },
];

/** Slide body: three situations Ultrasense is built for, revealed one by one. */
export function UseCases() {
  return (
    <div className='flex flex-col gap-10'>
      <Reveal className='flex max-w-3xl flex-col gap-4'>
        <Text variant='hd-xl' as='h2' className='tracking-tight'>
          Any time a room should be empty
        </Text>
        <Text variant='muted' size='lg'>
          Nights are just the start. Ultrasense watches whenever nobody should be there.
        </Text>
      </Reveal>

      <ul className='grid gap-6 md:grid-cols-3'>
        {cases.map((item, idx) => (
          <li key={item.title}>
            <Reveal
              index={idx + 1}
              className='flex h-full flex-col gap-4 border bg-card p-6 shadow-sm'
            >
              <div className='flex size-12 items-center justify-center border
                bg-background'>
                <item.icon className='size-6' />
              </div>
              <Text variant='hd-md' as='h3'>
                {item.title}
              </Text>
              <Text variant='muted' size='md' className='flex-1'>
                {item.description}
              </Text>
              {/* Sample alert, decorative */}
              <div
                aria-hidden
                className='flex items-center gap-2 border bg-background px-3 py-2'
              >
                <span className='size-2 shrink-0 rounded-full bg-destructive' />
                <Text size='xs' className='font-medium'>
                  Was this you?
                </Text>
                <Text variant='muted' size='xs' className='ml-auto truncate'>
                  {item.room} · {item.time}
                </Text>
              </div>
            </Reveal>
          </li>
        ))}
      </ul>

      <Reveal
        index={cases.length + 1}
        className='flex items-start gap-4 border bg-card p-6 shadow-sm'
      >
        <div
          className='flex size-12 shrink-0 items-center justify-center border
            bg-background'
        >
          <PhoneCall className='size-6' />
        </div>
        <div className='flex flex-col gap-1.5'>
          <Text variant='hd-sm' as='h3'>
            Vacation mode on? Alfred picks up the phone.
          </Text>
          <Text variant='muted' size='md'>
            Whenever something moves while vacation mode is on, Alfred, your AI voice
            assistant, calls you. Alfred tells you which room and what the sensor noticed,
            checks that you&apos;re safe, and helps you decide what to do next: it was
            you, a false alarm, or time to call for help.
          </Text>
        </div>
      </Reveal>
    </div>
  );
}
