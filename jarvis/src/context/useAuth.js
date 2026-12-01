import { createContext, useContext } from 'react';

// [FULLSTACK-WIRE]: Separate context and hook module to keep Vite Fast Refresh lint clean
export const AuthContext = createContext(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
