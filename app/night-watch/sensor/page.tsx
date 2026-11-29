import type { Metadata } from 'next';

import { SensorClient } from '@/components/night-watch/sensor/SensorClient';

export const metadata: Metadata = {
  title: 'Sensor',
  robots: { index: false, follow: false },
  alternates: { canonical: '/night-watch/sensor' },
  description:
    'Turn this device into a camera-free room sensor, or watch every sensor as the main brain.',
};

export default function NightWatchSensorPage() {
  return <SensorClient />;
}
