import type { Metadata } from 'next';

import { SensorClient } from '@/components/night-watch/sensor/SensorClient';

export const metadata: Metadata = {
  title: 'Night Watch sensor',
  description: 'Turn this device into a camera-free room sensor.',
};

export default function NightWatchSensorPage() {
  return <SensorClient />;
}
