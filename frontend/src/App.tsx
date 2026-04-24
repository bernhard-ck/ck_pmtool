import React from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import ProjectDashboard from './components/ProjectDashboard';
import CrewList from './components/CrewList';
import BookingOverview from './components/BookingOverview';
import Settings from './components/Settings';
import Lists from './components/Lists';
import CompanyList from './components/CompanyList';
import SalesOverview from './components/SalesOverview';
import { LayoutDashboard, Users, CalendarRange, Settings as SettingsIcon, List as ListIcon, Building2, LogOut, Loader2, Lock, DollarSign } from 'lucide-react';
import { useAuth } from './auth/AuthProvider';

const Sidebar = () => {
  const location = useLocation();
  const { user, logout } = useAuth();
  
  const navItems = [
    { id: 'projects', label: 'Projects', path: '/projects', icon: <LayoutDashboard size={20} />, roles: ['Admin', 'Producer', 'External Producer', 'Production Assistant', 'Accountant', 'Crew'] },
    { id: 'crew', label: 'Crew Database', path: '/crew', icon: <Users size={20} />, roles: ['Admin', 'Producer', 'External Producer', 'Production Assistant'] },
    { id: 'companies', label: 'Companies', path: '/companies', icon: <Building2 size={20} />, roles: ['Admin', 'Producer', 'Accountant'] },
    { id: 'bookings', label: 'Bookings', path: '/bookings', icon: <CalendarRange size={20} />, roles: ['Admin', 'Producer', 'External Producer', 'Production Assistant'] },
    { id: 'sales', label: 'Sales', path: '/sales', icon: <DollarSign size={20} />, roles: ['Admin', 'Accountant'] },
    { id: 'lists', label: 'Lists', path: '/lists', icon: <ListIcon size={20} />, roles: ['Admin', 'Producer'] },
    { id: 'settings', label: 'Settings', path: '/settings', icon: <SettingsIcon size={20} />, roles: ['Admin', 'Accountant'] },
  ];

  const filteredNav = navItems.filter(item => {
    if (!user || !user.roles) return false;
    const userRolesLower = user.roles.map(r => r.toLowerCase());
    const itemRolesLower = item.roles.map(r => r.toLowerCase());
    return userRolesLower.some(role => itemRolesLower.includes(role));
  });

  return (
    <aside className="w-64 bg-blue-900 text-white flex flex-col fixed inset-y-0 left-0">
      <div className="p-6">
        <h1 className="text-xl font-bold tracking-tight">CK Productions</h1>
        <p className="text-blue-300 text-xs">Project Management</p>
        <div className="mt-4 flex items-center gap-3 p-2 bg-blue-800/50 rounded-xl">
          <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center font-bold text-sm">
            {user?.name?.[0].toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-widest truncate">{user?.name}</p>
            <p className="text-[8px] text-blue-300 font-bold uppercase tracking-tighter truncate">{user?.roles.join(', ')}</p>
          </div>
        </div>
      </div>
      
      <nav className="flex-1 mt-2">
        {filteredNav.map((item) => {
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

      <div className="mt-auto p-2">
        <button 
          onClick={logout}
          className="w-full flex items-center gap-3 px-4 py-4 text-blue-300 hover:text-white hover:bg-red-600/20 transition-all rounded-xl group"
        >
          <LogOut size={20} className="group-hover:translate-x-1 transition-transform" />
          <span className="font-bold text-xs uppercase tracking-widest">Logout Session</span>
        </button>
      </div>

      <div className="p-6 border-t border-blue-800 text-xs text-blue-400 flex justify-between items-center">
        <span>v1.1.0-AUTH</span>
        {import.meta.env.DEV && import.meta.env.VITE_USE_DEV_AUTH === 'true' && (
          <span className="px-2 py-0.5 bg-amber-500 text-white rounded-[4px] text-[8px] font-black uppercase">DEV MODE</span>
        )}
      </div>
    </aside>
  );
};

const App: React.FC = () => {
  const { isAuthenticated, isLoading, login } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-blue-900 flex flex-col items-center justify-center space-y-4">
        <Loader2 className="animate-spin text-white" size={48} />
        <p className="text-blue-200 font-black uppercase tracking-[0.3em] text-xs">Synchronizing Identity...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white p-12 rounded-[3rem] shadow-2xl border border-gray-100 text-center space-y-8 animate-in zoom-in-95 duration-500">
          <div className="w-24 h-24 bg-blue-50 rounded-[2rem] flex items-center justify-center mx-auto text-blue-600 shadow-inner">
            <Lock size={40} />
          </div>
          <div>
            <h2 className="text-3xl font-black text-gray-900 uppercase tracking-tighter">Secure Access</h2>
            <p className="text-gray-400 font-bold uppercase tracking-widest text-[10px] mt-2">CK Productions PM Tool</p>
          </div>
          <button 
            onClick={login}
            className="w-full bg-blue-600 text-white py-5 rounded-2xl font-black uppercase tracking-[0.2em] shadow-xl shadow-blue-100 hover:bg-blue-700 transition-all scale-100 hover:scale-[1.02] active:scale-95"
          >
            Authenticate via Keycloak
          </button>
          <p className="text-[10px] text-gray-300 font-medium">Restricted system. Unauthorized access is strictly prohibited.</p>
        </div>
      </div>
    );
  }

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
            <Route path="/sales" element={<SalesOverview />} />
            <Route path="/lists" element={<Lists />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
};

export default App;
