import type { SVGProps } from 'react';

import { cn } from '@/lib/utils';

export const SENSOR_DEVICES = ['Phone', 'Laptop', 'Tablet'] as const;
export type SensorDeviceKind = (typeof SENSOR_DEVICES)[number];

const svgProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  xmlns: 'http://www.w3.org/2000/svg',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

/** Shared sonar arcs, drawn to the right of the device, Lucide-style. */
function SonarArcs({ startX = 16.2 }: { startX?: number }) {
  return (
    <>
      <path d={`M${startX} 8.4c1.5 1.4 1.5 5.8 0 7.2`} />
      <path d={`M${startX + 2.2} 6.3c2.6 2.4 2.6 9 0 11.4`} />
      <path d={`M${startX + 4.4} 4.4c3.5 3.3 3.5 12 0 15.2`} />
    </>
  );
}

/** A spare phone emitting sonar arcs. Matches Lucide stroke, caps and `currentColor`. */
export function PhoneSonarIcon({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg {...svgProps} aria-hidden className={cn('lucide', className)} {...props}>
      <rect x='4' y='2.5' width='10' height='19' rx='2' />
      <path d='M7 6h4' />
      <path d='M8.5 18.5h1' />
      <SonarArcs />
    </svg>
  );
}

/** A laptop emitting sonar arcs, same stroke language as the phone icon. */
export function LaptopSonarIcon({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg {...svgProps} aria-hidden className={cn('lucide', className)} {...props}>
      <rect x='3' y='3.5' width='12.5' height='9.5' rx='1.4' />
      <circle cx='9.25' cy='5.3' r='0.55' fill='currentColor' stroke='none' />
      <path d='M3 13.5h12.5' />
      <path d='M1.6 17.5h15.3l-1.6-4H3.2z' />
      <SonarArcs startX={16.8} />
    </svg>
  );
}

/** A tablet emitting sonar arcs, wider than the phone, with a camera dot. */
export function TabletSonarIcon({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg {...svgProps} aria-hidden className={cn('lucide', className)} {...props}>
      <rect x='3.5' y='4' width='12' height='16' rx='2' />
      <circle cx='9.5' cy='6.2' r='0.55' fill='currentColor' stroke='none' />
      <path d='M8.2 17.8h2.6' />
      <SonarArcs startX={16.6} />
    </svg>
  );
}

export function DeviceSonarIcon({
  kind,
  ...props
}: SVGProps<SVGSVGElement> & { kind: SensorDeviceKind }) {
  switch (kind) {
    case 'Laptop':
      return <LaptopSonarIcon {...props} />;
    case 'Tablet':
      return <TabletSonarIcon {...props} />;
    default:
      return <PhoneSonarIcon {...props} />;
  }
}
