import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Tag as TagIcon, UserCheck, Merge, Trash2, Search, Settings as SettingsIcon, Cloud, Save, ShieldCheck } from 'lucide-react';
import { API_URL } from '../api';

const Settings: React.FC = () => {
  const [nextcloud, setNextcloud] = useState({
    NEXTCLOUD_URL: '',
    NEXTCLOUD_USERNAME: '',
    NEXTCLOUD_PASSWORD: '',
    NEXTCLOUD_ROOT_FOLDER: ''
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const ncRes = await axios.get(`${API_URL}/api/settings/nextcloud`);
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
      await axios.put(`${API_URL}/api/settings/nextcloud`, nextcloud);
      alert('Nextcloud settings saved successfully.');
    } catch (error) {
      alert('Failed to save Nextcloud settings.');
    }
  };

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
          <div className="flex-1 py-6 text-xs font-black uppercase tracking-[0.2em] text-blue-600 bg-white border-b-4 border-blue-600 text-center">
            Nextcloud Integration
          </div>
        </div>

        <div className="p-10">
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
        </div>
      </div>
    </div>
  );
};

export default Settings;
