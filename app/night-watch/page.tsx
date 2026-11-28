import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';

import { Radio } from 'lucide-react';

import { AlertCenter } from '@/components/night-watch/AlertCenter';
import { AnomaliesTab } from '@/components/night-watch/AnomaliesTab';
import { DevicesTab } from '@/components/night-watch/DevicesTab';
import { EvaluationTab } from '@/components/night-watch/EvaluationTab';
import { HealthTab } from '@/components/night-watch/HealthTab';
import { LiveTab } from '@/components/night-watch/LiveTab';
import { PatternsTab } from '@/components/night-watch/PatternsTab';
import { StorageBanner } from '@/components/night-watch/StorageBanner';
import { Text } from '@/components/Text';
import { Button, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui';
import { NightWatchStreamProvider } from '@/contexts/NightWatchStreamContext';
import { loadDashboard } from '@/lib/night-watch/dashboard';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Afterlife Night Watch',
  description: 'Camera-free night sensors from old laptops and phones.',
};

const TABS = [
  ['live', 'Live'],
  ['anomalies', 'Anomalies'],
  ['patterns', 'Patterns'],
  ['evaluation', 'Evaluation'],
  ['devices', 'Devices & rules'],
  ['health', 'Health'],
] as const;

export default async function NightWatchPage() {
  const [data, h] = await Promise.all([loadDashboard(), headers()]);
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? 'https';
  const arrivalUrl = `${proto}://${host}/api/night-watch/arrival`;

  return (
    <div
      className='mx-auto flex max-w-7xl flex-col gap-6 px-4 pt-24 pb-12 sm:px-6 lg:px-8'
    >
      <div className='flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between'>
        <div className='flex flex-col gap-1'>
          <Text variant='hd-lg'>Afterlife Night Watch</Text>
          <Text variant='muted' size='sm'>
            Old laptops and phones as camera-free sensors. They learn each room&apos;s
            normal night and flag activity in rooms that are normally empty. Nothing
            leaves your network; no audio is ever recorded.
          </Text>
        </div>
        <Button
          variant='outline'
          nativeButton={false}
          render={<Link href='/night-watch/sensor' />}
        >
          <Radio /> Open sensor page
        </Button>
      </div>

      <StorageBanner storage={data.storage} tokenConfigured={data.tokenConfigured} />

      <NightWatchStreamProvider
        initialDevices={data.devices}
        initialEvents={data.events}
        storage={data.storage}
        serverTime={data.generatedAt}
      >
        <AlertCenter />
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
          <TabsContent value='patterns' className='pt-4'>
            <PatternsTab heatmap={data.heatmap} />
          </TabsContent>
          <TabsContent value='evaluation' className='pt-4'>
            <EvaluationTab evaluation={data.evaluation} devices={data.devices} />
          </TabsContent>
          <TabsContent value='devices' className='pt-4'>
            <DevicesTab
              rules={data.rules}
              contexts={data.contexts}
              arrivalUrl={arrivalUrl}
            />
          </TabsContent>
          <TabsContent value='health' className='pt-4'>
            <HealthTab coverage={data.coverage} tokenConfigured={data.tokenConfigured} />
          </TabsContent>
        </Tabs>
      </NightWatchStreamProvider>
    </div>
  );
}
