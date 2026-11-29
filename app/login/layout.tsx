import type { Metadata } from 'next';

// The login page is a Client Component, so its metadata lives here.
export const metadata: Metadata = {
  title: 'Log in',
  robots: { index: false, follow: false },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
