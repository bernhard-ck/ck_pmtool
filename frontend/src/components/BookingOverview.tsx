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
  ChevronUp
} from 'lucide-react';

interface Booking {
  id: number;
  status: 'AVAILABLE' | 'PENCIL' | 'CONFIRMED' | 'CANCELLED';
  crewMember?: {
    id: number;
    firstName: string;
    lastName: string;
    type: string;
  };
  notes?: string;
}

interface Position {
  id: number;
  role: string;
  bookings: Booking[];
}

interface Project {
  id: number;
  name: string;
  positions: Position[];
}

interface CrewMember {
  id: number;
  firstName: string;
  lastName: string;
  type: string;
  skills: string[];
}

const BookingOverview: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [allCrew, setAllCrew] = useState<CrewMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [isAddingPosition, setIsAddingPosition] = useState(false);
  const [newRole, setNewRole] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [projectsRes, crewRes] = await Promise.all([
        axios.get('http://localhost:3001/api/projects'),
        axios.get('http://localhost:3001/api/crew')
      ]);
      setProjects(projectsRes.data);
      setAllCrew(crewRes.data);
      if (projectsRes.data.length > 0 && !selectedProjectId) {
        setSelectedProjectId(projectsRes.data[0].id);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const selectedProject = projects.find(p => p.id === selectedProjectId);

  const handleAddPosition = async () => {
    if (!selectedProjectId || !newRole) return;
    try {
      await axios.post(`http://localhost:3001/api/projects/${selectedProjectId}/positions`, { role: newRole });
      setNewRole('');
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
        status: 'PENCIL'
      });
      fetchData();
    } catch (error) {
      console.error('Error allocating crew:', error);
    }
  };

  if (loading) return <div className="text-center p-10">Loading bookings...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <h2 className="text-2xl font-bold text-gray-800">Crew Bookings</h2>
        <div className="flex items-center gap-3">
          <label className="text-sm font-medium text-gray-600">Project:</label>
          <select 
            className="bg-white border border-gray-300 rounded-md px-3 py-2 text-sm focus:ring-blue-500 focus:border-blue-500"
            value={selectedProjectId || ''}
            onChange={(e) => setSelectedProjectId(Number(e.target.value))}
          >
            {projects.map(p => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
      </div>

      {selectedProject ? (
        <div className="bg-white rounded-lg shadow border border-gray-200 overflow-hidden">
          <div className="p-4 bg-gray-50 border-b border-gray-200 flex justify-between items-center">
            <h3 className="font-semibold text-gray-700">Positions to Fill</h3>
            <button 
              onClick={() => setIsAddingPosition(!isAddingPosition)}
              className="text-sm bg-blue-600 text-white px-3 py-1.5 rounded flex items-center gap-1 hover:bg-blue-700 transition"
            >
              <Plus size={16} /> Add Position
            </button>
          </div>

          {isAddingPosition && (
            <div className="p-4 bg-blue-50 border-b border-blue-100 flex gap-3">
              <input 
                type="text" 
                placeholder="e.g. Sound Engineer"
                className="flex-1 border border-blue-200 rounded px-3 py-1.5 text-sm"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                autoFocus
              />
              <button 
                onClick={handleAddPosition}
                className="bg-blue-600 text-white px-4 py-1.5 rounded text-sm font-medium"
              >
                Save
              </button>
              <button 
                onClick={() => setIsAddingPosition(false)}
                className="text-gray-500 text-sm px-2"
              >
                Cancel
              </button>
            </div>
          )}

          <div className="divide-y divide-gray-100">
            {selectedProject.positions.length === 0 ? (
              <div className="p-8 text-center text-gray-500 italic">
                No positions added to this project yet.
              </div>
            ) : (
              selectedProject.positions.map((pos) => (
                <div key={pos.id} className="p-4 hover:bg-gray-50/50 transition">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-gray-900">{pos.role}</span>
                        <span className="text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded uppercase">Role</span>
                      </div>
                      
                      <div className="mt-2 space-y-2">
                        {pos.bookings.length === 0 ? (
                          <div className="flex items-center gap-2 text-sm text-amber-600 bg-amber-50 w-fit px-2 py-1 rounded">
                            <Clock size={14} /> Unallocated
                          </div>
                        ) : (
                          pos.bookings.map((booking) => (
                            <div key={booking.id} className="flex items-center justify-between bg-white border border-gray-100 p-2 rounded shadow-sm">
                              <div className="flex items-center gap-3">
                                <div className={`w-2 h-2 rounded-full ${
                                  booking.status === 'CONFIRMED' ? 'bg-green-500' :
                                  booking.status === 'PENCIL' ? 'bg-amber-500' :
                                  'bg-red-500'
                                }`} />
                                <div>
                                  <div className="text-sm font-medium">
                                    {booking.crewMember ? `${booking.crewMember.firstName} ${booking.crewMember.lastName}` : 'Unknown'}
                                  </div>
                                  <div className="text-[10px] text-gray-400 uppercase">{booking.status}</div>
                                </div>
                              </div>
                              <div className="flex items-center gap-1">
                                <button 
                                  onClick={() => handleUpdateBookingStatus(booking.id, 'CONFIRMED')}
                                  className="p-1 text-gray-400 hover:text-green-600 transition" title="Confirm"
                                >
                                  <CheckCircle size={16} />
                                </button>
                                <button 
                                  onClick={() => handleUpdateBookingStatus(booking.id, 'CANCELLED')}
                                  className="p-1 text-gray-400 hover:text-red-600 transition" title="Cancel"
                                >
                                  <XCircle size={16} />
                                </button>
                                <button className="p-1 text-gray-300 hover:text-gray-600 ml-2">
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <select 
                        className="text-xs border border-gray-200 rounded px-2 py-1.5 bg-white"
                        onChange={(e) => {
                          if (e.target.value) handleAllocateCrew(pos.id, Number(e.target.value));
                        }}
                        defaultValue=""
                      >
                        <option value="" disabled>Allocate Crew...</option>
                        {allCrew.map(c => (
                          <option key={c.id} value={c.id}>{c.firstName} {c.lastName} ({c.type})</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              ))
            )}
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
