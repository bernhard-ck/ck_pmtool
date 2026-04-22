import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { 
  Users, 
  Plus, 
  CheckCircle, 
  Clock, 
  XCircle, 
  UserPlus, 
  Trash2,
  ChevronDown,
  ChevronUp,
  Search,
  Calendar,
  Briefcase,
  X,
  Edit3,
  Star,
  DollarSign
} from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';

interface RateCard {
  id?: number;
  title?: string;
  rate8hr?: number;
  rate10hr?: number;
  rate12hr?: number;
  travelDayRate?: number;
  buyoutRate?: number;
  mileageRate?: number;
}

interface Booking {
  id: number;
  status: string;
  startDate?: string;
  endDate?: string;
  crewMemberId?: number;
  crewMember?: {
    id: number;
    firstName: string;
    lastName: string;
    displayName?: string;
    type: string;
    rating?: number;
    rateCards?: RateCard[];
  };
  notes?: string;
  rateType?: 'RATE_CARD' | 'CUSTOM_DAY' | 'CUSTOM_TOTAL';
  rateCardId?: number;
  rateCard?: RateCard;
  selectedRate?: string;
  customRate?: number | string;
  totalKm?: number | string;
  mileageExpenses?: number | string | null;
  mealExpenses?: number | string;
  otherExpenses?: number | string;
}

interface Position {
  id: number;
  role: string;
  quantity: number;
  startDate?: string;
  endDate?: string;
  bookings: Booking[];
}

interface Project {
  id: number;
  name: string;
  startDate?: string;
  endDate?: string;
  positions: Position[];
}

interface CrewMember {
  id: number;
  firstName: string;
  lastName: string;
  displayName?: string;
  type: string;
  rating?: number;
  skills: { name: string }[];
}

const getProjectMetrics = (project: Project) => {
  const totalPositions = (project.positions || []).reduce((acc, pos) => acc + (pos.quantity || 1), 0);
  const confirmedBookings = (project.positions || []).reduce((acc, pos) => {
    return acc + (pos.bookings || []).filter(b => b.status === 'CONFIRMED').length;
  }, 0);
  const openPositions = Math.max(0, totalPositions - confirmedBookings);
  const fillPercentage = totalPositions > 0 ? Math.round((confirmedBookings / totalPositions) * 100) : 0;
  return { totalPositions, confirmedBookings, openPositions, fillPercentage };
};

const parseNum = (val: any) => typeof val === 'string' ? parseFloat(val.replace(',', '.')) || 0 : Number(val || 0);

const calculateBookingTotal = (booking: Partial<Booking>) => {
  if (!booking.startDate || !booking.endDate) return 0;
  const start = new Date(booking.startDate);
  const end = new Date(booking.endDate);
  const days = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1);

  let baseRate = 0;

  if (booking.rateType === 'CUSTOM_TOTAL') {
    baseRate = parseNum(booking.customRate);
  } else if (booking.rateType === 'CUSTOM_DAY') {
    baseRate = parseNum(booking.customRate) * days;
  } else if (booking.rateType === 'RATE_CARD' && booking.rateCard && booking.selectedRate) {
    const rateValue = (booking.rateCard as any)[booking.selectedRate] || 0;
    baseRate = rateValue * days;
  }

  const defaultMileageRate = booking.rateCard?.mileageRate || booking.crewMember?.rateCards?.[0]?.mileageRate || 0;
  const appliedMileageRate = (booking.mileageExpenses !== undefined && booking.mileageExpenses !== null && booking.mileageExpenses !== '') 
    ? parseNum(booking.mileageExpenses) 
    : defaultMileageRate;
    
  const mileageTotal = parseNum(booking.totalKm) * appliedMileageRate;

  return baseRate + mileageTotal + parseNum(booking.mealExpenses) + parseNum(booking.otherExpenses);
};

const EuropeanNumberInput: React.FC<{
  value: any;
  onChange: (val: string) => void;
  placeholder?: string;
  className?: string;
}> = ({ value, onChange, placeholder, className }) => {
  const [displayValue, setDisplayValue] = useState(String(value ?? '').replace('.', ','));

  useEffect(() => {
    setDisplayValue(String(value ?? '').replace('.', ','));
  }, [value]);

  return (
    <input
      type="text"
      className={className}
      placeholder={placeholder}
      value={displayValue}
      onChange={(e) => {
        const val = e.target.value;
        // Allow only digits, one comma or point, and leading zeros
        if (/^[0-9]*[.,]?[0-9]*$/.test(val) || val === '') {
          setDisplayValue(val);
          onChange(val);
        }
      }}
    />
  );
};

