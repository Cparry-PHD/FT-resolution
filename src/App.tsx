import { AppProvider, useApp } from './context/AppContext';
import { Layout } from './components/Layout';
import { TodayView } from './views/TodayView';
import { ProgressView } from './views/ProgressView';
import { HistoryView } from './views/HistoryView';
import { SettingsView } from './views/SettingsView';

function AppContent() {
  const { activeView, isLoading } = useApp();

  return (
    <Layout>
      {isLoading ? (
        <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-500 dark:text-slate-400">
          Loading local data…
        </div>
      ) : activeView === 'today' ? (
        <TodayView />
      ) : activeView === 'progress' ? (
        <ProgressView />
      ) : activeView === 'history' ? (
        <HistoryView />
      ) : (
        <SettingsView />
      )}
    </Layout>
  );
}

export function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

export default App;
