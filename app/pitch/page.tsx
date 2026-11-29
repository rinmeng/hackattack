import type { Metadata } from 'next';

import { PitchDeck } from '@/components/pitch/PitchDeck';

export const metadata: Metadata = {
  title: 'Pitch',
  description: 'The Ultrasense pitch deck. Press N for presenter notes.',
  // A presentation tool, not a page for search results.
  robots: { index: false, follow: false },
};

export default function PitchPage() {
  return <PitchDeck />;
}
