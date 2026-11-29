import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

import { Text } from '@/components/Text';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface MarkdownDocProps {
  /** The Markdown source (GitHub-flavoured: tables and task lists work). */
  source: string;
  /**
   * Base URL for relative links in the document, such as the repo folder it lives in,
   * so links to other docs still go somewhere when it's shown as a page.
   */
  linkBase?: string;
}

/** Renders a Markdown document with the site's typography and table styles. */
export function MarkdownDoc({ source, linkBase }: MarkdownDocProps) {
  return (
    <Markdown
      remarkPlugins={[remarkGfm]}
      components={{
        h1: ({ children }) => (
          <Text variant='hd-xxl' className='mb-6 tracking-tight'>
            {children}
          </Text>
        ),
        h2: ({ children }) => (
          <Text variant='hd-lg' className='mt-14 mb-4 border-b pb-2 tracking-tight'>
            {children}
          </Text>
        ),
        h3: ({ children }) => (
          <Text variant='hd-md' className='mt-8 mb-3'>
            {children}
          </Text>
        ),
        p: ({ children }) => (
          <Text size='lg' className='my-4 leading-relaxed'>
            {children}
          </Text>
        ),
        blockquote: ({ children }) => (
          <blockquote className='my-4 border-l-4 border-foreground bg-muted/40 px-5 py-1'>
            {children}
          </blockquote>
        ),
        ul: ({ children }) => (
          <ul className='my-4 flex list-disc flex-col gap-2 pl-6'>{children}</ul>
        ),
        ol: ({ children }) => (
          <ol className='my-4 flex list-decimal flex-col gap-2 pl-6'>{children}</ol>
        ),
        li: ({ children }) => (
          <li className='text-base leading-relaxed md:text-lg [&>input]:mr-2'>
            {children}
          </li>
        ),
        hr: () => <hr className='my-12 border-border' />,
        code: ({ children }) => (
          <code className='bg-muted px-1.5 py-0.5 font-mono text-[0.9em]'>
            {children}
          </code>
        ),
        a: ({ href, children }) => {
          const external = href && /^https?:/.test(href);
          const url =
            href && !external && !href.startsWith('#') && linkBase
              ? new URL(href, linkBase).toString()
              : href;
          return (
            <a
              href={url}
              className='underline underline-offset-4'
              target={external || linkBase ? '_blank' : undefined}
              rel='noreferrer'
            >
              {children}
            </a>
          );
        },
        table: ({ children }) => (
          <div className='my-6 border'>
            <Table>{children}</Table>
          </div>
        ),
        thead: ({ children }) => <TableHeader>{children}</TableHeader>,
        tbody: ({ children }) => <TableBody>{children}</TableBody>,
        tr: ({ children }) => <TableRow>{children}</TableRow>,
        th: ({ children }) => (
          <TableHead className='whitespace-normal'>{children}</TableHead>
        ),
        td: ({ children }) => (
          <TableCell className='align-top whitespace-normal'>{children}</TableCell>
        ),
      }}
    >
      {source}
    </Markdown>
  );
}
