import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Tag as TagIcon, UserCheck, Merge, Trash2, Search, Settings as SettingsIcon, Cloud, Save, ShieldCheck } from 'lucide-react';

const Settings: React.FC = () => {
  const [categories, setCategories] = useState<any[]>([]);
  const [skills, setSkills] = useState<any[]>([]);
  const [nextcloud, setNextcloud] = useState({
    NEXTCLOUD_URL: '',
    NEXTCLOUD_USERNAME: '',
    NEXTCLOUD_PASSWORD: '',
    NEXTCLOUD_ROOT_FOLDER: ''
  });
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const [mergeSource, setMergeSource] = useState<number | null>(null);
  const [mergeTarget, setMergeTarget] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<'categories' | 'skills' | 'nextcloud'>('categories');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [catRes, skillRes, ncRes] = await Promise.all([
        axios.get('http://localhost:3001/api/settings/categories'),
        axios.get('http://localhost:3001/api/settings/skills'),
        axios.get('http://localhost:3001/api/settings/nextcloud')
      ]);
      setCategories(catRes.data);
      setSkills(skillRes.data);
      setNextcloud({
        NEXTCLOUD_URL: ncRes.data.NEXTCLOUD_URL || '',
        NEXTCLOUD_USERNAME: ncRes.data.NEXTCLOUD_USERNAME || '',
        NEXTCLOUD_PASSWORD: ncRes.data.NEXTCLOUD_PASSWORD || '',
        NEXTCLOUD_ROOT_FOLDER: ncRes.data.NEXTCLOUD_ROOT_FOLDER || ''
      });
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveNextcloud = async () => {
    try {
      await axios.put('http://localhost:3001/api/settings/nextcloud', nextcloud);
      alert('Nextcloud settings saved successfully.');
    } catch (error) {
      alert('Failed to save Nextcloud settings.');
    }
  };

  const handleMerge = async () => {
    if (!mergeSource || !mergeTarget || mergeSource === mergeTarget) return;
    if (!window.confirm('Are you sure you want to merge these items? The source item will be deleted and all crew members will be updated.')) return;

    try {
      await axios.post(`http://localhost:3001/api/settings/${activeTab}/merge`, {
        sourceId: mergeSource,
        targetId: mergeTarget
      });
      setMergeSource(null);
      setMergeTarget(null);
      fetchData();
    } catch (error) {
      alert('Merge failed.');
    }
  };

  const list = activeTab === 'categories' ? categories : (activeTab === 'skills' ? skills : []);
  const filteredList = list.filter(item => item.name.toLowerCase().includes(searchTerm.toLowerCase()));

  if (loading) return <div className="p-10 text-center text-gray-500 font-bold tracking-widest uppercase text-xs animate-pulse">Initializing System Settings...</div>;

  return (
    <div className="space-y-8 max-w-6xl mx-auto font-sans">
      <div>
        <h2 className="text-3xl font-black text-gray-900 flex items-center gap-3 tracking-tight">
          <SettingsIcon size={32} className="text-blue-600" />
          SYSTEM SETTINGS
        </h2>
        <p className="text-gray-500 font-medium">Manage global data and external integrations.</p>
      </div>

      <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 overflow-hidden">
        <div className="flex border-b border-gray-100 bg-gray-50/30">
          <button 
            onClick={() => { setActiveTab('categories'); setSearchTerm(''); }}
            className={`flex-1 py-6 text-xs font-black uppercase tracking-[0.2em] transition-all border-b-4 ${activeTab === 'categories' ? 'text-blue-600 bg-white border-blue-600' : 'text-gray-400 hover:text-gray-600 border-transparent'}`}
          >
            Crew Categories
          </button>
          <button 
            onClick={() => { setActiveTab('skills'); setSearchTerm(''); }}
            className={`flex-1 py-6 text-xs font-black uppercase tracking-[0.2em] transition-all border-b-4 ${activeTab === 'skills' ? 'text-blue-600 bg-white border-blue-600' : 'text-gray-400 hover:text-gray-600 border-transparent'}`}
          >
            Crew Skills
          </button>
          <button 
            onClick={() => { setActiveTab('nextcloud'); }}
            className={`flex-1 py-6 text-xs font-black uppercase tracking-[0.2em] transition-all border-b-4 ${activeTab === 'nextcloud' ? 'text-blue-600 bg-white border-blue-600' : 'text-gray-400 hover:text-gray-600 border-transparent'}`}
          >
            Nextcloud Integration
          </button>
        </div>

        <div className="p-10">
          {activeTab === 'nextcloud' ? (
            <div className="max-w-2xl mx-auto space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex items-center gap-4 p-6 bg-blue-50 rounded-3xl border border-blue-100">
                <div className="p-3 bg-blue-600 text-white rounded-2xl shadow-lg shadow-blue-200">
                  <Cloud size={24} />
                </div>
                <div>
                  <h3 className="font-black text-blue-900 uppercase text-xs tracking-widest">Nextcloud File Repository</h3>
                  <p className="text-blue-700/70 text-xs font-medium mt-0.5">Project files will be automatically organized in your Nextcloud instance.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Server URL</label>
                  <input 
                    className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-blue-500 transition shadow-inner"
                    placeholder="https://nextcloud.yourdomain.tv"
                    value={nextcloud.NEXTCLOUD_URL}
                    onChange={e => setNextcloud({...nextcloud, NEXTCLOUD_URL: e.target.value})}
                  />
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Username</label>
                    <input 
                      className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-blue-500 transition shadow-inner"
                      placeholder="admin"
                      value={nextcloud.NEXTCLOUD_USERNAME}
                      onChange={e => setNextcloud({...nextcloud, NEXTCLOUD_USERNAME: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1 flex justify-between items-center">
                      App Password
                      <span className="text-[8px] text-blue-500 flex items-center gap-1"><ShieldCheck size={10} /> Recommended</span>
                    </label>
                    <input 
                      type="password"
                      className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-blue-500 transition shadow-inner"
                      placeholder="xxxx-xxxx-xxxx-xxxx"
                      value={nextcloud.NEXTCLOUD_PASSWORD}
                      onChange={e => setNextcloud({...nextcloud, NEXTCLOUD_PASSWORD: e.target.value})}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Repository Root Folder</label>
                  <input 
                    className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-blue-500 transition shadow-inner font-mono"
                    placeholder="/Production_Files"
                    value={nextcloud.NEXTCLOUD_ROOT_FOLDER}
                    onChange={e => setNextcloud({...nextcloud, NEXTCLOUD_ROOT_FOLDER: e.target.value})}
                  />
                  <p className="text-[9px] text-gray-400 font-bold uppercase tracking-tighter mt-2 ml-1 italic text-right"> Files stored at: {nextcloud.NEXTCLOUD_ROOT_FOLDER || '/'}/ck-projectmanagement/projects/[ProjectName]</p>
                </div>
              </div>

              <div className="pt-6">
                <button 
                  onClick={handleSaveNextcloud}
                  className="w-full py-4 bg-blue-600 text-white rounded-2xl font-black uppercase text-xs tracking-[0.2em] shadow-xl shadow-blue-100 hover:bg-blue-700 hover:-translate-y-0.5 transition-all active:translate-y-0 flex items-center justify-center gap-3"
                >
                  <Save size={18} /> Save Nextcloud Configuration
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-8 animate-in fade-in duration-300">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div className="relative w-full md:w-96">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                  <input 
                    className="w-full pl-12 pr-4 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-blue-500 transition shadow-inner"
                    placeholder={`Search ${activeTab}...`}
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
                    {mergeSource ? <span className="bg-white px-4 py-2 rounded-xl shadow-sm text-red-600 border border-red-50">{list.find(i => i.id === mergeSource)?.name}</span> : <span className="italic text-gray-400 font-medium">Select source...</span>}
                  </div>
                  <Merge size={16} className="text-blue-300" />
                  <div className="flex items-center gap-3">
                    <span className="text-blue-400 uppercase text-[9px] font-black">Target (to keep)</span>
                    {mergeTarget ? <span className="bg-white px-4 py-2 rounded-xl shadow-sm text-green-600 border border-green-50">{list.find(i => i.id === mergeTarget)?.name}</span> : <span className="italic text-gray-400 font-medium">Select target...</span>}
                  </div>
                  {(mergeSource || mergeTarget) && <button onClick={() => { setMergeSource(null); setMergeTarget(null); }} className="ml-auto px-4 py-2 bg-white/50 text-blue-600 rounded-xl hover:bg-white transition uppercase text-[10px] font-black">Clear</button>}
                </div>
              )}

              <div className="border border-gray-100 rounded-[2rem] overflow-hidden shadow-sm">
                <table className="w-full text-left">
                  <thead className="bg-gray-50 text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-100">
                    <tr>
                      <th className="px-8 py-5">Global Name</th>
                      <th className="px-6 py-5">System ID</th>
                      <th className="px-6 py-5 text-center w-32">Source</th>
                      <th className="px-6 py-5 text-center w-32">Target</th>
                      <th className="px-8 py-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {filteredList.map(item => (
                      <tr key={item.id} className={`hover:bg-blue-50/20 transition ${mergeSource === item.id ? 'bg-red-50/20' : ''} ${mergeTarget === item.id ? 'bg-green-50/20' : ''}`}>
                        <td className="px-8 py-5 font-bold text-gray-800 tracking-tight">{item.name}</td>
                        <td className="px-6 py-5 text-[10px] font-mono font-black text-gray-300">#{item.id}</td>
                        <td className="px-6 py-5 text-center">
                          <input type="radio" name="source" checked={mergeSource === item.id} onChange={() => setMergeSource(item.id)} className="w-5 h-5 text-blue-600 border-gray-300 focus:ring-blue-500" />
                        </td>
                        <td className="px-6 py-5 text-center">
                          <input type="radio" name="target" checked={mergeTarget === item.id} onChange={() => setMergeTarget(item.id)} className="w-5 h-5 text-blue-600 border-gray-300 focus:ring-blue-500" />
                        </td>
                        <td className="px-8 py-5 text-right">
                          <button className="p-2.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition">
                            <Trash2 size={20} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filteredList.length === 0 && (
                  <div className="p-32 text-center text-gray-300 font-black uppercase text-xs tracking-[0.3em]">No data records found</div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Settings;
