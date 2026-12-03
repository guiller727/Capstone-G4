import { RefreshCw, WifiOff } from 'lucide-react';
import { Layout } from './components/Layout';
import { Button } from './components/ui';
import { useStore } from './lib/store';
import { useRoute } from './lib/router';
import { Dashboard } from './pages/Dashboard';
import { Tasks } from './pages/Tasks';
import { Upcoming } from './pages/Upcoming';
import { Paper } from './pages/Paper';
import { Hardware } from './pages/Hardware';
import { Expenses } from './pages/Expenses';
import { Software } from './pages/Software';
import { Testing } from './pages/Testing';
import { Milestones } from './pages/Milestones';
import { Activity } from './pages/Activity';
import { DataPage } from './pages/Data';

const TITLES: Record<string, string> = {
  dashboard: 'Dashboard', tasks: 'Tasks', upcoming: 'Upcoming', paper: 'Research paper', hardware: 'Hardware',
  expenses: 'Expenses', software: 'Software', testing: 'Testing', milestones: 'Milestones', activity: 'Activity', data: 'Backup and data',
};

export default function App() {
  const { page, focus } = useRoute();
  const { loading, loadError, refresh, state } = useStore();
  document.title = `${TITLES[page]} · Capstone Tracker`;

  let body;
  if (loading) {
    body = (
      <div className="space-y-4" aria-busy="true" aria-label="Loading">
        <div className="h-8 w-2/3 animate-pulse rounded-lg bg-slate-200 dark:bg-navy-800" />
        <div className="h-64 animate-pulse rounded-2xl bg-slate-200 dark:bg-navy-800" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-200 dark:bg-navy-800" />)}
        </div>
      </div>
    );
  } else if (loadError && !state.chapters.length && !state.tasks.length) {
    body = (
      <div className="card mx-auto mt-10 max-w-md p-6 text-center">
        <WifiOff className="mx-auto h-10 w-10 text-slate-400" />
        <h1 className="mt-3 text-xl font-semibold">Can't load the tracker</h1>
        <p className="mt-1 text-slate-600 dark:text-slate-400">{loadError}</p>
        <Button className="mt-4" variant="primary" icon={<RefreshCw className="h-4 w-4" />} onClick={refresh}>Try again</Button>
      </div>
    );
  } else {
    body = {
      dashboard: <Dashboard />,
      tasks: <Tasks focus={focus} />,
      upcoming: <Upcoming focus={focus} />,
      paper: <Paper focus={focus} />,
      hardware: <Hardware focus={focus} />,
      expenses: <Expenses focus={focus} />,
      software: <Software focus={focus} />,
      testing: <Testing focus={focus} />,
      milestones: <Milestones focus={focus} />,
      activity: <Activity />,
      data: <DataPage />,
    }[page];
  }
  return <Layout page={page}>{body}</Layout>;
}
