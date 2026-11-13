import './globals.css';
import { AppProvider } from '@/context/AppContext';
import AuthGuard from '@/components/AuthGuard';

export const metadata = {
  title: 'New Life Clinic — Doctor & Clinic Management System',
  description: 'Enterprise Doctor & Clinic Management System frontend built with Next.js, Tailwind CSS, and Recharts.',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#087E80',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-[#F1F5F9] font-sans text-slate-800 antialiased min-h-screen">
        <AppProvider>
          <AuthGuard>{children}</AuthGuard>
        </AppProvider>
      </body>
    </html>
  );
}
