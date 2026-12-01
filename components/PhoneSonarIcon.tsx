import { PhoneSonarIcon } from '@/components/DeviceSonarIcon';
import { cn } from '@/lib/utils';

export { PhoneSonarIcon } from '@/components/DeviceSonarIcon';
export type { SensorDeviceKind } from '@/components/DeviceSonarIcon';
export {
  DeviceSonarIcon,
  LaptopSonarIcon,
  TabletSonarIcon,
  SENSOR_DEVICES,
} from '@/components/DeviceSonarIcon';

/** Phone-sonar mark with optional expanding rings, for empty/waiting states. */
export function PhoneSonarMark({
  className,
  pulsing = true,
  iconClassName,
}: {
  className?: string;
  pulsing?: boolean;
  iconClassName?: string;
}) {
  return (
    <span
      className={cn(
        'relative inline-flex size-16 items-center justify-center',
        className
      )}
    >
      {pulsing ? (
        <>
          <span
            className='sonar-ring absolute inset-0 rounded-full border-2
              border-[var(--scope-trace)]'
          />
          <span
            className='sonar-ring absolute inset-0 rounded-full border-2
              border-[var(--scope-trace)] [animation-delay:1.2s]'
          />
        </>
      ) : null}
      <span
        className='relative flex size-12 items-center justify-center rounded-2xl border
          bg-card shadow-sm'
      >
        <PhoneSonarIcon className={cn('size-6', iconClassName)} />
      </span>
    </span>
  );
}
