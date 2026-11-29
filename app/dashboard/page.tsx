import type { Metadata } from 'next';
import Link from 'next/link';

import { Radio } from 'lucide-react';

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
            Every sensor in your home: live motion, anything louder or busier than its
            room&apos;s background scan (answer &ldquo;Was this you?&rdquo; here), and
            whether each device is healthy. Nothing leaves your network; no audio is ever
            recorded.
          </Text>
        </div>
        <Button variant='outline' nativeButton={false} render={<Link href='/sensor' />}>
          <Radio /> Open sensor page
        </Button>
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
