'use client';

import { useState } from 'react';

import { Mic, MicOff } from 'lucide-react';
import Link from 'next/link';

import { CopySensorLink } from '@/components/CopySensorLink';
import { EmptyState } from '@/components/EmptyState';
import { PhoneSonarIcon, PhoneSonarMark } from '@/components/PhoneSonarIcon';
import { SensorScope } from '@/components/night-watch/sensor/SensorScope';
import { Text } from '@/components/Text';
import {
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui';
import { NightWatchStreamProvider } from '@/contexts/NightWatchStreamContext';
import { useNightWatchStream } from '@/hooks/use-night-watch-stream';
import { useToast } from '@/hooks/use-toast';
import { sendSensorCommand } from '@/lib/night-watch/client-api';
import { deviceTitle } from '@/lib/night-watch/format';
import type { NwDeviceLive, NwEventRow } from '@/lib/types';

/** Alert start times for one device, for the trace's alert lines. */
function alertTimes(events: NwEventRow[], deviceId: string) {
  return events
    .filter((e) => e.device_id === deviceId && e.tier !== 'log')
    .map((e) => Date.parse(e.ts));
}

/** Start or stop an armed sensor from here; nothing to show when it isn't armed. */
function RemoteControl({ d }: { d: NwDeviceLive }) {
  const { toast } = useToast();
  const [pending, setPending] = useState(false);
  if (!d.armed) return null;
  const command = d.online ? 'stop' : 'start';
  const send = async () => {
    setPending(true);
    try {
      await sendSensorCommand(d.device.id, command);
      toast.success(
        command === 'start'
          ? `Starting ${deviceTitle(d.device)}: it counts down, then scans the room for 30 s.`
          : `Stopping ${deviceTitle(d.device)}.`
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not reach the sensor.');
    } finally {
      setPending(false);
    }
  };
  return command === 'start' ? (
    <Button size='sm' onClick={() => void send()} disabled={pending}>
      <Mic /> Start
    </Button>
  ) : (
    <Button size='sm' variant='outline' onClick={() => void send()} disabled={pending}>
      <MicOff /> Stop
    </Button>
  );
}

function DeviceLive({ d }: { d: NwDeviceLive }) {
  const { live, events } = useNightWatchStream();
  const history = live[d.device.id] ?? [];
  const subtitle = [d.device.name, d.capabilities?.sonar ? 'Sonar' : 'Passive']
    .filter(Boolean)
    .join(' · ');

  if (history.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{deviceTitle(d.device)}</CardTitle>
          <CardDescription>{subtitle}</CardDescription>
          <CardAction>
            <RemoteControl d={d} />
          </CardAction>
        </CardHeader>
        <CardContent>
          <Text variant='muted' size='sm'>
            {d.online
              ? 'Online, waiting for live frames…'
              : d.armed
                ? 'Armed and waiting. Press Start to run it from here.'
                : 'Offline. Open its sensor page and tap Arm (or Start) on that device.'}
          </Text>
        </CardContent>
      </Card>
    );
  }

  return (
    <SensorScope
      title={deviceTitle(d.device)}
      subtitle={d.online ? subtitle : `${subtitle} · offline`}
      mode={d.capabilities?.sonar ? 'sonar' : 'passive'}
      history={history}
      alertTimes={alertTimes(events, d.device.id)}
      paused={!d.online}
      action={<RemoteControl d={d} />}
    />
  );
}

function Board() {
  const { devices, connected } = useNightWatchStream();

  if (devices.length === 0) {
    return (
      <EmptyState
        media={<PhoneSonarMark pulsing={connected} />}
        title={connected ? 'Waiting for a sensor' : 'Connecting…'}
        description='Open the sensor page on a spare phone or laptop and it shows up here.'
        action={
          connected ? (
            <div className='flex flex-wrap justify-center gap-2'>
              <Button
                className='btn-sonar'
                nativeButton={false}
                render={<Link href='/sensor' />}
              >
                <PhoneSonarIcon /> Open sensor page
              </Button>
              <CopySensorLink />
            </div>
          ) : undefined
        }
      />
    );
  }

  return (
    <div className='grid gap-6 lg:grid-cols-2'>
      {devices.map((d) => (
        <DeviceLive key={d.device.id} d={d} />
      ))}
    </div>
  );
}

/**
 * The main brain: every sensor's live view (ridgeline and velocity trace) on one
 * screen, from the frames the sensors relay through /api/night-watch/live.
 */
export function MainBrainView() {
  return (
    <NightWatchStreamProvider
      initialDevices={[]}
      initialEvents={[]}
      storage='memory'
      serverTime={0}
    >
      <Board />
    </NightWatchStreamProvider>
  );
}
