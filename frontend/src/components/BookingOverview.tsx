import React, { useEffect, useState } from 'react';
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
  X
} from 'lucide-react';

interface Booking {
  id: number;
  status: string;
  crewMember?: {
    id: number;
    firstName: string;
    lastName: string;
    displayName?: string;
    type: string;
  };
  notes?: string;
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
  skills: { name: string }[];
}

const getProjectMetrics = (project: Project) => {
  const totalPositions = project.positions.reduce((acc, pos) => acc + (pos.quantity || 1), 0);
  const confirmedBookings = project.positions.reduce((acc, pos) => {
    return acc + pos.bookings.filter(b => b.status === 'CONFIRMED').length;
  }, 0);
  const openPositions = Math.max(0, totalPositions - confirmedBookings);
  const fillPercentage = totalPositions > 0 ? Math.round((confirmedBookings / totalPositions) * 100) : 0;
  return { totalPositions, confirmedBookings, openPositions, fillPercentage };
};

const BookingOverview: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [allCrew, setAllCrew] = useState<CrewMember[]>([]);
  const [globalSkills, setGlobalSkills] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [isAddingPosition, setIsAddingPosition] = useState(false);
  const [newPositionData, setNewPositionData] = useState({ role: '', quantity: 1, startDate: '', endDate: '' });
  const [projectSearchTerm, setProjectSearchTerm] = useState('');
  const [isProjectSelectorOpen, setIsProjectSelectorOpen] = useState(false);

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

  const handleUpdateBookingStatus = async (bookingId: number, status: string) => {
    try {
      await axios.patch(`http://localhost:3001/api/bookings/${bookingId}`, { status });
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
            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-sm flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Open Positions</p>
                    <h3 className={`text-3xl font-black ${openPositions > 0 ? 'text-amber-500' : 'text-green-500'}`}>{openPositions} <span className="text-sm uppercase tracking-tight text-gray-300">/ {totalPositions}</span></h3>
                  </div>
                  <div className="w-16 h-16 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-500 shadow-inner">
                    <Users size={32} />
                  </div>
                </div>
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
              {selectedProject.positions.length === 0 ? (
                <div className="p-32 text-center text-gray-300 font-black uppercase tracking-[0.3em] text-xs bg-gray-50/30 rounded-[3rem]">
                  No positions added to this project yet.
                </div>
              ) : (
                selectedProject.positions.map((pos) => {
                  const confirmedCount = pos.bookings.filter(b => b.status === 'CONFIRMED').length;
                  const fillRate = Math.round((confirmedCount / (pos.quantity || 1)) * 100);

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
                          </div>
                          
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {pos.bookings.length === 0 ? (
                              <div className="col-span-full py-8 text-center border-2 border-dashed border-gray-100 rounded-3xl">
                                <div className="text-[10px] font-black text-gray-300 uppercase tracking-widest flex items-center justify-center gap-2">
                                  <Clock size={14} /> Unallocated Position
                                </div>
                              </div>
                            ) : (
                              pos.bookings.map((booking) => {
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

                                return (
                                  <div key={booking.id} className="flex flex-col p-5 bg-white border border-gray-100 rounded-3xl shadow-sm hover:shadow-md transition-all">
                                    <div className="flex justify-between items-start mb-4">
                                      <div className="flex items-center gap-3">
                                        <div className={`w-2.5 h-2.5 rounded-full ${getStatusStyles(booking.status)}`} />
                                        <div>
                                          <div className="text-sm font-black text-gray-900 uppercase tracking-tight truncate max-w-[120px]">
                                            {booking.crewMember ? (booking.crewMember.displayName || `${booking.crewMember.firstName} ${booking.crewMember.lastName}`) : 'Unknown'}
                                          </div>
                                          <div className="text-[8px] text-gray-400 font-black uppercase tracking-widest mt-0.5">{booking.status.replace(/_/g, ' ')}</div>
                                        </div>
                                      </div>
                                      <button 
                                        onClick={() => handleDeleteBooking(booking.id)}
                                        className="p-1.5 text-gray-200 hover:text-red-500 transition-colors"
                                      >
                                        <X size={14} />
                                      </button>
                                    </div>
                                    
                                    <div className="mt-auto pt-4 border-t border-gray-50">
                                      <select 
                                        className="w-full text-[9px] font-black uppercase tracking-widest bg-gray-50 border-none rounded-lg px-2 py-1.5 outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                                        value={booking.status}
                                        onChange={(e) => handleUpdateBookingStatus(booking.id, e.target.value)}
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
                          <select 
                            className="text-xs font-bold border border-gray-200 rounded-xl px-4 py-3 bg-white w-full outline-none focus:ring-2 focus:ring-blue-500 shadow-sm uppercase transition-all"
                            onChange={(e) => {
                              if (e.target.value) handleAllocateCrew(pos.id, Number(e.target.value));
                              e.target.value = "";
                            }}
                            defaultValue=""
                          >
                            <option value="" disabled>SELECT CREW...</option>
                            {allCrew
                              .filter(c => c.skills.some((s: any) => s.name.toLowerCase() === pos.role.toLowerCase()))
                              .map(c => (
                                <option key={c.id} value={c.id}>
                                  {c.displayName || `${c.firstName} ${c.lastName}`.toUpperCase()}
                                </option>
                              ))
                            }
                          </select>
                          <div className="mt-2 text-[8px] font-black text-gray-300 uppercase tracking-tighter text-right">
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
