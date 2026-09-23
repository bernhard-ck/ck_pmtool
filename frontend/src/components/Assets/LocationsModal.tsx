import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_URL } from '../../api';
import { Loader2, Plus, Edit3, Trash2 } from 'lucide-react';

interface LocationsModalProps {
  onClose: () => void;
}

const LocationsModal: React.FC<LocationsModalProps> = ({ onClose }) => {
  const [locations, setLocations] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editId, setEditId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [newName, setNewName] = useState('');

  const fetchLocations = async () => {
    setIsLoading(true);
    try {
      const res = await axios.get(`${API_URL}/api/locations`);
      setLocations(res.data);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLocations();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    try {
      await axios.post(`${API_URL}/api/locations`, { name: newName });
      setNewName('');
      fetchLocations();
    } catch (error: any) {
      alert(error.response?.data?.error || "Failed to create location");
    }
  };

  const handleUpdate = async (id: number) => {
    if (!editName.trim()) return;
    try {
      await axios.put(`${API_URL}/api/locations/${id}`, { name: editName });
      setEditId(null);
      fetchLocations();
    } catch (error) {
      alert("Failed to update location");
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Are you sure? This might fail if assets are still assigned to this location.")) return;
    try {
      await axios.delete(`${API_URL}/api/locations/${id}`);
      fetchLocations();
    } catch (error) {
      alert("Failed to delete location. Make sure no assets are assigned to it.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[80vh]">
        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
          <h3 className="font-bold text-gray-800">Manage Locations</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 font-bold">&times;</button>
        </div>
        
        <div className="p-4 overflow-y-auto flex-1">
          <form onSubmit={handleAdd} className="flex gap-2 mb-6">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New location name..."
              className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <button type="submit" className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-1 text-sm font-semibold">
              <Plus size={16} /> Add
            </button>
          </form>

          {isLoading ? (
            <div className="py-8 flex justify-center"><Loader2 className="animate-spin text-blue-600" size={24} /></div>
          ) : locations.length === 0 ? (
            <div className="text-center text-sm text-gray-400 py-8">No locations found.</div>
          ) : (
            <div className="space-y-2">
              {locations.map(loc => (
                <div key={loc.id} className="flex items-center justify-between p-3 border border-gray-100 rounded-lg hover:bg-gray-50">
                  {editId === loc.id ? (
                    <div className="flex items-center gap-2 flex-1 mr-2">
                      <input
                        type="text"
                        autoFocus
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="flex-1 rounded-md border border-gray-300 px-2 py-1 text-sm focus:border-blue-500 focus:outline-none"
                      />
                      <button onClick={() => handleUpdate(loc.id)} className="text-xs font-bold text-white bg-green-600 px-2 py-1 rounded">Save</button>
                      <button onClick={() => setEditId(null)} className="text-xs font-bold text-gray-500 bg-gray-200 px-2 py-1 rounded">Cancel</button>
                    </div>
                  ) : (
                    <>
                      <span className="text-sm font-semibold text-gray-800">{loc.name}</span>
                      <div className="flex gap-1">
                        <button onClick={() => { setEditId(loc.id); setEditName(loc.name); }} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded">
                          <Edit3 size={14} />
                        </button>
                        <button onClick={() => handleDelete(loc.id)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LocationsModal;
