import type { Metadata } from 'next';

import { SensorClient } from '@/components/night-watch/sensor/SensorClient';

export const metadata: Metadata = {
  title: 'Sensor',
  description: 'Turn this device into a camera-free room sensor.',
};

export default function NightWatchSensorPage() {
  return <SensorClient />;
}
