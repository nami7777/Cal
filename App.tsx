
import React from 'react';
import { HashRouter, Routes, Route, Outlet } from 'react-router-dom';
import { AppProvider, useAppContext } from './context/AppContext';
import { Home } from './pages/Home';
import { ProfilePage } from './pages/Profile';
import { ScanPage } from './pages/ScanPage';
import { BottomNav } from './components/BottomNav';
import { Onboarding } from './components/Onboarding';
import { usePWA } from './hooks/usePWA';

const AppContainer: React.FC = () => {
  const { isInitialized, profile } = useAppContext();
  const { isUpdateAvailable, applyUpdate } = usePWA();

  if (!isInitialized) {
    return (
      <div className="h-screen flex items-center justify-center">
        <p>Loading...</p>
      </div>
    );
  }

  if (!profile) {
    return <Onboarding />;
  }

  return (
    <>
      <main className="min-h-screen bg-gray-900 text-white">
        <Outlet />
      </main>
      <BottomNav />
      {isUpdateAvailable && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 bg-indigo-600 text-white px-4 py-2 rounded-md shadow-lg z-50 flex items-center gap-4">
          <p>A new version is available!</p>
          <button onClick={applyUpdate} className="font-bold underline">Reload</button>
        </div>
      )}
    </>
  );
};

const App: React.FC = () => {
  return (
    <AppProvider>
      <HashRouter>
        <Routes>
          <Route path="/" element={<AppContainer />}>
            <Route index element={<Home />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="scan" element={<ScanPage />} />
          </Route>
        </Routes>
      </HashRouter>
    </AppProvider>
  );
};

export default App;