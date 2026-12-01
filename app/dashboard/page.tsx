import type { Metadata } from 'next';
import Link from 'next/link';

import { CopySensorLink } from '@/components/CopySensorLink';
import { PhoneSonarIcon } from '@/components/PhoneSonarIcon';

import { AlertCenter } from '@/components/night-watch/AlertCenter';
import { AnomaliesTab } from '@/components/night-watch/AnomaliesTab';
import { HealthTab } from '@/components/night-watch/HealthTab';
import { LiveTab } from '@/components/night-watch/LiveTab';
import { StorageBanner } from '@/components/night-watch/StorageBanner';
import { VacationMode } from '@/components/night-watch/VacationMode';
import { Text } from '@/components/Text';
import { Button, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui';
import { NightWatchStreamProvider } from '@/contexts/NightWatchStreamContext';
import { loadDashboard } from '@/lib/night-watch/dashboard';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Dashboard',
  robots: { index: false, follow: false },
  alternates: { canonical: '/dashboard' },
  description:
    'Live motion, unusual activity and device health for every sensor in your home.',
};

const TABS = [
  ['live', 'Live'],
  ['anomalies', 'Anomalies'],
  ['health', 'Health'],
] as const;

export default async function NightWatchPage() {
  const data = await loadDashboard();

  return (
    <div
      className='mx-auto flex max-w-7xl flex-col gap-6 px-4 pt-24 pb-12 sm:px-6 lg:px-8'
    >
      <div className='flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between'>
        <div className='flex flex-col gap-1'>
          <Text variant='hd-lg'>Dashboard</Text>
          <Text variant='muted' size='sm'>
            Watch each room for motion, answer &ldquo;Was this you?&rdquo; when something
            moves, and check that every sensor is healthy. Start by opening the sensor
            page on a spare phone or laptop. Nothing leaves your network, and no audio is
            ever recorded.
          </Text>
        </div>
        <div className='flex flex-wrap items-center gap-2'>
          <CopySensorLink />
          <Button
            className='btn-sonar'
            nativeButton={false}
            render={<Link href='/sensor' />}
          >
            <PhoneSonarIcon /> Open sensor page
          </Button>
        </div>
      </div>

      <StorageBanner storage={data.storage} tokenConfigured={data.tokenConfigured} />

      <NightWatchStreamProvider
        initialDevices={data.devices}
        initialEvents={data.events}
        storage={data.storage}
        serverTime={data.generatedAt}
        initialVacation={data.vacation}
      >
        <div className='grid gap-4 lg:grid-cols-2'>
          <AlertCenter />
          <VacationMode />
        </div>
        <Tabs defaultValue='live'>
          <TabsList className='flex h-auto w-full flex-wrap justify-start'>
            {TABS.map(([value, label]) => (
              <TabsTrigger key={value} value={value}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value='live' className='pt-4'>
            <LiveTab activity={data.activity} />
          </TabsContent>
          <TabsContent value='anomalies' className='pt-4'>
            <AnomaliesTab />
          </TabsContent>
          <TabsContent value='health' className='pt-4'>
            <HealthTab coverage={data.coverage} tokenConfigured={data.tokenConfigured} />
          </TabsContent>
        </Tabs>
      </NightWatchStreamProvider>
    </div>
  );
}
