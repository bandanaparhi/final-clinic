import { redirect } from 'next/navigation';

// Server Component: send "/" to the dashboard instead of rendering a second copy of it.
export default function Home() {
  redirect('/dashboard');
}
