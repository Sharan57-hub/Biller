import React from 'react';
import { useAuth } from '../context/AuthContext';

export const AuthGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading, signingIn, authError, signInWithGoogle } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-light-surface text-light-on-surface flex items-center justify-center p-6 font-body antialiased">
        <div className="flex flex-col items-center gap-3">
          <div className="w-11 h-11 rounded bg-light-primary text-light-on-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              point_of_sale
            </span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">Loading PulseRegister...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-light-surface text-light-on-surface flex items-center justify-center p-6 font-body antialiased">
        <div className="w-full max-w-md rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-8 flex flex-col gap-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                point_of_sale
              </span>
            </div>
            <div>
              <h1 className="font-display text-headline-md text-light-on-surface leading-tight">
                PulseRegister
              </h1>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Retail Counter &amp; Multi-Store POS
              </p>
            </div>
          </div>

          <div className="border-t border-light-outline-variant pt-5 flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="font-body text-title-md text-light-on-surface">Sign in to your terminal</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Access your store catalog, live register tickets, staff roles, and shift reports.
              </p>
            </div>

            {authError && (
              <div
                role="alert"
                className="rounded-sm bg-error-container text-error px-3 py-2.5 font-body text-body-sm border border-error/20"
              >
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={signInWithGoogle}
              disabled={signingIn}
              className="w-full h-11 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 font-body text-label-md flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                login
              </span>
              <span>{signingIn ? 'Signing in...' : 'Sign in with Google'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
