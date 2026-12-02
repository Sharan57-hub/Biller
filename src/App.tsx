import React from 'react';
import { AnalyticsView } from './components/AnalyticsView';
import { AuthGate } from './components/AuthGate';
import { HeldOrdersModal } from './components/HeldOrdersModal';
import { NavRail } from './components/NavRail';
import { ProductsView } from './components/ProductsView';
import { RegisterView } from './components/RegisterView';
import { SettingsView } from './components/SettingsView';
import { StaffView } from './components/StaffView';
import { AuthProvider } from './context/AuthContext';
import { PosProvider, usePos } from './context/PosContext';

const PulseRegisterShell: React.FC = () => {
  const { workspaceLoading, activeView, toastMessage } = usePos();

  if (workspaceLoading) {
    return (
      <div className="min-h-screen bg-light-surface text-light-on-surface flex items-center justify-center p-6 font-body antialiased">
        <div className="flex flex-col items-center gap-3">
          <div className="w-11 h-11 rounded bg-light-primary text-light-on-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              point_of_sale
            </span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">Preparing your register...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface text-light-on-surface font-body antialiased">
      <NavRail />

      {activeView === 'register' && <RegisterView />}
      {activeView === 'inventory' && <ProductsView />}
      {activeView === 'staff' && <StaffView />}
      {activeView === 'analytics' && <AnalyticsView />}
      {activeView === 'settings' && <SettingsView />}

      <HeldOrdersModal />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded bg-light-inverse-surface text-light-inverse-on-surface flex items-center gap-2 border border-light-outline-variant shadow-sm"
        >
          <span className="material-symbols-outlined text-[18px] text-success" aria-hidden="true">
            check_circle
          </span>
          <span className="font-body text-body-sm whitespace-nowrap">{toastMessage}</span>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <AuthGate>
        <PosProvider>
          <PulseRegisterShell />
        </PosProvider>
      </AuthGate>
    </AuthProvider>
  );
}
