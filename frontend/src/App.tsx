import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import axios from 'axios';
import { API_URL } from './api';
import ProjectDashboard from './components/ProjectDashboard';
import CrewList from './components/CrewList';
import BookingOverview from './components/BookingOverview';
import Settings from './components/Settings';
import Lists from './components/Lists';
import CompanyList from './components/CompanyList';
import SalesOverview from './components/SalesOverview';
import TasksDashboard from './components/tasks/TasksDashboard';
import { 
  LayoutDashboard, Users, CalendarRange, Settings as SettingsIcon, 
  List as ListIcon, Building2, LogOut, Loader2, Lock, DollarSign,
  ChevronLeft, ChevronRight, Menu, X as CloseIcon, UserCircle,
  ArrowUpDown, CheckSquare, Bell, Package
} from 'lucide-react';
import { useAuth } from './auth/AuthProvider';
import AssetsList from './components/Assets/AssetsList';

const Sidebar = ({ isCollapsed, setIsCollapsed, isMobileOpen, setIsMobileOpen }: { 
  isCollapsed: boolean, 
  setIsCollapsed: (v: boolean) => void,
  isMobileOpen: boolean,
  setIsMobileOpen: (v: boolean) => void
}) => {
  const location = useLocation();
  const { user, logout } = useAuth();
  const [isUserMenuOpen, setIsUserMenuOpen] = React.useState(false);
  
  const navItems = [
    { id: 'projects', label: 'Projects', path: '/projects', icon: <LayoutDashboard size={20} />, roles: ['Admin', 'Producer', 'External Producer', 'Production Assistant', 'Accountant', 'Crew'] },
    { id: 'tasks', label: 'Tasks', path: '/tasks', icon: <CheckSquare size={20} />, roles: ['Admin', 'Producer', 'External Producer', 'Production Assistant', 'Crew'] },
    { id: 'crew', label: 'Crew Database', path: '/crew', icon: <Users size={20} />, roles: ['Admin', 'Producer', 'External Producer', 'Production Assistant'] },
    { id: 'companies', label: 'Companies', path: '/companies', icon: <Building2 size={20} />, roles: ['Admin', 'Producer', 'Accountant'] },
    { id: 'assets', label: 'Assets', path: '/assets', icon: <Package size={20} />, roles: ['Admin', 'Producer', 'External Producer', 'Production Assistant', 'Accountant'] },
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

  const accountUrl = `${import.meta.env.VITE_KEYCLOAK_URL}/realms/${import.meta.env.VITE_KEYCLOAK_REALM}/account`;
  const primaryRole = user?.roles.find(r => !['default-roles-ck-productions', 'offline_access', 'uma_authorization'].includes(r)) || user?.roles[0];

  const [notifications, setNotifications] = useState<any[]>([]);
  const [isNotifOpen, setIsNotifOpen] = useState(false);

  useEffect(() => {
    if (user) {
      axios.get(`${API_URL}/api/notifications`).then(res => setNotifications(res.data)).catch(() => {});
      const interval = setInterval(() => {
        axios.get(`${API_URL}/api/notifications`).then(res => setNotifications(res.data)).catch(() => {});
      }, 60000); // Check every minute
      return () => clearInterval(interval);
    }
  }, [user]);

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const markAsRead = async (id: number) => {
    try {
      await axios.put(`${API_URL}/api/notifications/${id}/read`);
      setNotifications(notifications.map(n => n.id === id ? { ...n, isRead: true } : n));
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <>
      {/* Mobile Overlay */}
      {isMobileOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-sm transition-opacity"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      <aside className={`
        fixed inset-y-0 left-0 z-50 bg-blue-900 text-white flex flex-col transition-all duration-300 ease-in-out overflow-x-hidden
        ${isCollapsed ? 'w-20' : 'w-64'}
        ${isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        <div className={`flex items-center transition-all duration-300 ${isCollapsed ? 'p-4 justify-center' : 'p-6 justify-between'}`}>
          {!isCollapsed && (
            <div className="animate-in fade-in duration-300 whitespace-nowrap">
              <h1 className="text-xl font-bold tracking-tight">CK Productions</h1>
              <p className="text-blue-300 text-xs font-medium">Projectmanagement</p>
            </div>
          )}
          <button 
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="hidden lg:flex p-1.5 hover:bg-blue-800 rounded-lg text-blue-300 transition-colors shrink-0"
          >
            {isCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
          <button 
            onClick={() => setIsMobileOpen(false)}
            className="lg:hidden p-1.5 hover:bg-blue-800 rounded-lg text-blue-300 shrink-0"
          >
            <CloseIcon size={18} />
          </button>
        </div>
        
        <nav className="flex-1 mt-4 overflow-y-auto overflow-x-hidden no-scrollbar">
          {filteredNav.map((item) => {
            const isActive = location.pathname.startsWith(item.path);
            return (
              <Link
                key={item.id}
                to={item.path}
                onClick={() => setIsMobileOpen(false)}
                className={`w-full flex items-center transition-all duration-300 relative group ${
                  isCollapsed ? 'justify-center px-0 py-4' : 'gap-3 px-6 py-4'
                } ${
                  isActive 
                    ? 'bg-blue-800 text-white' 
                    : 'text-blue-300 hover:bg-blue-800/50 hover:text-white'
                }`}
              >
                <div className={`shrink-0 ${isActive ? 'text-blue-400' : 'group-hover:text-blue-400'}`}>
                  {item.icon}
                </div>
                {!isCollapsed && <span className="font-medium animate-in fade-in duration-300 whitespace-nowrap">{item.label}</span>}
                {isActive && <div className="absolute left-0 top-0 bottom-0 w-1 bg-blue-400" />}
                {isCollapsed && (
                  <div className="absolute left-full ml-2 px-2 py-1 bg-blue-800 text-white text-xs rounded opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-50">
                    {item.label}
                  </div>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-blue-800 relative">
          {/* Notifications Dropdown */}
          {isNotifOpen && (
            <div className={`
              absolute bottom-full bg-white rounded-2xl shadow-2xl mb-2 overflow-hidden text-gray-900 animate-in slide-in-from-bottom-2 duration-200 z-[60]
              ${isCollapsed ? 'w-64 left-20' : 'w-72 left-4 right-4'}
            `}>
              <div className="p-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
                <h3 className="font-black uppercase tracking-widest text-[10px] text-gray-500">Notifications</h3>
                {unreadCount > 0 && <span className="text-[9px] bg-blue-100 text-blue-600 px-2 py-0.5 rounded-full font-bold">{unreadCount} New</span>}
              </div>
              <div className="max-h-64 overflow-y-auto no-scrollbar">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-gray-400 italic">No notifications</div>
                ) : (
                  notifications.map(n => (
                    <div key={n.id} onClick={() => markAsRead(n.id)} className={`p-4 border-b border-gray-50 cursor-pointer hover:bg-blue-50 transition ${n.isRead ? 'opacity-50' : ''}`}>
                      <p className="text-xs font-bold text-gray-900">{n.title}</p>
                      <p className="text-[10px] text-gray-500 mt-1 line-clamp-2">{n.message}</p>
                      <p className="text-[8px] text-gray-400 mt-2 font-mono">{new Date(n.createdAt).toLocaleDateString()}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          <button 
            onClick={() => { setIsNotifOpen(!isNotifOpen); setIsUserMenuOpen(false); }}
            className={`w-full flex items-center transition-all duration-300 hover:bg-blue-800 group ${
              isCollapsed ? 'justify-center p-4 gap-0' : 'p-4 gap-3'
            }`}
          >
            <div className="relative">
              <Bell size={20} className="text-blue-300 group-hover:text-white transition-colors" />
              {unreadCount > 0 && <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full border-2 border-blue-900" />}
            </div>
            {!isCollapsed && (
              <div className="text-left flex-1 min-w-0 animate-in fade-in duration-300">
                <p className="text-sm font-bold text-blue-100">Notifications</p>
              </div>
            )}
          </button>
        </div>

        {/* Unified User Menu at Bottom */}
        <div className="border-t border-blue-800 relative">
          {isUserMenuOpen && (
            <div className={`
              absolute bottom-full bg-white rounded-2xl shadow-2xl mb-2 overflow-hidden text-gray-900 animate-in slide-in-from-bottom-2 duration-200 z-[60]
              ${isCollapsed ? 'w-48 left-20' : 'left-4 right-4'}
            `}>
              <div className="p-4 border-b border-gray-100 bg-gray-50">
                <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest">Logged in as</p>
                <p className="font-bold text-sm truncate">{user?.name}</p>
                <p className="text-[10px] text-blue-600 font-black uppercase">{primaryRole}</p>
              </div>
              <div className="p-1">
                <a 
                  href={accountUrl} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-gray-600 hover:bg-blue-50 hover:text-blue-600 transition-colors rounded-xl"
                  onClick={() => setIsUserMenuOpen(false)}
                >
                  <UserCircle size={18} />
                  Manage Account
                </a>
                <button 
                  onClick={logout}
                  className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-red-600 hover:bg-red-50 transition-colors rounded-xl text-left"
                >
                  <LogOut size={18} />
                  Logout Session
                </button>
              </div>
            </div>
          )}

          <button 
            onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
            className={`w-full flex items-center transition-all duration-300 hover:bg-blue-800 group ${
              isCollapsed ? 'justify-center p-4 gap-0' : 'p-4 gap-3'
            }`}
          >
            <div className="relative shrink-0">
              <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center font-black text-white shadow-lg border-2 border-blue-400 group-hover:scale-105 transition-transform">
                {user?.name?.[0].toUpperCase()}
              </div>
              <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 border-2 border-blue-900 rounded-full" />
            </div>
            {!isCollapsed && (
              <div className="text-left flex-1 min-w-0 animate-in fade-in duration-300">
                <p className="text-sm font-bold truncate">{user?.name}</p>
                <p className="text-[10px] text-blue-300 font-bold uppercase tracking-tighter truncate">{primaryRole}</p>
              </div>
            )}
            {!isCollapsed && <ArrowUpDown size={14} className={`text-blue-400 transition-transform duration-200 shrink-0 ${isUserMenuOpen ? 'rotate-180' : ''}`} />}
          </button>
        </div>

        {!isCollapsed && (
          <div className="px-6 py-3 text-[9px] text-blue-400 font-bold uppercase tracking-widest flex justify-between items-center opacity-50">
            <span>v1.2.0-PRO</span>
            {import.meta.env.DEV && import.meta.env.VITE_USE_DEV_AUTH === 'true' && <span>DEV</span>}
          </div>
        )}
      </aside>
    </>
  );
};

const App: React.FC = () => {
  const { isAuthenticated, isLoading, login } = useAuth();
  const [isCollapsed, setIsCollapsed] = React.useState(false);
  const [isMobileOpen, setIsMobileOpen] = React.useState(false);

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
            <p className="text-gray-400 font-bold uppercase tracking-widest text-[10px] mt-2">CK Projectmanagement</p>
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
        <Sidebar 
          isCollapsed={isCollapsed} 
          setIsCollapsed={setIsCollapsed} 
          isMobileOpen={isMobileOpen}
          setIsMobileOpen={setIsMobileOpen}
        />

        <main className={`flex-1 transition-all duration-300 ${isCollapsed ? 'lg:ml-20' : 'lg:ml-64'} min-w-0`}>
          {/* Mobile Header */}
          <header className="lg:hidden bg-white border-b border-gray-100 p-4 flex justify-between items-center sticky top-0 z-30">
            <div className="flex items-center gap-3">
              <button 
                onClick={() => setIsMobileOpen(true)}
                className="p-2 hover:bg-gray-50 rounded-lg text-gray-600"
              >
                <Menu size={24} />
              </button>
              <h1 className="text-lg font-black text-blue-900 uppercase tracking-tighter">CK PM</h1>
            </div>
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-xs shadow-md">
              {useAuth().user?.name?.[0].toUpperCase()}
            </div>
          </header>

          <div className="p-4 md:p-8 overflow-y-auto">
            <Routes>
              <Route path="/" element={<ProjectDashboard />} />
              <Route path="/projects" element={<ProjectDashboard />} />
              <Route path="/tasks" element={<TasksDashboard />} />
              <Route path="/crew" element={<CrewList />} />
              <Route path="/companies" element={<CompanyList />} />
              <Route path="/assets" element={<AssetsList />} />
              <Route path="/bookings" element={<BookingOverview />} />
              <Route path="/sales" element={<SalesOverview />} />
              <Route path="/lists" element={<Lists />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </main>
      </div>
    </Router>
  );
};

export default App;
