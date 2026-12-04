import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Reset Password | Unigather',
  description: 'Set a new password for your Unigather account.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export default function ResetPasswordLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
