'use client';

import { Radio } from 'lucide-react';

import { EmptyState } from '@/components/EmptyState';
import { SensorScope } from '@/components/night-watch/sensor/SensorScope';
import { Text } from '@/components/Text';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui';
import { NightWatchStreamProvider } from '@/contexts/NightWatchStreamContext';
import { useNightWatchStream } from '@/hooks/use-night-watch-stream';
import type { NwDeviceLive, NwEventRow } from '@/lib/types';

/** Alert start times for one device, for the trace's alert lines. */
function alertTimes(events: NwEventRow[], deviceId: string) {
  return events
    .filter((e) => e.device_id === deviceId && e.tier !== 'log')
    .map((e) => Date.parse(e.ts));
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
          <CardTitle>{d.device.room}</CardTitle>
          <CardDescription>{subtitle}</CardDescription>
        </CardHeader>
        <CardContent>
          <Text variant='muted' size='sm'>
            {d.online
              ? 'Online, waiting for live frames…'
              : 'Offline. Start the sensor on that device to see it here.'}
          </Text>
        </CardContent>
      </Card>
    );
  }

  return (
    <SensorScope
      title={d.device.room}
      subtitle={d.online ? subtitle : `${subtitle} · offline`}
      mode={d.capabilities?.sonar ? 'sonar' : 'passive'}
      history={history}
      alertTimes={alertTimes(events, d.device.id)}
      paused={!d.online}
    />
  );
}

function Board() {
  const { devices, connected } = useNightWatchStream();

  if (devices.length === 0) {
    return (
      <EmptyState
        icon={Radio}
        title={connected ? 'No sensors yet' : 'Connecting…'}
        description='Start the sensor page on another laptop or phone and it shows up here.'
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
