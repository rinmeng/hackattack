import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import type { Metadata } from 'next';
import Link from 'next/link';

import { Presentation } from 'lucide-react';

import { MarkdownDoc } from '@/components/Markdown';
import { Button } from '@/components/ui';

export const metadata: Metadata = {
  title: 'Pitch script',
  description: 'The word-for-word script for the Ultrasense pitch.',
  // Team notes, not a page for search results.
  robots: { index: false, follow: false },
};

/** The pitch script (docs/pitch/script.md) as a page, for rehearsing on a phone or laptop. */
export default async function ScriptPage() {
  // Read at build time; the page is static, so docs/pitch/script.md stays the one source.
  const source = await readFile(join(process.cwd(), 'docs/pitch/script.md'), 'utf8');

  return (
    <article className='mx-auto w-full max-w-4xl px-4 pt-24 pb-24 sm:px-6'>
      <Button
        variant='outline'
        className='mb-8'
        nativeButton={false}
        render={<Link href='/pitch' />}
      >
        <Presentation /> Open the deck
      </Button>
      <MarkdownDoc
        source={source}
        linkBase='https://github.com/rinmeng/hackattack/blob/main/docs/pitch/'
      />
    </article>
  );
}
