import React, { useState, useMemo } from 'react';
import { Truck } from 'lucide-react';

interface LogisticsModalProps {
  assets: any[];
  projects: any[];
  users: any[];
  onClose: () => void;
}

const LogisticsModal: React.FC<LogisticsModalProps> = ({ assets, projects, users, onClose }) => {
  const [filterType, setFilterType] = useState<'project' | 'user'>('project');
  const [selectedId, setSelectedId] = useState<number | ''>('');

  // Flatten all assets including children to compute totals
  const allAssets = useMemo(() => {
    const flat: any[] = [];
    const extract = (list: any[]) => {
      list.forEach(a => {
        flat.push(a);
        if (a.children) extract(a.children);
      });
    };
    extract(assets);
    return flat;
  }, [assets]);

  const assignedAssets = useMemo(() => {
    if (!selectedId) return [];
    return allAssets.filter(a => 
      filterType === 'project' ? a.projectId === selectedId : a.assigneeId === selectedId
    );
  }, [allAssets, filterType, selectedId]);

  const totals = useMemo(() => {
    let weight = 0;
    let volumeCm3 = 0;
    
    assignedAssets.forEach(a => {
      // Ignore cases if we are already counting their children? 
      // Wait, if a case is assigned, its children are also assigned?
      // Checkout assigns children to the project too! 
      // So if a case is assigned, we might double count if we count both the case weight and children weight.
      // Usually, a case's weight includes empty case. The children have their own weight. So counting both is correct.
      
      const qty = a.quantity || 1;
      if (a.weight) weight += a.weight * qty;
      
      if (a.dimLength && a.dimWidth && a.dimHeight) {
        volumeCm3 += (a.dimLength * a.dimWidth * a.dimHeight) * qty;
      }
    });

    return {
      weight,
      volumeM3: volumeCm3 / 1000000 // Convert cm3 to m3
    };
  }, [assignedAssets]);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col">
        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 shrink-0">
          <h3 className="font-bold text-gray-800 flex items-center gap-2">
            <Truck size={18} className="text-gray-500" />
            Logistics Calculator
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 font-bold">&times;</button>
        </div>
        
        <div className="p-4 space-y-6">
          <div className="flex gap-2">
            <button
              onClick={() => { setFilterType('project'); setSelectedId(''); }}
              className={`flex-1 py-2 text-sm font-bold rounded-lg border \${filterType === 'project' ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-white border-gray-200 text-gray-500'}`}
            >
              By Project
            </button>
            <button
              onClick={() => { setFilterType('user'); setSelectedId(''); }}
              className={`flex-1 py-2 text-sm font-bold rounded-lg border \${filterType === 'user' ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-white border-gray-200 text-gray-500'}`}
            >
              By User
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">
              Select {filterType === 'project' ? 'Project' : 'User'}
            </label>
            <select
              value={selectedId}
              onChange={e => setSelectedId(e.target.value ? parseInt(e.target.value) : '')}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm font-bold text-gray-900 focus:border-blue-500 focus:outline-none"
            >
              <option value="">-- Select --</option>
              {filterType === 'project' 
                ? projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)
                : users.map(u => <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>)
              }
            </select>
          </div>

          {selectedId && (
            <div className="bg-gray-50 rounded-2xl p-6 border border-gray-200 flex flex-col items-center justify-center">
              <h4 className="font-black text-gray-900 text-xl mb-6">Total Logistics</h4>
              
              <div className="grid grid-cols-2 gap-8 w-full">
                <div className="flex flex-col items-center bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                  <span className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Total Weight</span>
                  <span className="text-3xl font-black text-blue-600">{totals.weight.toFixed(1)} <span className="text-base text-gray-500 font-bold">kg</span></span>
                </div>
                <div className="flex flex-col items-center bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                  <span className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Total Volume</span>
                  <span className="text-3xl font-black text-emerald-600">{totals.volumeM3.toFixed(2)} <span className="text-base text-gray-500 font-bold">m³</span></span>
                </div>
              </div>

              <p className="text-xs font-semibold text-gray-500 mt-6">
                Based on {assignedAssets.length} items checked out. (Items without dimensions are excluded from volume).
              </p>
            </div>
          )}
        </div>
        
        <div className="p-4 border-t border-gray-100 flex justify-end">
          <button onClick={onClose} className="px-6 py-2 bg-gray-900 text-white rounded-xl font-bold hover:bg-gray-800">
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default LogisticsModal;
