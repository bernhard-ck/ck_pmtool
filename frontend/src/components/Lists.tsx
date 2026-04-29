import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { API_URL } from '../api';
import { Tag as TagIcon, UserCheck, Merge, Trash2, Search, List as ListIcon, ShoppingBag, Filter, Calendar } from 'lucide-react';

const Lists: React.FC = () => {
  const [crewCategories, setCrewCategories] = useState<any[]>([]);
  const [crewSkills, setCrewSkills] = useState<any[]>([]);
  const [needsCategories, setNeedsCategories] = useState<any[]>([]);
  const [needsSubCategories, setNeedsSubCategories] = useState<any[]>([]);
  const [projectPhases, setProjectPhases] = useState<any[]>([]);
  const [taskCategories, setTaskCategories] = useState<any[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'categories' | 'skills' | 'needs_categories' | 'needs_subcategories' | 'project_phases' | 'task_categories'>('categories');

  const [mergeSource, setMergeSource] = useState<any>(null);
  const [mergeTarget, setMergeTarget] = useState<any>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [catRes, skillRes, needsSugRes, phasesRes, taskCatRes] = await Promise.all([
        axios.get(`${API_URL}/api/settings/categories`),
        axios.get(`${API_URL}/api/settings/skills`),
        axios.get(`${API_URL}/api/settings/needs/suggestions`),
        axios.get(`${API_URL}/api/settings/phases`),
        axios.get(`${API_URL}/api/settings/tasks/categories`)
      ]);
      setCrewCategories(catRes.data);
      setCrewSkills(skillRes.data);
      setNeedsCategories(needsSugRes.data.categories || []);
      setNeedsSubCategories(needsSugRes.data.subCategories || []);
      setProjectPhases(phasesRes.data || []);
      setTaskCategories(taskCatRes.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (item: any) => {
    const itemName = typeof item === 'string' ? item : item.name;
    const isUsed = (typeof item === 'object' && item.count > 0);
    
    if (isUsed) {
      if (!window.confirm(`Warning: "${itemName}" is currently used ${item.count} times. Deleting it will reset these references. Are you sure?`)) return;
    } else {
      if (!window.confirm(`Are you sure you want to delete "${itemName}"?`)) return;
    }

    try {
      if (activeTab === 'categories' || activeTab === 'skills' || activeTab === 'task_categories') {
        const url = activeTab === 'task_categories' ? 'tasks/categories' : activeTab;
        await axios.delete(`${API_URL}/api/settings/${url}/${item.id}`);
      } else {
        await axios.delete(`${API_URL}/api/settings/${activeTab}/${encodeURIComponent(itemName)}`);
      }
      fetchData();
    } catch (error) {
      alert('Delete failed.');
    }
  };

  const handleMerge = async () => {
    if (!mergeSource || !mergeTarget || mergeSource === mergeTarget) return;
    if (!window.confirm('Are you sure you want to merge these items? The source item will be replaced by the target globally.')) return;

    try {
      const payload: any = {
        sourceId: typeof mergeSource === 'object' ? mergeSource.id : null,
        targetId: typeof mergeTarget === 'object' ? mergeTarget.id : null,
        sourceName: typeof mergeSource === 'string' ? mergeSource : mergeSource.name,
        targetName: typeof mergeTarget === 'string' ? mergeTarget : mergeTarget.name
      };

      await axios.post(`${API_URL}/api/settings/${activeTab}/merge`, payload);
      setMergeSource(null);
      setMergeTarget(null);
      fetchData();
    } catch (error) {
      alert('Merge failed.');
    }
  };

  const getCurrentList = () => {
    if (activeTab === 'categories') return crewCategories;
    if (activeTab === 'skills') return crewSkills;
    if (activeTab === 'needs_categories') return needsCategories;
    if (activeTab === 'needs_subcategories') return needsSubCategories;
    if (activeTab === 'project_phases') return projectPhases;
    if (activeTab === 'task_categories') return taskCategories;
    return [];
  };

  const list = getCurrentList();
  const filteredList = list.filter((item: any) => (item.name || '').toLowerCase().includes(searchTerm.toLowerCase()));

  if (loading) return <div className="p-10 text-center text-gray-500 font-bold tracking-widest uppercase text-xs animate-pulse">Loading Lists...</div>;

  return (
    <div className="space-y-8 max-w-6xl mx-auto font-sans">
      <div>
        <h2 className="text-3xl font-black text-gray-900 flex items-center gap-3 tracking-tight">
          <ListIcon size={32} className="text-blue-600" />
          GLOBAL LISTS
        </h2>
        <p className="text-gray-500 font-medium">Manage and cleanup global taxonomies and categories.</p>
      </div>

      <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 overflow-hidden">
        <div className="flex border-b border-gray-100 bg-gray-50/30 overflow-x-auto no-scrollbar">
          {[
            { id: 'categories', label: 'Crew Group', icon: <TagIcon size={14} /> },
            { id: 'skills', label: 'Crew Skills', icon: <UserCheck size={14} /> },
            { id: 'task_categories', label: 'Task Categories', icon: <TagIcon size={14} /> },
            { id: 'needs_categories', label: 'Needs Categories', icon: <ShoppingBag size={14} /> },
            { id: 'needs_subcategories', label: 'Needs Sub-Categories', icon: <Filter size={14} /> },
            { id: 'project_phases', label: 'Project Phases', icon: <Calendar size={14} /> }
          ].map(tab => (
            <button 
              key={tab.id}
              onClick={() => { setActiveTab(tab.id as any); setSearchTerm(''); setMergeSource(null); setMergeTarget(null); }}
              className={`flex-1 min-w-[200px] py-6 text-[10px] font-black uppercase tracking-[0.2em] transition-all border-b-4 flex items-center justify-center gap-3 ${activeTab === tab.id ? 'text-blue-600 bg-white border-blue-600' : 'text-gray-400 hover:text-gray-600 border-transparent'}`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-10">
          <div className="space-y-8 animate-in fade-in duration-300">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div className="relative w-full md:w-96">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                <input 
                  className="w-full pl-12 pr-4 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-blue-500 transition shadow-inner"
                  placeholder={`Search in ${activeTab.replace('_', ' ')}...`}
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                />
              </div>
              
              {mergeSource && mergeTarget && (
                <button 
                  onClick={handleMerge}
                  className="w-full md:w-auto px-10 py-4 bg-blue-600 text-white rounded-2xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-3 shadow-xl shadow-blue-100 animate-in zoom-in duration-300"
                >
                  <Merge size={18} /> Merge Items
                </button>
              )}
            </div>

            {(mergeSource || mergeTarget) && (
              <div className="bg-blue-50 p-6 rounded-[2rem] flex flex-wrap gap-6 items-center text-xs font-bold text-blue-900 border border-blue-100 shadow-inner">
                <span className="uppercase tracking-[0.2em] opacity-40">Merge Tool:</span>
                <div className="flex items-center gap-3">
                  <span className="text-blue-400 uppercase text-[9px] font-black">Source (to delete)</span>
                  {mergeSource ? <span className="bg-white px-4 py-2 rounded-xl shadow-sm text-red-600 border border-red-50">{typeof mergeSource === 'string' ? mergeSource : mergeSource.name}</span> : <span className="italic text-gray-400 font-medium">Select source...</span>}
                </div>
                <Merge size={16} className="text-blue-300" />
                <div className="flex items-center gap-3">
                  <span className="text-blue-400 uppercase text-[9px] font-black">Target (to keep)</span>
                  {mergeTarget ? <span className="bg-white px-4 py-2 rounded-xl shadow-sm text-green-600 border border-green-50">{typeof mergeTarget === 'string' ? mergeTarget : mergeTarget.name}</span> : <span className="italic text-gray-400 font-medium">Select target...</span>}
                </div>
                {(mergeSource || mergeTarget) && <button onClick={() => { setMergeSource(null); setMergeTarget(null); }} className="ml-auto px-4 py-2 bg-white/50 text-blue-600 rounded-xl hover:bg-white transition uppercase text-[10px] font-black">Clear</button>}
              </div>
            )}

            <div className="border border-gray-100 rounded-[2rem] overflow-hidden shadow-sm">
              <table className="w-full text-left">
                <thead className="bg-gray-50 text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-100">
                  <tr>
                    <th className="px-8 py-5">Value Name</th>
                    <th className="px-6 py-5">Usage Count</th>
                    <th className="px-6 py-5 text-center w-32">Source</th>
                    <th className="px-6 py-5 text-center w-32">Target</th>
                    <th className="px-8 py-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filteredList.map((item: any) => {
                    const isSelectedSource = typeof mergeSource === 'string' ? mergeSource === item.name : mergeSource?.id === item.id;
                    const isSelectedTarget = typeof mergeTarget === 'string' ? mergeTarget === item.name : mergeTarget?.id === item.id;
                    
                    return (
                      <tr key={item.id || item.name} className={`hover:bg-blue-50/20 transition ${isSelectedSource ? 'bg-red-50/20' : ''} ${isSelectedTarget ? 'bg-green-50/20' : ''}`}>
                        <td className="px-8 py-5 font-bold text-gray-800 tracking-tight">{item.name}</td>
                        <td className="px-6 py-5">
                          <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${item.count > 0 ? 'bg-blue-50 text-blue-600' : 'bg-gray-50 text-gray-400'}`}>
                            {item.count} {item.count === 1 ? 'Use' : 'Uses'}
                          </span>
                        </td>
                        <td className="px-6 py-5 text-center">
                          <input 
                            type="radio" 
                            name="source" 
                            checked={isSelectedSource} 
                            onChange={() => setMergeSource(item)} 
                            className="w-5 h-5 text-blue-600 border-gray-300 focus:ring-blue-500" 
                          />
                        </td>
                        <td className="px-6 py-5 text-center">
                          <input 
                            type="radio" 
                            name="target" 
                            checked={isSelectedTarget} 
                            onChange={() => setMergeTarget(item)} 
                            className="w-5 h-5 text-blue-600 border-gray-300 focus:ring-blue-500" 
                          />
                        </td>
                        <td className="px-8 py-5 text-right">
                          <button 
                            onClick={() => handleDelete(item)}
                            className="p-2.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition"
                          >
                            <Trash2 size={20} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {filteredList.length === 0 && (
                <div className="p-32 text-center text-gray-300 font-black uppercase text-xs tracking-[0.3em]">No data records found</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Lists;