const SearchableCrewDropdown: React.FC<{
  allCrew: CrewMember[];
  role: string;
  onSelect: (id: number) => void;
  hasSensitiveAccess: boolean;
}> = ({ allCrew, role, onSelect, hasSensitiveAccess }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [openUpwards, setOpenUpwards] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const filteredCrew = allCrew
    .filter(c => c.skills.some((s: any) => s.name.toLowerCase() === role.toLowerCase()))
    .filter(c => {
      if (!searchTerm) return true;
      const fullSearch = searchTerm.toLowerCase();
      return (
        c.firstName.toLowerCase().includes(fullSearch) ||
        c.lastName.toLowerCase().includes(fullSearch) ||
        (c.displayName || '').toLowerCase().includes(fullSearch)
      );
    });

  const displayCrew = searchTerm ? filteredCrew : filteredCrew.slice(0, 5);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleDropdown = () => {
    if (!isOpen && dropdownRef.current) {
      const rect = dropdownRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUpwards(spaceBelow < 300);
    }
    setIsOpen(!isOpen);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <div 
        className="flex items-center gap-2 border border-gray-200 rounded-xl px-4 py-3 bg-white w-full cursor-pointer hover:border-blue-400 transition-all shadow-sm"
        onClick={toggleDropdown}
      >
        <Search size={14} className="text-gray-400" />
        <span className="text-xs font-bold text-gray-400 uppercase tracking-widest truncate">
          {isOpen ? 'Searching...' : 'Select Crew Member...'}
        </span>
      </div>

      {isOpen && (
        <div className={`absolute z-50 left-0 right-0 bg-white border border-gray-100 rounded-[1.5rem] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 ${openUpwards ? 'bottom-full mb-2' : 'top-full mt-2'}`}>
          <div className="p-3 border-b border-gray-50 bg-gray-50/50">
            <input 
              autoFocus
              className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500 shadow-inner"
              placeholder="Type name to search..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onClick={(e) => e.stopPropagation()}
            />
          </div>
          <div className="max-h-60 overflow-y-auto no-scrollbar">
            {displayCrew.length > 0 ? (
              displayCrew.map(c => (
                <button
                  key={c.id}
                  className="w-full text-left px-5 py-4 hover:bg-blue-50 transition-colors border-b border-gray-50 last:border-0 flex items-center justify-between group"
                  onClick={() => {
                    onSelect(c.id);
                    setIsOpen(false);
                    setSearchTerm('');
                  }}
                >
                  <div className="flex flex-col">
                    <span className="text-[11px] font-black text-gray-900 uppercase tracking-tight group-hover:text-blue-600 transition-colors">
                      {c.displayName || `${c.firstName} ${c.lastName}`}
                    </span>
                    <span className="text-[8px] font-black text-gray-400 uppercase tracking-[0.1em]">
                      {c.type.replace('_', ' ')}
                    </span>
                  </div>
                  {hasSensitiveAccess && (
                    <div className="flex gap-0.5">
                      {[1, 2, 3, 4, 5].map(star => (
                        <Star key={star} size={8} className={star <= (c.rating || 0) ? 'fill-amber-400 text-amber-400' : 'text-gray-200'} />
                      ))}
                    </div>
                  )}
                </button>
              ))
            ) : (
              <div className="p-8 text-center text-[10px] font-black text-gray-300 uppercase tracking-widest">
                No matching crew found
              </div>
            )}
          </div>
          {!searchTerm && filteredCrew.length > 5 && (
            <div className="p-3 bg-gray-50 text-center border-t border-gray-50">
              <span className="text-[8px] font-black text-gray-400 uppercase tracking-widest">
                Showing top 5 — search to see more ({filteredCrew.length} total)
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const BookingOverview: React.FC = () => {
  const { user } = useAuth();
  const hasSensitiveAccess = user?.roles?.some(r => ['Admin', 'Accountant', 'Producer', 'External Producer'].includes(r));
  const [projects, setProjects] = useState<Project[]>([]);
  const [allCrew, setAllCrew] = useState<CrewMember[]>([]);
  const [globalSkills, setGlobalSkills] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [isAddingPosition, setIsAddingPosition] = useState(false);
  const [newPositionData, setNewPositionData] = useState({ role: '', quantity: 1, startDate: '', endDate: '' });
  const [projectSearchTerm, setProjectSearchTerm] = useState('');
  const [isProjectSelectorOpen, setIsProjectSelectorOpen] = useState(false);
  const [editingBookingId, setEditingBookingId] = useState<number | null>(null);
  const [editingBookingData, setEditingBookingData] = useState<Partial<Booking>>({});
  const [editingPositionId, setEditingPositionId] = useState<number | null>(null);
  const [editingPositionData, setEditingPositionData] = useState<any>({});

  const BOOKING_STATUS_OPTIONS = [
    'PROPOSED', 'AVAILABILITY_REQUESTED', 'PENCILED', 'CONFIRMED', 'DECLINED', 'CANCELLED_BY_CREW', 'CANCELLED_BY_PRODUCER'
  ];

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [projectsRes, crewRes, skillsRes] = await Promise.all([
        axios.get('http://localhost:3001/api/projects'),
        axios.get('http://localhost:3001/api/crew'),
        axios.get('http://localhost:3001/api/settings/skills')
      ]);
      
      const sortedProjects = [...projectsRes.data].sort((a, b) => {
        const now = new Date();
        const startA = a.startDate ? new Date(a.startDate) : new Date(0);
        const startB = b.startDate ? new Date(b.startDate) : new Date(0);
        const endA = a.endDate ? new Date(a.endDate) : new Date(0);
        const endB = b.endDate ? new Date(b.endDate) : new Date(0);

        const isActiveA = now >= startA && now <= endA;
        const isActiveB = now >= startB && now <= endB;
        const isFutureA = startA > now;
        const isFutureB = startB > now;

        if (isActiveA && !isActiveB) return -1;
        if (!isActiveA && isActiveB) return 1;
        if (isFutureA && !isFutureB) return -1;
        if (!isFutureA && isFutureB) return 1;

        return startA.getTime() - startB.getTime();
      });

      setProjects(sortedProjects);
      setAllCrew(crewRes.data);
      setGlobalSkills(skillsRes.data.map((s: any) => s.name));
      
      if (sortedProjects.length > 0 && !selectedProjectId) {
        setSelectedProjectId(sortedProjects[0].id);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const selectedProject = projects.find(p => p.id === selectedProjectId);

  const handleAddPosition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectId || !newPositionData.role) return;
    try {
      await axios.post(`http://localhost:3001/api/projects/${selectedProjectId}/positions`, newPositionData);
      setNewPositionData({ role: '', quantity: 1, startDate: '', endDate: '' });
      setIsAddingPosition(false);
      fetchData();
    } catch (error) {
      console.error('Error adding position:', error);
    }
  };

  const handleUpdateBooking = async (bookingId: number, data: Partial<Booking>) => {
    try {
      const sanitizedData = {
        ...data,
        customRate: typeof data.customRate === 'string' ? parseFloat(data.customRate.replace(',', '.')) : data.customRate,
        totalKm: typeof data.totalKm === 'string' ? parseFloat(data.totalKm.replace(',', '.')) : data.totalKm,
        mileageExpenses: typeof data.mileageExpenses === 'string' ? (data.mileageExpenses === '' ? null : parseFloat(data.mileageExpenses.replace(',', '.'))) : data.mileageExpenses,
        mealExpenses: typeof data.mealExpenses === 'string' ? parseFloat(data.mealExpenses.replace(',', '.')) : data.mealExpenses,
        otherExpenses: typeof data.otherExpenses === 'string' ? parseFloat(data.otherExpenses.replace(',', '.')) : data.otherExpenses,
      };
      await axios.patch(`http://localhost:3001/api/bookings/${bookingId}`, sanitizedData);
      setEditingBookingId(null);
      fetchData();
    } catch (error) {
      console.error('Error updating booking:', error);
    }
  };

  const handleAllocateCrew = async (positionId: number, crewMemberId: number) => {
    try {
      await axios.post(`http://localhost:3001/api/positions/${positionId}/book`, { 
        crewMemberId,
        status: 'PROPOSED'
      });
      fetchData();
    } catch (error) {
      console.error('Error allocating crew:', error);
    }
  };

  const handleUpdatePosition = async (positionId: number, data: any) => {
    try {
      await axios.patch(`http://localhost:3001/api/positions/${positionId}`, data);
      setEditingPositionId(null);
      fetchData();
    } catch (error) {
      console.error('Error updating position:', error);
    }
  };

  const handleDeletePosition = async (id: number) => {
    if (!window.confirm('Delete this position and all its bookings?')) return;
    try {
      await axios.delete(`http://localhost:3001/api/positions/${id}`);
      fetchData();
    } catch (error) {
      console.error('Error deleting position:', error);
    }
  };

  const handleDeleteBooking = async (id: number) => {
    if (!window.confirm('Delete this booking?')) return;
    try {
      await axios.delete(`http://localhost:3001/api/bookings/${id}`);
      fetchData();
    } catch (error) {
      console.error('Error deleting booking:', error);
    }
  };

  const formatDate = (dateStr?: string) => dateStr ? new Date(dateStr).toLocaleDateString() : 'TBD';

  if (loading) return <div className="text-center p-20 font-black text-blue-600 animate-pulse uppercase tracking-[0.3em] text-xs">Loading production landscape...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-blue-600 text-white rounded-2xl shadow-lg"><Users size={24} /></div>
          <div>
            <h2 className="text-xl font-black text-gray-900 uppercase tracking-tight">Crew Bookings</h2>
            <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest mt-1">Cross-project resource allocation</p>
          </div>
        </div>

        <div className="relative w-full md:w-96">
          <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1 mb-2 block">Select Production</label>
          <div className="relative">
            <div 
              className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-6 py-4 text-sm font-bold shadow-sm flex items-center justify-between cursor-pointer hover:border-blue-300 transition-all"
              onClick={() => setIsProjectSelectorOpen(!isProjectSelectorOpen)}
            >
              <span className="truncate">{selectedProject?.name || 'SELECT A PROJECT...'}</span>
              <ChevronDown size={18} className={`text-gray-400 transition-transform ${isProjectSelectorOpen ? 'rotate-180' : ''}`} />
            </div>

            {isProjectSelectorOpen && (
              <div className="absolute z-50 left-0 right-0 mt-2 bg-white border border-gray-200 rounded-[2rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                <div className="p-4 border-b border-gray-50 bg-gray-50/50">
                  <div className="relative">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                    <input 
                      autoFocus
                      className="w-full bg-white border border-gray-200 rounded-xl pl-12 pr-6 py-3 text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Search projects..."
                      value={projectSearchTerm}
                      onChange={(e) => setProjectSearchTerm(e.target.value)}
                    />
                  </div>
                </div>
                <div className="max-h-80 overflow-y-auto no-scrollbar">
                  {projects
                    .filter(p => p.name.toLowerCase().includes(projectSearchTerm.toLowerCase()))
                    .map(p => (
                      <button
                        key={p.id}
                        className={`w-full text-left px-8 py-4 text-sm font-bold uppercase transition-colors hover:bg-blue-50 flex items-center justify-between group ${p.id === selectedProjectId ? 'bg-blue-50 text-blue-600' : 'text-gray-600'}`}
                        onClick={() => {
                          setSelectedProjectId(p.id);
                          setIsProjectSelectorOpen(false);
                          setProjectSearchTerm('');
                        }}
                      >
                        <span className="truncate">{p.name}</span>
                        {p.startDate && <span className="text-[8px] font-black text-gray-300 group-hover:text-blue-300 transition-colors ml-4">{formatDate(p.startDate)}</span>}
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {selectedProject ? (
        <div className="space-y-6 animate-in fade-in duration-300">
          {/* Project Metrics Header */}
          {(() => {
            const { openPositions, fillPercentage, totalPositions, confirmedBookings } = getProjectMetrics(selectedProject);
            const projectTotal = (selectedProject.positions || []).reduce((acc, pos) => {
              return acc + (pos.bookings || []).reduce((bAcc, b) => bAcc + calculateBookingTotal(b), 0);
            }, 0);
            
            return (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-sm flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Open Positions</p>
                    <h3 className={`text-3xl font-black ${openPositions > 0 ? 'text-amber-500' : 'text-green-500'}`}>{openPositions} <span className="text-sm uppercase tracking-tight text-gray-300">/ {totalPositions}</span></h3>
                  </div>
                  <div className="w-16 h-16 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-500 shadow-inner">
                    <Users size={32} />
                  </div>
                </div>

                {hasSensitiveAccess && (
                  <div className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-sm flex items-center justify-between group">
                    <div>
                      <p className="text-[10px] font-black text-amber-600 uppercase tracking-widest mb-1">Total Project Budget</p>
                      <h3 className="text-3xl font-black text-amber-900">€{projectTotal.toLocaleString('de-DE', { minimumFractionDigits: 2 })}</h3>
                    </div>
                    <div className="w-16 h-16 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600 shadow-inner">
                      <DollarSign size={32} />
                    </div>
                  </div>
                )}

                <div className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-sm">
                  <div className="flex justify-between items-end mb-4">
                    <div>
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Crewing Fill Rate</p>
                      <h3 className="text-3xl font-black text-blue-600">{fillPercentage}% <span className="text-sm uppercase tracking-tight text-gray-300">FILLED</span></h3>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-black text-green-500 uppercase tracking-widest mb-1">{confirmedBookings} CONFIRMED</p>
                    </div>
                  </div>
                  <div className="w-full bg-gray-100 h-3 rounded-full overflow-hidden shadow-inner border border-gray-50">
                    <div 
                      className={`h-full transition-all duration-1000 ${fillPercentage === 100 ? 'bg-green-500' : 'bg-blue-600 shadow-[0_0_15px_rgba(37,99,235,0.4)]'}`}
                      style={{ width: `${fillPercentage}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-200 overflow-hidden">
            <div className="p-8 bg-gray-50 border-b border-gray-200 flex justify-between items-center">
              <div>
                <h3 className="text-sm font-black text-gray-700 uppercase tracking-widest">Positions Management</h3>
                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-tighter mt-0.5">Assign personnel to project roles</p>
              </div>
              <button 
                onClick={() => setIsAddingPosition(!isAddingPosition)}
                className="bg-blue-600 text-white px-8 py-3 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-3 hover:bg-blue-700 transition shadow-xl shadow-blue-100"
              >
                {isAddingPosition ? <X size={16} /> : <Plus size={16} />} {isAddingPosition ? 'Cancel' : 'New Position'}
              </button>
            </div>

            {isAddingPosition && (
              <form onSubmit={handleAddPosition} className="p-10 bg-blue-50/30 border-b border-blue-100 space-y-8 animate-in slide-in-from-top-4 duration-300">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <div className="space-y-1">
                    <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Role / Skill</label>
                    <select 
                      className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-blue-500 bg-white uppercase"
                      value={newPositionData.role} 
                      onChange={(e) => setNewPositionData({...newPositionData, role: e.target.value})}
                      required
                    >
                      <option value="" disabled>SELECT ROLE...</option>
                      {globalSkills.map(skill => <option key={skill} value={skill}>{skill}</option>)}
                      <option value="CUSTOM">+ ENTER CUSTOM ROLE...</option>
                    </select>
                    {newPositionData.role === 'CUSTOM' && (
                      <input 
                        autoFocus
                        placeholder="ENTER NEW ROLE..."
                        className="mt-2 w-full border border-blue-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm outline-none ring-2 ring-blue-50 uppercase"
                        onBlur={(e) => {
                          const val = e.target.value.trim();
                          if (val) setNewPositionData({...newPositionData, role: val});
                        }}
                      />
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Quantity</label>
                    <input 
                      type="number" min="1" 
                      className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-blue-500" 
                      value={newPositionData.quantity} 
                      onChange={(e) => setNewPositionData({...newPositionData, quantity: parseInt(e.target.value) || 1})}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Start Date</label>
                    <input 
                      type="date" 
                      className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-blue-500" 
                      value={newPositionData.startDate} 
                      onChange={(e) => setNewPositionData({...newPositionData, startDate: e.target.value})}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">End Date</label>
                    <input 
                      type="date" 
                      className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-blue-500" 
                      value={newPositionData.endDate} 
                      onChange={(e) => setNewPositionData({...newPositionData, endDate: e.target.value})}
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button type="submit" className="bg-blue-600 text-white px-10 py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] shadow-lg hover:bg-blue-700 transition">Initialize Position</button>
                </div>
              </form>
            )}

            <div className="divide-y divide-gray-100">
              {(selectedProject.positions || []).length === 0 ? (
                <div className="p-32 text-center text-gray-300 font-black uppercase tracking-[0.3em] text-xs bg-gray-50/30 rounded-[3rem]">
                  No positions added to this project yet.
                </div>
              ) : (
                (selectedProject.positions || []).map((pos) => {
                  const confirmedCount = (pos.bookings || []).filter(b => b.status === 'CONFIRMED').length;
                  const fillRate = Math.round((confirmedCount / (pos.quantity || 1)) * 100);
                  const positionTotal = (pos.bookings || []).reduce((acc, b) => acc + calculateBookingTotal(b), 0);
                  const isEditingPosition = editingPositionId === pos.id;

                  if (isEditingPosition) {
                    return (
                      <div key={pos.id} className="p-8 bg-blue-50/50 animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex justify-between items-center mb-6">
                          <h3 className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Edit Position</h3>
                          <button onClick={() => setEditingPositionId(null)} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
                          <div className="space-y-1">
                            <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Role</label>
                            <input 
                              className="w-full border border-blue-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-blue-500"
                              value={editingPositionData.role}
                              onChange={(e) => setEditingPositionData({...editingPositionData, role: e.target.value})}
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Quantity</label>
                            <input 
                              type="number" min="1"
                              className="w-full border border-blue-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-blue-500"
                              value={editingPositionData.quantity}
                              onChange={(e) => setEditingPositionData({...editingPositionData, quantity: parseInt(e.target.value) || 1})}
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Start Date</label>
                            <input 
                              type="date"
                              className="w-full border border-blue-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-blue-500"
                              value={editingPositionData.startDate?.split('T')[0] || ''}
                              onChange={(e) => setEditingPositionData({...editingPositionData, startDate: e.target.value})}
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">End Date</label>
                            <input 
                              type="date"
                              className="w-full border border-blue-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-blue-500"
                              value={editingPositionData.endDate?.split('T')[0] || ''}
                              onChange={(e) => setEditingPositionData({...editingPositionData, endDate: e.target.value})}
                            />
                          </div>
                        </div>
                        <div className="flex justify-end gap-3">
                          <button 
                            onClick={() => handleDeletePosition(pos.id)}
                            className="bg-red-50 text-red-600 px-6 py-3 rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-red-100 transition"
                          >
                            Delete Position
                          </button>
                          <button 
                            onClick={() => handleUpdatePosition(pos.id, editingPositionData)}
                            className="bg-blue-600 text-white px-10 py-3 rounded-xl text-[9px] font-black uppercase tracking-widest shadow-lg shadow-blue-100 hover:bg-blue-700 transition"
                          >
                            Save Changes
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={pos.id} className="p-8 hover:bg-gray-50/50 transition-all group">
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-8">
                        <div className="flex-1 space-y-6">
                          <div className="flex items-center gap-4">
                            <span className="text-xl font-black text-gray-900 uppercase tracking-tight">{pos.role}</span>
                            <span className={`text-[9px] font-black px-2.5 py-1 rounded-full uppercase tracking-widest border ${confirmedCount >= (pos.quantity || 1) ? 'bg-green-50 text-green-600 border-green-100' : 'bg-blue-50 text-blue-600 border-blue-100'}`}>
                              {confirmedCount} / {pos.quantity || 1} CONFIRMED
                            </span>
                            <div className="flex items-center gap-2 text-[10px] font-bold text-gray-400 uppercase tracking-tighter ml-4">
                              <Calendar size={12} /> {formatDate(pos.startDate)} — {formatDate(pos.endDate)}
                            </div>
                            {hasSensitiveAccess && positionTotal > 0 && (
                              <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-50 rounded-lg border border-amber-100 ml-4">
                                <DollarSign size={10} className="text-amber-600" />
                                <span className="text-[10px] font-black text-amber-700 uppercase tracking-tighter">€{positionTotal.toLocaleString('de-DE', { minimumFractionDigits: 2 })} Total</span>
                              </div>
                            )}
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity ml-auto md:ml-0">
                              <button 
                                onClick={() => {
                                  setEditingPositionId(pos.id);
                                  setEditingPositionData({
                                    role: pos.role,
                                    quantity: pos.quantity,
                                    startDate: pos.startDate,
                                    endDate: pos.endDate
                                  });
                                }}
                                className="p-2 text-gray-300 hover:text-blue-500 transition-colors"
                              >
                                <Edit3 size={16} />
                              </button>
                              <button 
                                onClick={() => handleDeletePosition(pos.id)}
                                className="p-2 text-gray-300 hover:text-red-500 transition-colors"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </div>
                          
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {(pos.bookings || []).length === 0 ? (
                              <div className="col-span-full py-8 text-center border-2 border-dashed border-gray-100 rounded-3xl">
                                <div className="text-[10px] font-black text-gray-300 uppercase tracking-widest flex items-center justify-center gap-2">
                                  <Clock size={14} /> Unallocated Position
                                </div>
                              </div>
                            ) : (
                              (pos.bookings || []).map((booking) => {
                                const getStatusStyles = (status: string) => {
                                  switch(status) {
                                    case 'CONFIRMED': return 'bg-green-500';
                                    case 'PENCILED': return 'bg-amber-500';
                                    case 'AVAILABILITY_REQUESTED': return 'bg-amber-300';
                                    case 'PROPOSED': return 'bg-blue-500';
                                    case 'DECLINED': return 'bg-red-400';
                                    case 'CANCELLED_BY_CREW': return 'bg-red-600';
                                    case 'CANCELLED_BY_PRODUCER': return 'bg-gray-500';
                                    default: return 'bg-gray-200';
                                  }
                                };

                                const isEditing = editingBookingId === booking.id;

                                if (isEditing) {
                                  return (
                                    <div key={booking.id} className="flex flex-col p-5 bg-blue-50 border border-blue-200 rounded-3xl shadow-lg animate-in zoom-in-95 duration-200">
                                      <div className="flex justify-between items-center mb-4">
                                        <h4 className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Edit Booking</h4>
                                        <button onClick={() => setEditingBookingId(null)} className="text-gray-400 hover:text-gray-600"><X size={14} /></button>
                                      </div>
                                      
                                      <div className="space-y-4">
                                        <div className="space-y-1">
                                          <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Status</label>
                                          <select 
                                            className="w-full text-[10px] font-bold uppercase bg-white border border-blue-100 rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                            value={editingBookingData.status}
                                            onChange={(e) => setEditingBookingData({...editingBookingData, status: e.target.value})}
                                          >
                                            {BOOKING_STATUS_OPTIONS.map(opt => (
                                              <option key={opt} value={opt}>{opt.replace(/_/g, ' ')}</option>
                                            ))}
                                          </select>
                                        </div>

                                        <div className="grid grid-cols-2 gap-2">
                                          <div className="space-y-1">
                                            <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">From</label>
                                            <input 
                                              type="date"
                                              className="w-full text-[10px] font-bold bg-white border border-blue-100 rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                              value={editingBookingData.startDate?.split('T')[0] || ''}
                                              onChange={(e) => setEditingBookingData({...editingBookingData, startDate: e.target.value})}
                                            />
                                          </div>
                                          <div className="space-y-1">
                                            <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Until</label>
                                            <input 
                                              type="date"
                                              className="w-full text-[10px] font-bold bg-white border border-blue-100 rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                              value={editingBookingData.endDate?.split('T')[0] || ''}
                                              onChange={(e) => setEditingBookingData({...editingBookingData, endDate: e.target.value})}
                                            />
                                          </div>
                                        </div>

                                        <div className="space-y-1">
                                          <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Notes</label>
                                          <textarea 
                                            className="w-full text-[10px] font-bold bg-white border border-blue-100 rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-blue-500 h-16 resize-none"
                                            placeholder="Booking notes..."
                                            value={editingBookingData.notes || ''}
                                            onChange={(e) => setEditingBookingData({...editingBookingData, notes: e.target.value})}
                                          />
                                        </div>

                                        {hasSensitiveAccess && (
                                          <div className="space-y-4 border-t border-blue-100 pt-4 mt-4">
                                            <div className="flex items-center gap-2 text-[9px] font-black text-amber-600 uppercase tracking-widest mb-2">
                                              <DollarSign size={12} /> Financial configuration
                                            </div>
                                            
                                            <div className="space-y-3">
                                              <div className="space-y-1">
                                                <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Rate Type</label>
                                                <select 
                                                  className="w-full text-[10px] font-bold uppercase bg-white border border-blue-100 rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                                  value={editingBookingData.rateType || ''}
                                                  onChange={(e) => setEditingBookingData({...editingBookingData, rateType: e.target.value as any})}
                                                >
                                                  <option value="">None / TBD</option>
                                                  <option value="RATE_CARD">Use Rate Card</option>
                                                  <option value="CUSTOM_DAY">Custom Day Rate</option>
                                                  <option value="CUSTOM_TOTAL">Custom Total Rate</option>
                                                </select>
                                              </div>

                                              {editingBookingData.rateType === 'RATE_CARD' && (
                                                <div className="space-y-3">
                                                  <div className="space-y-1">
                                                    <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Select Rate Card</label>
                                                    <select 
                                                      className="w-full text-[10px] font-bold uppercase bg-white border border-blue-100 rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                                      value={editingBookingData.rateCardId || ''}
                                                      onChange={(e) => {
                                                        const id = parseInt(e.target.value);
                                                        const card = booking.crewMember?.rateCards?.find(rc => rc.id === id);
                                                        setEditingBookingData({...editingBookingData, rateCardId: id, rateCard: card});
                                                      }}
                                                    >
                                                      <option value="" disabled>Choose a card...</option>
                                                      {booking.crewMember?.rateCards?.map(rc => (
                                                        <option key={rc.id} value={rc.id}>
                                                          {rc.title || 'Untitled Card'} (€{rc.rate10hr}/10h)
                                                        </option>
                                                      ))}
                                                    </select>
                                                  </div>
                                                  
                                                  <div className="space-y-1">
                                                    <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Select Specific Rate</label>
                                                    <select 
                                                      className="w-full text-[10px] font-bold uppercase bg-white border border-blue-100 rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                                      value={editingBookingData.selectedRate || ''}
                                                      onChange={(e) => setEditingBookingData({...editingBookingData, selectedRate: e.target.value})}
                                                    >
                                                      <option value="" disabled>Choose an entry...</option>
                                                      <option value="rate8hr">8 Hour Rate</option>
                                                      <option value="rate10hr">10 Hour Rate</option>
                                                      <option value="rate12hr">12 Hour Rate</option>
                                                      <option value="travelDayRate">Travel Day</option>
                                                      <option value="buyoutRate">Buyout</option>
                                                    </select>
                                                  </div>
                                                </div>
                                              )}

                                              {(editingBookingData.rateType === 'CUSTOM_DAY' || editingBookingData.rateType === 'CUSTOM_TOTAL') && (
                                                <div className="space-y-1">
                                                  <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Custom Amount (€)</label>
                                                  <EuropeanNumberInput 
                                                    className="w-full text-[10px] font-bold bg-white border border-blue-100 rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                                    placeholder="e.g. 500,00"
                                                    value={editingBookingData.customRate}
                                                    onChange={(val) => setEditingBookingData({...editingBookingData, customRate: val as any})}
                                                  />
                                                </div>
                                              )}

                                              <div className="space-y-1">
                                                <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Total Kilometers</label>
                                                <EuropeanNumberInput 
                                                  className="w-full text-[10px] font-bold bg-white border border-blue-100 rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                                  placeholder="e.g. 150,5"
                                                  value={editingBookingData.totalKm}
                                                  onChange={(val) => setEditingBookingData({...editingBookingData, totalKm: val as any})}
                                                />
                                              </div>

                                              <div className="grid grid-cols-3 gap-2">
                                                <div className="space-y-1">
                                                  <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Rate / km (€)</label>
                                                  <EuropeanNumberInput 
                                                    className="w-full text-[10px] font-bold bg-white border border-blue-100 rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                                    placeholder={(() => {
                                                      const activeMileageRate = editingBookingData.rateCard?.mileageRate || booking.crewMember?.rateCards?.[0]?.mileageRate || 0;
                                                      return activeMileageRate.toLocaleString('de-DE', { minimumFractionDigits: 2 });
                                                    })()}
                                                    value={editingBookingData.mileageExpenses}
                                                    onChange={(val) => setEditingBookingData({...editingBookingData, mileageExpenses: val as any})}
                                                  />
                                                </div>
                                                <div className="space-y-1">
                                                  <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Meals (€)</label>
                                                  <EuropeanNumberInput 
                                                    className="w-full text-[10px] font-bold bg-white border border-blue-100 rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                                    placeholder="0,00"
                                                    value={editingBookingData.mealExpenses}
                                                    onChange={(val) => setEditingBookingData({...editingBookingData, mealExpenses: val as any})}
                                                  />
                                                </div>
                                                <div className="space-y-1">
                                                  <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Other (€)</label>
                                                  <EuropeanNumberInput 
                                                    className="w-full text-[10px] font-bold bg-white border border-blue-100 rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                                    placeholder="0,00"
                                                    value={editingBookingData.otherExpenses}
                                                    onChange={(val) => setEditingBookingData({...editingBookingData, otherExpenses: val as any})}
                                                  />
                                                </div>
                                              </div>

                                              <div className="bg-amber-600/10 p-3 rounded-xl border border-amber-600/20 flex justify-between items-center">
                                                <span className="text-[8px] font-black text-amber-900 uppercase tracking-widest">Estimated Total</span>
                                                <span className="text-xs font-black text-amber-900">€{calculateBookingTotal(editingBookingData).toLocaleString('de-DE', { minimumFractionDigits: 2 })}</span>
                                              </div>
                                            </div>
                                          </div>
                                        )}

                                        <button 
                                          onClick={() => handleUpdateBooking(booking.id, editingBookingData)}
                                          className="w-full bg-blue-600 text-white py-2 rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-blue-700 transition shadow-md shadow-blue-100"
                                        >
                                          Save Changes
                                        </button>
                                      </div>
                                    </div>
                                  );
                                }

                                return (
                                  <div key={booking.id} className="flex flex-col p-5 bg-white border border-gray-100 rounded-3xl shadow-sm hover:shadow-md transition-all group/booking">
                                    <div className="flex justify-between items-start mb-4">
                                      <div className="flex items-center gap-3">
                                        <div className={`w-2.5 h-2.5 rounded-full ${getStatusStyles(booking.status)}`} />
                                        <div>
                                          <div className="text-sm font-black text-gray-900 uppercase tracking-tight truncate max-w-[120px]">
                                            {booking.crewMember ? (booking.crewMember.displayName || `${booking.crewMember.firstName} ${booking.crewMember.lastName}`) : 'Unknown'}
                                          </div>
                                          <div className="flex items-center gap-2">
                                            <div className="text-[8px] text-gray-400 font-black uppercase tracking-widest mt-0.5">{booking.status.replace(/_/g, ' ')}</div>
                                            {hasSensitiveAccess && typeof booking.crewMember?.rating === 'number' && (
                                              <div className="flex gap-0.5">
                                                {[1, 2, 3, 4, 5].map(star => (
                                                  <Star key={star} size={8} className={star <= (booking.crewMember?.rating || 0) ? 'fill-amber-400 text-amber-400' : 'text-gray-200'} />
                                                ))}
                                              </div>
                                            )}
                                          </div>

                                        </div>
                                      </div>
                                      <div className="flex items-center gap-1 opacity-0 group-hover/booking:opacity-100 transition-opacity">
                                        <button 
                                          onClick={() => {
                                            setEditingBookingId(booking.id);
                                            setEditingBookingData({
                                              status: booking.status,
                                              startDate: booking.startDate,
                                              endDate: booking.endDate,
                                              notes: booking.notes,
                                              rateType: booking.rateType,
                                              rateCardId: booking.rateCardId,
                                              customRate: booking.customRate,
                                              mileageExpenses: booking.mileageExpenses,
                                              mealExpenses: booking.mealExpenses,
                                              otherExpenses: booking.otherExpenses
                                            });
                                          }}
                                          className="p-1.5 text-gray-300 hover:text-blue-500 transition-colors"
                                        >
                                          <Edit3 size={14} />
                                        </button>
                                        <button 
                                          onClick={() => handleDeleteBooking(booking.id)}
                                          className="p-1.5 text-gray-300 hover:text-red-500 transition-colors"
                                        >
                                          <Trash2 size={14} />
                                        </button>
                                      </div>
                                    </div>

                                    {(booking.startDate || booking.endDate) && (
                                      <div className="mb-3 flex items-center gap-2 text-[8px] font-black text-gray-400 uppercase tracking-tighter">
                                        <Calendar size={10} /> {formatDate(booking.startDate)} — {formatDate(booking.endDate)}
                                      </div>
                                    )}

                                    {booking.notes && (
                                      <div className="mb-4 p-2 bg-gray-50 rounded-lg text-[8px] text-gray-500 font-medium italic line-clamp-2">
                                        "{booking.notes}"
                                      </div>
                                    )}

                                    {hasSensitiveAccess && (booking.rateType === 'CUSTOM_DAY' || booking.rateType === 'CUSTOM_TOTAL' || (booking.crewMember?.rateCards && booking.crewMember.rateCards.length > 0)) && (
                                      <div className="mb-4 space-y-2 border-t border-amber-50 pt-3">
                                        <div className="text-[8px] font-black text-amber-600 uppercase tracking-widest flex items-center justify-between">
                                          <div className="flex items-center gap-1"><DollarSign size={10} /> {booking.rateType === 'RATE_CARD' ? 'Active Rate Card' : 'Custom Pricing'}</div>
                                          {booking.rateType === 'RATE_CARD' && booking.rateCard && (
                                            <div className="text-[7px] bg-amber-100/50 px-1.5 py-0.5 rounded italic truncate max-w-[80px]">
                                              {booking.rateCard.title || 'Untitled Card'}
                                            </div>
                                          )}
                                        </div>
                                        <div className="grid grid-cols-2 gap-x-4 gap-y-1 bg-amber-50/30 p-2 rounded-xl border border-amber-100/50">
                                          <div className="flex justify-between items-center"><span className="text-[7px] font-bold text-gray-400 uppercase">Rate</span><span className="text-[9px] font-black text-gray-700">€{
                                            (booking.rateType === 'RATE_CARD' 
                                              ? (booking.rateCard && booking.selectedRate ? (booking.rateCard as any)[booking.selectedRate] : 0)
                                              : parseNum(booking.customRate)).toLocaleString('de-DE', { minimumFractionDigits: 2 })
                                          } {booking.rateType === 'CUSTOM_TOTAL' ? '(TOT)' : '(DAY)'}</span></div>
                                          <div className="flex justify-between items-center"><span className="text-[7px] font-bold text-gray-400 uppercase">Travel</span><span className="text-[9px] font-black text-gray-700">€{(booking.crewMember?.rateCards?.[0]?.travelDayRate || 0).toLocaleString('de-DE', { minimumFractionDigits: 2 })}</span></div>
                                          <div className="flex justify-between items-center"><span className="text-[7px] font-bold text-gray-400 uppercase">Mileage</span><span className="text-[9px] font-black text-gray-700">€{(() => {
                                            const defaultMileageRate = booking.rateCard?.mileageRate || booking.crewMember?.rateCards?.[0]?.mileageRate || 0;
                                            const appliedMileageRate = (booking.mileageExpenses !== null && booking.mileageExpenses !== undefined && booking.mileageExpenses !== '') 
                                              ? parseNum(booking.mileageExpenses) 
                                              : defaultMileageRate;
                                            const mileageTotal = parseNum(booking.totalKm) * appliedMileageRate;
                                            return mileageTotal.toLocaleString('de-DE', { minimumFractionDigits: 2 });
                                          })()}</span></div>
                                          <div className="flex justify-between items-center"><span className="text-[7px] font-bold text-gray-400 uppercase">Exp.</span><span className="text-[9px] font-black text-gray-700">€{(parseNum(booking.mealExpenses) + parseNum(booking.otherExpenses)).toLocaleString('de-DE', { minimumFractionDigits: 2 })}</span></div>
                                        </div>
                                        <div className="flex justify-between items-center px-2 pt-1 border-t border-amber-100/50">
                                          <span className="text-[8px] font-black text-amber-900 uppercase">Estimated Total</span>
                                          <span className="text-[10px] font-black text-amber-900">€{calculateBookingTotal(booking).toLocaleString('de-DE', { minimumFractionDigits: 2 })}</span>
                                        </div>
                                      </div>
                                    )}
                                    
                                    <div className="mt-auto pt-4 border-t border-gray-50">
                                      <select 
                                        className="w-full text-[9px] font-black uppercase tracking-widest bg-gray-50 border-none rounded-lg px-2 py-1.5 outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                                        value={booking.status}
                                        onChange={(e) => handleUpdateBooking(booking.id, { status: e.target.value })}
                                      >
                                        {BOOKING_STATUS_OPTIONS.map(opt => (
                                          <option key={opt} value={opt}>{opt.replace(/_/g, ' ')}</option>
                                        ))}
                                      </select>
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>

                        <div className="shrink-0 bg-gray-50/50 p-6 rounded-[2rem] border border-gray-100 shadow-inner min-w-[280px]">
                          <h5 className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-3 ml-1 flex items-center gap-2">
                            <UserPlus size={12} /> Allocate Qualified
                          </h5>
                          <SearchableCrewDropdown 
                            allCrew={allCrew} 
                            role={pos.role} 
                            onSelect={(crewMemberId) => handleAllocateCrew(pos.id, crewMemberId)} 
                            hasSensitiveAccess={!!hasSensitiveAccess}
                          />
                          <div className="mt-2 text-[8px] font-black text-gray-400 uppercase tracking-tighter text-right">
                            Skill filtered: "{pos.role}"
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="text-center p-20 bg-white rounded-lg border border-dashed border-gray-300 text-gray-400">
          No projects available to manage bookings.
        </div>
      )}
    </div>
  );
};

export default BookingOverview;
