import katex from 'katex';

import { Text } from '@/components/Text';

import 'katex/dist/katex.min.css';

function renderMath(tex: string, displayMode: boolean): string {
  return katex.renderToString(tex, {
    displayMode,
    throwOnError: false,
    strict: 'ignore',
  });
}

/** Centred display equation with a plain-English caption. Scrolls sideways on a narrow screen. */
export function Equation({ tex, caption }: { tex: string; caption: string }) {
  const html = renderMath(tex, true);

  return (
    <figure className='flex max-w-full flex-col items-center gap-2'>
      <div
        className='w-full overflow-x-auto text-center [&_.katex-display]:my-1'
        // oxlint-disable-next-line react/no-danger -- KaTeX HTML from a trusted static TeX string
        dangerouslySetInnerHTML={{ __html: html }}
      />
      <Text
        as='figcaption'
        variant='muted'
        size='sm'
        className='max-w-xl text-center text-pretty'
      >
        {caption}
      </Text>
    </figure>
  );
}

/** Inline KaTeX that can scroll instead of widening the page. */
export function MathText({ tex }: { tex: string }) {
  const html = renderMath(tex, false);

  return (
    <span
      className='inline-block max-w-full overflow-x-auto align-middle
        [&_.katex]:text-[1.05em]'
      // oxlint-disable-next-line react/no-danger -- KaTeX HTML from a trusted static TeX string
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
