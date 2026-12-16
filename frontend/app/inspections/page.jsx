import { redirect } from 'next/navigation';

// Not built yet: there is no table behind this screen, so it isn't shown.
export default function InspectionsRedirect() {
  redirect('/dashboard');
}
