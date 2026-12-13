import { staffHome } from '@shared/lib/utils';

// Gde je aplikacija učenika (prijava za sve osim admina). U razvoju: VITE_APP_URL=http://localhost:5173/
export const APP_URL = import.meta.env.VITE_APP_URL || '/';
export const homeFor = (u) => (u ? staffHome(u) : '/admin');
