import React from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import ProjectDashboard from './components/ProjectDashboard';
import CrewList from './components/CrewList';
import BookingOverview from './components/BookingOverview';
import Settings from './components/Settings';
import Lists from './components/Lists';
import CompanyList from './components/CompanyList';
import { LayoutDashboard, Users, CalendarRange, Settings as SettingsIcon, List as ListIcon, Building2 } from 'lucide-react';

const Sidebar = () => {
  const location = useLocation();
  
  const navItems = [
    { id: 'projects', label: 'Projects', path: '/projects', icon: <LayoutDashboard size={20} /> },
    { id: 'crew', label: 'Crew Database', path: '/crew', icon: <Users size={20} /> },
    { id: 'companies', label: 'Companies', path: '/companies', icon: <Building2 size={20} /> },
    { id: 'bookings', label: 'Bookings', path: '/bookings', icon: <CalendarRange size={20} /> },
    { id: 'lists', label: 'Lists', path: '/lists', icon: <ListIcon size={20} /> },
    { id: 'settings', label: 'Settings', path: '/settings', icon: <SettingsIcon size={20} /> },
  ];

  return (
    <aside className="w-64 bg-blue-900 text-white flex flex-col fixed inset-y-0 left-0">
      <div className="p-6">
        <h1 className="text-xl font-bold tracking-tight">CK Productions</h1>
        <p className="text-blue-300 text-xs">Project Management</p>
      </div>
      
      <nav className="flex-1 mt-6">
        {navItems.map((item) => {
          const isActive = location.pathname.startsWith(item.path);
          return (
            <Link
              key={item.id}
              to={item.path}
              className={`w-full flex items-center gap-3 px-6 py-4 transition-colors ${
                isActive 
                  ? 'bg-blue-800 border-l-4 border-blue-400' 
                  : 'hover:bg-blue-800/50'
              }`}
            >
              {item.icon}
              <span className="font-medium">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-6 border-t border-blue-800 text-xs text-blue-400">
        v1.0.0
      </div>
    </aside>
  );
};

const App: React.FC = () => {
  return (
    <Router>
      <div className="flex min-h-screen bg-gray-50">
        <Sidebar />

        <main className="flex-1 ml-64 p-8 overflow-y-auto">
          <Routes>
            <Route path="/" element={<ProjectDashboard />} />
            <Route path="/projects" element={<ProjectDashboard />} />
            <Route path="/crew" element={<CrewList />} />
            <Route path="/companies" element={<CompanyList />} />
            <Route path="/bookings" element={<BookingOverview />} />
            <Route path="/lists" element={<Lists />} />
            <Route path="/settings" element={<Settings />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
};

export default App;
