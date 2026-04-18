import React, { useEffect, useState, useCallback, useRef } from 'react';
import axios from 'axios';
import { 
  Briefcase, Calendar, FolderOpen, Plus, X, Trash2, ArrowUpDown, MapPin, Edit3, Save, 
  ExternalLink, LayoutGrid, List as ListIcon, Filter, Search, Archive, Tag as TagIcon, 
  RotateCcw, FileText, Users as UsersIcon, ShoppingBag, Package, Clock, CheckCircle, 
  XCircle, Upload, Loader2, Cloud, Minus, ChevronDown, ChevronUp, UserPlus
} from 'lucide-react';
import LocationInput from './LocationInput';

interface ProjectDate { id?: number; label: string; startDate: string; endDate: string; }
interface ProjectNeed { id: number; name: string; quantity: number; category: string; location?: string; fromDate?: string; untilDate?: string; }
interface Project {
  id: number; name: string; description?: string; status: string; location?: string;
  startDate?: string; endDate?: string; archived: boolean; tags: string[];
  projectDates: ProjectDate[]; positions: any[]; documents: any[]; links: any[]; needs: ProjectNeed[];
}
type ProjectTab = 'info' | 'crew' | 'files' | 'needs' | 'assets' | 'schedule';

const AutocompleteInput: React.FC<{
  label: string; placeholder: string; suggestions: string[]; onSelect: (val: string) => void; 
  icon: React.ReactNode; value: string; onChange: (val: string) => void;
}> = ({ label, placeholder, suggestions, onSelect, icon, value, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const filtered = suggestions.filter(s => s.toLowerCase().includes(value.toLowerCase()) && value.length > 0);
  useEffect(() => {
    const handleClick = (e: MouseEvent) => { if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) setIsOpen(false); };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);
  return (
    <div className="space-y-1 relative flex-1" ref={wrapperRef}>
      <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-1.5">{icon} {label}</label>
      <input className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm font-medium" placeholder={placeholder} value={value} onChange={(e) => { onChange(e.target.value); setIsOpen(true); }} onFocus={() => setIsOpen(true)} />
      {isOpen && filtered.length > 0 && (
        <div className="absolute z-[100] left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-xl max-h-40 overflow-y-auto">
          {filtered.map((s, i) => (<button key={i} type="button" className="w-full text-left px-4 py-2.5 text-sm hover:bg-blue-50 font-medium" onClick={() => { onSelect(s); setIsOpen(false); }}>{s}</button>))}
        </div>
      )}
    </div>
  );
};

const ProjectDashboard: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [allCrew, setAllCrew] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [activeTab, setActiveTab] = useState<ProjectTab>('info');
  const [viewMode, setViewMode] = useState<'tile' | 'list'>('tile');
  const [sortBy, setSortBy] = useState<'name' | 'date' | 'status'>('date');
  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [filterTag, setFilterTag] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [needsSuggestions, setNeedsSuggestions] = useState<{ names: string[], categories: string[] }>({ names: [], categories: [] });
  const [isAddingNeed, setIsAddingNeed] = useState(false);
  const [newNeed, setNewNeed] = useState({ name: '', quantity: 1, category: '', location: '', fromDate: '', untilDate: '' });
  const initialFormState = { name: '', description: '', status: 'Lead', location: '', startDate: '', endDate: '', tags: [] as string[], projectDates: [] as ProjectDate[] };
  const [formData, setFormData] = useState(initialFormState);
  const [newTag, setNewTag] = useState('');
  const DATE_TYPES = ['Pre-Production', 'Travel', 'Build', 'Rehearsal', 'Shoot', 'Event', 'Derig', 'Other (Custom)'];
  const STATUS_OPTIONS = ['All', 'Lead', 'Planning', 'In Progress', 'Completed', 'On Hold'];

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get('http://localhost:3001/api/projects', { params: { search: searchTerm, status: filterStatus, tag: filterTag, archived: showArchived } });
      setProjects(response.data);
    } catch (error) { console.error(error); } finally { setLoading(false); }
  }, [searchTerm, filterStatus, filterTag, showArchived]);

  const fetchSuggestions = async () => {
    try { const res = await axios.get('http://localhost:3001/api/settings/needs/suggestions'); setNeedsSuggestions(res.data); } catch (error) { console.error(error); }
  };

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => { fetchProjects(); }, 300);
    return () => clearTimeout(delayDebounceFn);
  }, [searchTerm, filterStatus, filterTag, showArchived, fetchProjects]);

  useEffect(() => {
    const fetchInit = async () => {
      try { const response = await axios.get('http://localhost:3001/api/crew'); setAllCrew(response.data); } catch (error) { console.error(error); }
      fetchSuggestions();
    };
    fetchInit();
  }, []);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await axios.post('http://localhost:3001/api/projects', formData);
      setIsModalOpen(false); setFormData(initialFormState); fetchProjects();
    } catch (error: any) { alert("Failed to create project"); }
  };

  const handleUpdateProject = async (e: React.FormEvent) => {
    e.preventDefault(); if (!selectedProject) return;
    try {
      await axios.put(`http://localhost:3001/api/projects/${selectedProject.id}`, formData);
      setIsEditMode(false); handleViewDetails(selectedProject.id, true); fetchProjects();
    } catch (error) { alert('Failed.'); }
  };

  const toggleArchiveProject = async (project: Project) => {
    try {
      await axios.put(`http://localhost:3001/api/projects/${project.id}`, { archived: !project.archived });
      fetchProjects(); if (isDetailsOpen) setIsDetailsOpen(false);
    } catch (error) { alert('Failed.'); }
  };

  const handleDeleteProject = async (id: number) => {
    if (!window.confirm('Delete permanently?')) return;
    try { await axios.delete(`http://localhost:3001/api/projects/${id}`); fetchProjects(); } catch (error) { console.error(error); }
  };

  const handleViewDetails = async (id: number, keepTab = false) => {
    try {
      const response = await axios.get(`http://localhost:3001/api/projects/${id}`);
      const project = response.data; setSelectedProject(project);
      setFormData({
        name: project.name, description: project.description || '', status: project.status, location: project.location || '',
        startDate: project.startDate ? project.startDate.split('T')[0] : '',
        endDate: project.endDate ? project.endDate.split('T')[0] : '',
        tags: project.tags || [],
        projectDates: project.projectDates.map((pd: any) => ({ id: pd.id, label: pd.label, startDate: pd.startDate.split('T')[0], endDate: pd.endDate.split('T')[0] }))
      });
      setIsDetailsOpen(true); setIsEditMode(false); 
      if (!keepTab) setActiveTab('info');
    } catch (error) { console.error(error); }
  };

  const handleAddNeed = async (e: React.FormEvent) => {
    e.preventDefault(); if (!selectedProject || !newNeed.name) return;
    try {
      await axios.post(`http://localhost:3001/api/projects/${selectedProject.id}/needs`, newNeed);
      setIsAddingNeed(false); setNewNeed({ name: '', quantity: 1, category: '', location: '', fromDate: '', untilDate: '' });
      handleViewDetails(selectedProject.id, true); fetchSuggestions();
    } catch (error) { alert('Failed.'); }
  };

  const handleAdjustNeedDate = async (need: ProjectNeed, field: 'fromDate' | 'untilDate', days: number) => {
    const currentStr = (need as any)[field];
    let current: Date;
    if (currentStr) {
      // Split to avoid timezone shift
      const [y, m, d] = currentStr.split('T')[0].split('-').map(Number);
      current = new Date(y, m - 1, d);
    } else {
      current = new Date();
    }
    current.setDate(current.getDate() + days);
    
    // Format back to YYYY-MM-DD
    const newDateStr = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}-${String(current.getDate()).padStart(2, '0')}`;
    
    try {
      await axios.put(`http://localhost:3001/api/needs/${need.id}`, { [field]: newDateStr });
      if (selectedProject) handleViewDetails(selectedProject.id, true);
    } catch (error) { alert('Failed.'); }
  };

  const handleDeleteNeed = async (id: number) => {
    if (!window.confirm('Delete?')) return;
    try { await axios.delete(`http://localhost:3001/api/needs/${id}`); if (selectedProject) handleViewDetails(selectedProject.id, true); } catch (error) { alert('Failed.'); }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!selectedProject || !e.target.files?.[0]) return;
    const file = e.target.files[0];
    const uploadFormData = new FormData();
    uploadFormData.append('file', file);
    setUploading(true);
    try {
      await axios.post(`http://localhost:3001/api/projects/${selectedProject.id}/documents`, uploadFormData, { headers: { 'Content-Type': 'multipart/form-data' } });
      handleViewDetails(selectedProject.id, true);
    } catch (error: any) { alert("Upload failed"); } finally { setUploading(false); }
  };

  const handleUpdateBookingStatus = async (bookingId: number, status: string) => {
    try { await axios.patch(`http://localhost:3001/api/bookings/${bookingId}`, { status }); if (selectedProject) handleViewDetails(selectedProject.id, true); } catch (error) { console.error(error); }
  };
  const handleAllocateCrew = async (positionId: number, crewMemberId: number) => {
    try { await axios.post(`http://localhost:3001/api/positions/${positionId}/book`, { crewMemberId, status: 'PENCIL' }); if (selectedProject) handleViewDetails(selectedProject.id, true); } catch (error) { console.error(error); }
  };
  const handleAddPosition = async (role: string) => {
    if (!selectedProject || !role) return;
    try { await axios.post(`http://localhost:3001/api/projects/${selectedProject.id}/positions`, { role }); handleViewDetails(selectedProject.id, true); } catch (error) { console.error(error); }
  };
  const addTag = () => { if (newTag && !formData.tags.includes(newTag)) { setFormData({ ...formData, tags: [...formData.tags, newTag] }); setNewTag(''); } };
  const removeTag = (tagToRemove: string) => { setFormData({ ...formData, tags: formData.tags.filter(t => t !== tagToRemove) }); };
  const addDateEntry = () => { setFormData({ ...formData, projectDates: [...formData.projectDates, { label: 'Shoot', startDate: '', endDate: '' }] }); };
  const removeDateEntry = (index: number) => { const newDates = [...formData.projectDates]; newDates.splice(index, 1); setFormData({ ...formData, projectDates: newDates }); };
  const updateDateEntry = (index: number, field: keyof ProjectDate, value: string) => { const newDates = [...formData.projectDates]; newDates[index] = { ...newDates[index], [field]: value }; setFormData({ ...formData, projectDates: newDates }); };
  const allTags = Array.from(new Set(projects.flatMap(p => p.tags)));
  const sortedProjects = [...projects].sort((a, b) => {
    if (sortBy === 'name') return a.name.localeCompare(b.name);
    if (sortBy === 'status') return a.status.localeCompare(b.status);
    const dateA = a.startDate ? new Date(a.startDate).getTime() : 0;
    const dateB = b.startDate ? new Date(b.startDate).getTime() : 0;
    return dateB - dateA;
  });
  const formatDate = (dateStr?: string) => dateStr ? new Date(dateStr).toLocaleDateString() : 'TBD';

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
        <div><h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">{showArchived ? <Archive size={24} className="text-gray-400" /> : <Briefcase size={24} className="text-blue-600" />} {showArchived ? 'Archived Projects' : 'Active Projects & Leads'}</h2><p className="text-sm text-gray-500 font-medium">CK Productions Project Management</p></div>
        <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto">
          <div className="relative flex-1 min-w-[200px]"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} /><input type="text" placeholder="Search projects..." className="w-full pl-10 pr-4 py-2 bg-white border border-gray-200 rounded-xl shadow-sm text-sm outline-none focus:ring-2 focus:ring-blue-500 transition" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} /></div>
          <div className="flex bg-white border border-gray-200 rounded-md p-1 shadow-sm"><button onClick={() => setViewMode('tile')} className={`p-1.5 rounded ${viewMode === 'tile' ? 'bg-blue-50 text-blue-600' : 'text-gray-400'}`} title="Tile View"><LayoutGrid size={18} /></button><button onClick={() => setViewMode('list')} className={`p-1.5 rounded ${viewMode === 'list' ? 'bg-blue-50 text-blue-600' : 'text-gray-400'}`} title="List View"><ListIcon size={18} /></button></div>
          <select className="text-sm bg-white border border-gray-200 rounded-md px-3 py-2 shadow-sm outline-none font-bold text-gray-700" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>{STATUS_OPTIONS.map(opt => <option key={opt} value={opt}>{opt === 'All' ? 'All Statuses' : opt}</option>)}</select>
          <select className="text-sm bg-white border border-gray-200 rounded-md px-3 py-2 shadow-sm outline-none font-bold text-gray-700" value={filterTag} onChange={(e) => setFilterTag(e.target.value)}><option value="All">All Categories</option>{allTags.map(tag => <option key={tag} value={tag}>{tag}</option>)}</select>
          <button onClick={() => setShowArchived(!showArchived)} className={`px-4 py-2 rounded-md text-sm font-bold transition shadow-sm flex items-center gap-2 ${showArchived ? 'bg-gray-800 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>{showArchived ? <RotateCcw size={16} /> : <Archive size={16} />} {showArchived ? 'View Active' : 'View Archive'}</button>
          {!showArchived && <button onClick={() => { setFormData(initialFormState); setIsModalOpen(true); }} className="bg-blue-600 text-white px-5 py-2.5 rounded-xl flex items-center gap-2 hover:bg-blue-700 transition shadow-lg shadow-blue-100 font-bold text-sm"><Plus size={18} /> New Project</button>}
        </div>
      </div>

      {isDetailsOpen && selectedProject && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-5xl overflow-hidden max-h-[calc(100vh-2rem)] flex flex-col font-sans border border-white/20">
            <div className="p-6 sm:p-8 border-b border-gray-100 flex justify-between items-center bg-gray-50/50 shrink-0">
              <div className="flex-1 min-w-0">{isEditMode ? <input className="text-xl sm:text-2xl font-black text-gray-800 w-full border-b-2 border-blue-400 outline-none bg-transparent py-1 uppercase tracking-tight" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} /> : <div className="flex flex-col gap-1 min-w-0"><h3 className="text-xl sm:text-3xl font-black text-gray-900 flex flex-wrap items-center gap-2 sm:gap-4 tracking-tight uppercase truncate">{selectedProject.name} <span className={`text-[9px] sm:text-[10px] px-2 sm:px-3 py-0.5 sm:py-1 rounded-full uppercase tracking-[0.2em] font-black border whitespace-nowrap ${selectedProject.status === 'Lead' ? 'bg-purple-50 text-purple-600 border-purple-100' : selectedProject.status === 'In Progress' ? 'bg-green-50 text-green-600 border-green-100' : 'bg-blue-50 text-blue-600 border-blue-100'}`}>{selectedProject.status}</span></h3></div>}</div>
              <div className="flex items-center gap-2 sm:gap-4 ml-4 shrink-0">{!isEditMode && <button onClick={() => setIsEditMode(true)} className="p-2 sm:p-2.5 text-blue-600 hover:bg-blue-50 rounded-2xl transition-all duration-300 shadow-sm border border-blue-100/50"><Edit3 size={18} /></button>}<button onClick={() => setIsDetailsOpen(false)} className="p-2 sm:p-2.5 text-gray-400 hover:bg-gray-100 rounded-2xl transition-all duration-300 border border-gray-100"><X size={20} /></button></div>
            </div>
            <div className="flex border-b border-gray-100 bg-white sticky top-0 z-20 overflow-x-auto no-scrollbar px-2 sm:px-4 shrink-0">
              {[ { id: 'info', label: 'Overview', icon: <FileText size={18} /> }, { id: 'crew', label: 'Crewing', icon: <UsersIcon size={18} /> }, { id: 'files', label: 'Documents', icon: <Cloud size={18} /> }, { id: 'needs', label: 'Needs', icon: <ShoppingBag size={18} /> }, { id: 'assets', label: 'Assets', icon: <Package size={18} /> }, { id: 'schedule', label: 'Schedule', icon: <Calendar size={18} /> } ].map(tab => (
                <button key={tab.id} onClick={() => { setActiveTab(tab.id as ProjectTab); setIsEditMode(false); }} className={`flex items-center gap-2 sm:gap-3 px-4 sm:px-8 py-4 sm:py-6 text-[9px] sm:text-[10px] font-black uppercase tracking-[0.2em] transition-all border-b-4 whitespace-nowrap ${activeTab === tab.id ? 'border-blue-600 text-blue-600 bg-blue-50/20' : 'border-transparent text-gray-400 hover:text-gray-700 hover:bg-gray-50'}`}>{React.cloneElement(tab.icon as React.ReactElement, { size: 18 })}<span className="hidden xs:inline">{tab.label}</span><span className="xs:hidden">{tab.label.split(' ')[0]}</span></button>
              ))}
            </div>
            <div className="p-6 sm:p-10 overflow-y-auto flex-1 bg-white">
              {activeTab === 'info' && (
                <div className="space-y-12 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                    <div className="lg:col-span-8 space-y-10">
                      <div><h4 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-4 flex items-center gap-2"><TagIcon size={12} /> Project Categories</h4><div className="flex flex-wrap gap-2">{formData.tags.map(tag => <span key={tag} className="bg-blue-50 text-blue-700 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-tight border border-blue-100 flex items-center gap-3 shadow-sm">{tag}{isEditMode && <button onClick={() => removeTag(tag)} className="hover:text-blue-900 transition-colors"><X size={14} /></button>}</span>)}{isEditMode && <div className="flex items-center gap-2 ml-2"><input className="border border-gray-200 rounded-xl px-4 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500 transition-all w-32 font-bold uppercase" placeholder="ADD TAG..." value={newTag} onChange={(e) => setNewTag(e.target.value)} onKeyPress={(e) => e.key === 'Enter' && addTag()} /><button onClick={addTag} className="p-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition shadow-lg"><Plus size={18} /></button></div>}{!isEditMode && formData.tags.length === 0 && <span className="text-gray-300 font-bold uppercase text-[10px] tracking-widest italic py-2">No categories assigned.</span>}</div></div>
                      <div className="space-y-4"><h4 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] flex items-center gap-2"><FileText size={12} /> Internal Description</h4>{isEditMode ? <textarea className="w-full border border-gray-100 bg-gray-50/50 rounded-[2rem] p-6 text-sm resize-none outline-none focus:ring-2 focus:ring-blue-500 transition shadow-inner font-medium leading-relaxed" rows={8} value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})} /> : <div className="bg-gray-50/30 p-8 rounded-[2rem] border border-gray-50 text-sm text-gray-600 leading-[1.8] whitespace-pre-wrap font-medium shadow-sm">{selectedProject.description || 'No notes.'}</div>}</div>
                    </div>
                    <div className="lg:col-span-4 space-y-8 bg-gray-50/50 p-8 rounded-[2rem] border border-gray-50 shadow-inner">
                      <div><h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Location</h4>{isEditMode ? <LocationInput value={formData.location} onChange={(val) => setFormData({...formData, location: val})} className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm shadow-sm outline-none focus:ring-2 focus:ring-blue-500 font-bold" /> : <div className="space-y-4"><div className="flex items-start gap-3 text-gray-800"><MapPin size={20} className="text-red-500 shrink-0 mt-1" /><span className="font-bold text-sm leading-relaxed">{selectedProject.location || 'TBD'}</span></div>{selectedProject.location && <div className="flex gap-2 pt-2"><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(selectedProject.location)}`} target="_blank" rel="noopener noreferrer" className="flex-1 px-4 py-2 bg-white border border-gray-200 rounded-xl text-[9px] font-black uppercase tracking-widest text-blue-600 hover:bg-blue-50 transition text-center shadow-sm flex items-center justify-center gap-2"><ExternalLink size={12} /> Maps</a><a href={`https://www.google.com/search?q=weather+${encodeURIComponent(selectedProject.location)}`} target="_blank" rel="noopener noreferrer" className="flex-1 px-4 py-2 bg-white border border-gray-200 rounded-xl text-[9px] font-black uppercase tracking-widest text-orange-600 hover:bg-orange-50 transition text-center shadow-sm flex items-center justify-center gap-2"><Cloud size={12} /> Weather</a></div>}</div>}</div>
                      <div className="pt-6 border-t border-gray-200"><h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Operational Status</h4>{isEditMode ? <select className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm bg-white shadow-sm outline-none focus:ring-2 focus:ring-blue-500 font-bold uppercase" value={formData.status} onChange={(e) => setFormData({...formData, status: e.target.value})}>{STATUS_OPTIONS.slice(1).map(opt => <option key={opt} value={opt}>{opt}</option>)}</select> : <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-[0.2em] shadow-sm border ${selectedProject.status === 'Lead' ? 'bg-purple-100 text-purple-700' : selectedProject.status === 'In Progress' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}`}>{selectedProject.status}</span>}</div>
                    </div>
                  </div>
                </div>
              )}
              {activeTab === 'needs' && (
                <div className="space-y-8 animate-in fade-in duration-300">
                  <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center bg-blue-50/30 p-8 rounded-[2rem] border border-blue-100/50 shadow-inner gap-6">
                    <div className="flex items-center gap-4"><div className="p-3 bg-blue-600 text-white rounded-2xl shadow-lg"><ShoppingBag size={24} /></div><div><h4 className="font-black text-blue-900 uppercase tracking-widest text-sm">PRODUCTION REQUIREMENTS</h4><p className="text-[10px] text-blue-700/60 font-black uppercase tracking-widest mt-1">LOGISTICS, INFRASTRUCTURE & SPECIAL NEEDS</p></div></div>
                    <button onClick={() => { setNewNeed({ name: '', quantity: 1, category: '', location: selectedProject.location || '', fromDate: selectedProject.startDate ? selectedProject.startDate.split('T')[0] : '', untilDate: selectedProject.endDate ? selectedProject.endDate.split('T')[0] : '' }); setIsAddingNeed(!isAddingNeed); }} className="bg-blue-600 text-white px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-3 hover:bg-blue-700 transition shadow-xl shadow-blue-100">{isAddingNeed ? <X size={16} /> : <Plus size={16} />} {isAddingNeed ? 'Cancel Entry' : 'Add Requirement'}</button>
                  </div>
                  {isAddingNeed && (
                    <form onSubmit={handleAddNeed} className="p-8 bg-gray-50 border border-gray-100 rounded-[2.5rem] shadow-sm animate-in zoom-in-95 duration-200">
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        <div className="flex gap-4 lg:col-span-1">
                          <div className="w-24 shrink-0">
                            <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-1.5"><Package size={12} /> Qty</label>
                            <input type="number" min="1" className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500 font-bold shadow-sm" value={newNeed.quantity} onChange={e => setNewNeed({...newNeed, quantity: parseInt(e.target.value) || 1})} />
                          </div>
                          <AutocompleteInput label="Requirement" placeholder="e.g. Table" suggestions={needsSuggestions.names} icon={<ShoppingBag size={12} />} value={newNeed.name} onChange={v => setNewNeed({...newNeed, name: v})} onSelect={v => setNewNeed({...newNeed, name: v})} />
                        </div>
                        <AutocompleteInput label="Category" placeholder="e.g. Catering" suggestions={needsSuggestions.categories} icon={<TagIcon size={12} />} value={newNeed.category} onChange={v => setNewNeed({...newNeed, category: v})} onSelect={v => setNewNeed({...newNeed, category: v})} />
                        <div className="space-y-1 relative flex-1">
                          <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-1.5"><MapPin size={12} /> Delivery Point</label>
                          <input className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500 font-bold uppercase shadow-sm" value={newNeed.location} onChange={e => setNewNeed({...newNeed, location: e.target.value})} />
                        </div>
                        <div className="space-y-1 relative flex-1">
                          <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-1.5"><Calendar size={12} /> From</label>
                          <input type="date" className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm" value={newNeed.fromDate} onChange={e => setNewNeed({...newNeed, fromDate: e.target.value})} />
                        </div>
                        <div className="space-y-1 relative flex-1">
                          <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-1.5"><Calendar size={12} /> Until</label>
                          <input type="date" className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm" value={newNeed.untilDate} onChange={e => setNewNeed({...newNeed, untilDate: e.target.value})} />
                        </div>
                        <div className="flex items-end"><button type="submit" className="w-full py-3 bg-blue-600 text-white rounded-xl font-black uppercase text-[10px] tracking-[0.2em] shadow-lg hover:bg-blue-700 transition">Register</button></div>
                      </div>
                    </form>
                  )}
                  <div className="space-y-12">
                    {Object.entries(selectedProject.needs.reduce((acc: any, need) => { const cat = need.category || 'General'; if (!acc[cat]) acc[cat] = []; acc[cat].push(need); return acc; }, {})).map(([category, needs]: [string, any]) => (
                      <div key={category} className="space-y-4">
                        <h5 className="flex items-center gap-3 text-xs font-black text-gray-400 uppercase tracking-[0.3em] border-l-4 border-blue-600 pl-4 ml-2">{category}</h5>
                        <div className="grid grid-cols-1 gap-3">
                          {needs.map((need: ProjectNeed) => (
                            <div key={need.id} className="flex flex-col lg:flex-row lg:items-center justify-between p-6 bg-white border border-gray-100 rounded-3xl shadow-sm hover:shadow-md transition group">
                              <div className="flex items-center gap-6 flex-1 min-w-0">
                                <div className="p-3 bg-gray-50 text-gray-400 rounded-2xl group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors flex items-center justify-center min-w-[3.5rem]">
                                  {need.quantity > 1 ? <span className="text-lg font-black">{need.quantity}</span> : <ShoppingBag size={20} />}
                                </div>
                                <div className="min-w-0">
                                  <div className="text-sm font-black text-gray-900 uppercase tracking-tight truncate">{need.name} {need.quantity > 1 && <span className="text-gray-400 font-bold ml-1">x{need.quantity}</span>}</div>
                                  <div className="flex items-center gap-3 text-[10px] text-gray-400 font-bold mt-1 uppercase tracking-tighter"><MapPin size={10} className="text-red-300" /> {need.location || 'Location TBD'}</div>
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-4 mt-4 lg:mt-0 lg:ml-6 shrink-0">
                                <div className="flex items-center gap-2 bg-gray-50/50 px-4 py-2 rounded-2xl border border-gray-100 shadow-inner">
                                  <span className="text-[8px] font-black text-gray-300 uppercase tracking-widest mr-2">FROM</span>
                                  <button onClick={() => handleAdjustNeedDate(need, 'fromDate', -1)} className="p-1 hover:text-blue-600 transition"><Minus size={14} /></button>
                                  <span className="text-[10px] font-black text-gray-700 w-16 text-center">{need.fromDate ? new Date(need.fromDate).toLocaleDateString(undefined, {day:'2-digit', month:'2-digit'}) : '—'}</span>
                                  <button onClick={() => handleAdjustNeedDate(need, 'fromDate', 1)} className="p-1 hover:text-blue-600 transition"><Plus size={14} /></button>
                                </div>
                                <div className="flex items-center gap-2 bg-gray-50/50 px-4 py-2 rounded-2xl border border-gray-100 shadow-inner">
                                  <span className="text-[8px] font-black text-gray-300 uppercase tracking-widest mr-2">UNTIL</span>
                                  <button onClick={() => handleAdjustNeedDate(need, 'untilDate', -1)} className="p-1 hover:text-blue-600 transition"><Minus size={14} /></button>
                                  <span className="text-[10px] font-black text-gray-700 w-16 text-center">{need.untilDate ? new Date(need.untilDate).toLocaleDateString(undefined, {day:'2-digit', month:'2-digit'}) : '—'}</span>
                                  <button onClick={() => handleAdjustNeedDate(need, 'untilDate', 1)} className="p-1 hover:text-blue-600 transition"><Plus size={14} /></button>
                                </div>
                                <button onClick={() => handleDeleteNeed(need.id)} className="p-3 text-gray-200 hover:text-red-500 hover:bg-red-50 rounded-2xl transition ml-2"><Trash2 size={20} /></button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                    {selectedProject.needs.length === 0 && !isAddingNeed && <div className="p-32 text-center bg-gray-50/30 rounded-[3rem] border-4 border-dashed border-gray-100"><ShoppingBag size={48} className="mx-auto mb-4 text-gray-200 opacity-20" /><h5 className="font-black text-gray-300 uppercase tracking-[0.3em] text-xs">No project requirements defined yet</h5><button onClick={() => setIsAddingNeed(true)} className="mt-6 text-blue-600 text-[10px] font-black uppercase tracking-widest hover:underline">+ ADD FIRST REQUIREMENT</button></div>}
                  </div>
                </div>
              )}
              {activeTab === 'files' && (
                <div className="space-y-8 animate-in fade-in duration-300">
                  <div className="flex justify-between items-center bg-gray-50/50 p-8 rounded-[2rem] border border-gray-100 shadow-inner">
                    <div><h4 className="font-black text-gray-900 uppercase tracking-widest text-sm">Nextcloud Repository</h4><p className="text-xs text-gray-500 font-medium mt-1 uppercase tracking-tighter">Project: {selectedProject.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}</p></div>
                    <label className={`cursor-pointer bg-blue-600 text-white px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-3 hover:bg-blue-700 transition shadow-xl shadow-blue-100 ${uploading ? 'opacity-50 pointer-events-none' : ''}`}>
                      {uploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                      {uploading ? 'Processing...' : 'Upload to Project Folder'}
                      <input type="file" className="hidden" onChange={handleFileUpload} disabled={uploading} />
                    </label>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {selectedProject.documents.map(doc => (
                      <div key={doc.id} className="flex items-center justify-between p-6 bg-white border border-gray-100 rounded-3xl hover:border-blue-400 transition-all duration-300 group shadow-sm hover:shadow-md">
                        <div className="flex items-center gap-4 overflow-hidden">
                          <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl group-hover:bg-blue-600 group-hover:text-white transition-colors duration-300 shadow-sm"><FileText size={24} /></div>
                          <div className="overflow-hidden">
                            <div className="text-sm font-black text-gray-900 truncate uppercase tracking-tight">{doc.name}</div>
                            <div className="text-[10px] text-gray-400 font-bold uppercase tracking-tighter mt-0.5">Path: {doc.url}</div>
                          </div>
                        </div>
                        <Trash2 size={18} className="text-gray-200 hover:text-red-500 cursor-pointer transition-colors ml-4 shrink-0" />
                      </div>
                    ))}
                    {selectedProject.documents.length === 0 && <div className="col-span-full py-32 text-center bg-gray-50/30 rounded-[3rem] border-2 border-dashed border-gray-100"><Cloud size={48} className="mx-auto mb-4 text-gray-200" /><h5 className="font-black text-gray-300 uppercase tracking-[0.3em] text-xs">No project documents found</h5></div>}
                  </div>
                </div>
              )}

              {activeTab === 'crew' && (
                <div className="space-y-8 animate-in fade-in duration-300">
                  <div className="flex justify-between items-center bg-blue-50/50 p-8 rounded-[2rem] border border-blue-100/50 shadow-inner">
                    <div><h4 className="font-black text-blue-900 uppercase tracking-widest text-sm">Personnel & Bookings</h4><p className="text-[10px] text-blue-700/60 font-black uppercase tracking-widest mt-1">Manage project-specific roles and allocations.</p></div>
                    <button onClick={() => { const role = prompt('Enter role name:'); if (role) handleAddPosition(role); }} className="bg-blue-600 text-white px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-3 hover:bg-blue-700 transition shadow-xl shadow-blue-100"><Plus size={16} /> New Position</button>
                  </div>
                  <div className="grid grid-cols-1 gap-6">
                    {selectedProject.positions.length === 0 ? <div className="p-32 text-center text-gray-300 font-black uppercase tracking-[0.3em] text-xs bg-gray-50/30 rounded-[3rem] border-2 border-dashed border-gray-100">No positions created yet.</div> : selectedProject.positions.map((pos: any) => (
                      <div key={pos.id} className="p-8 bg-white border border-gray-100 rounded-[2.5rem] shadow-sm hover:shadow-md transition-shadow">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
                          <div className="flex-1 space-y-6">
                            <div className="flex items-center gap-3"><span className="text-xl font-black text-gray-900 uppercase tracking-tight">{pos.role}</span><span className="text-[9px] font-black text-gray-400 bg-gray-50 px-2.5 py-1 rounded-full uppercase tracking-[0.2em] border border-gray-100">Project Role</span></div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              {pos.bookings.length === 0 ? <div className="flex items-center gap-3 text-[10px] font-black text-amber-600 bg-amber-50/50 w-fit px-4 py-2 rounded-xl border border-amber-100 uppercase tracking-widest"><Clock size={14} /> UNALLOCATED POSITION</div> : pos.bookings.map((booking: any) => (
                                <div key={booking.id} className="flex items-center justify-between bg-white border border-gray-100 p-4 rounded-2xl shadow-sm">
                                  <div className="flex items-center gap-4">
                                    <div className={`w-3 h-3 rounded-full ${booking.status === 'CONFIRMED' ? 'bg-green-500 shadow-[0_0_12px_rgba(34,197,94,0.5)]' : booking.status === 'PENCIL' ? 'bg-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.5)]' : 'bg-red-500 shadow-[0_0_12px_rgba(239,68,68,0.5)]'}`} />
                                    <div>
                                      <div className="text-sm font-black text-gray-900 uppercase tracking-tight">{booking.crewMember ? `${booking.crewMember.firstName} ${booking.crewMember.lastName}` : 'System Error'}</div>
                                      <div className="text-[9px] text-gray-400 font-black uppercase tracking-widest mt-0.5">{booking.status}</div>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <button onClick={() => handleUpdateBookingStatus(booking.id, 'CONFIRMED')} className="p-2 text-gray-300 hover:text-green-600 transition"><CheckCircle size={22} /></button>
                                    <button onClick={() => handleUpdateBookingStatus(booking.id, 'CANCELLED')} className="p-2 text-gray-300 hover:text-red-500 transition"><XCircle size={22} /></button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                          <div className="shrink-0 bg-gray-50/50 p-6 rounded-[2rem] border border-gray-100 shadow-inner">
                            <h5 className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-3 ml-1">Allocate Personnel</h5>
                            <select className="text-xs font-bold border border-gray-200 rounded-xl px-4 py-3 bg-white w-full md:w-56 outline-none focus:ring-2 focus:ring-blue-500 shadow-sm uppercase" onChange={(e) => { if (e.target.value) handleAllocateCrew(pos.id, Number(e.target.value)); }} defaultValue=""><option value="" disabled>SELECT CREW MEMBER...</option>{allCrew.map(c => <option key={c.id} value={c.id}>{c.displayName || `${c.firstName} ${c.lastName}`.toUpperCase()} ({c.type})</option>)}</select>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'schedule' && (
                <div className="space-y-10 animate-in fade-in duration-300">
                  <div className="bg-gray-50/50 p-10 rounded-[3rem] border border-gray-100 shadow-inner">
                    <div className="flex justify-between items-center mb-10"><h4 className="text-sm font-black text-gray-900 flex items-center gap-3 uppercase tracking-widest"><Calendar size={20} className="text-blue-600" /> Production Timeline Phases</h4>{isEditMode && <button onClick={addDateEntry} className="text-[10px] font-black uppercase tracking-[0.2em] bg-white border border-gray-200 px-6 py-3 rounded-2xl flex items-center gap-2 hover:bg-gray-100 transition shadow-sm"><Plus size={16} /> Add New Phase</button>}</div>
                    <div className="space-y-6">{isEditMode && <div className="grid grid-cols-2 gap-8 pb-10 border-b border-gray-200 mb-10"><div className="space-y-2"><label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Total Project Start</label><input type="date" className="w-full border border-gray-200 rounded-2xl px-5 py-4 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-blue-500" value={formData.startDate} onChange={(e) => setFormData({...formData, startDate: e.target.value})} /></div><div className="space-y-2"><label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Total Project End</label><input type="date" className="w-full border border-gray-200 rounded-2xl px-5 py-4 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-blue-500" value={formData.endDate} onChange={(e) => setFormData({...formData, endDate: e.target.value})} /></div></div>}{isEditMode ? <div className="space-y-4">{formData.projectDates.map((pd, index) => (
                      <div key={index} className="flex flex-wrap items-end gap-6 p-6 bg-white rounded-[2rem] border border-gray-100 shadow-sm transition-all hover:border-blue-300 group"><div className="flex-1 min-w-[200px] space-y-2"><label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Phase Identity</label><input list="date-types" className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-500 font-black uppercase tracking-tight shadow-sm" value={pd.label} onChange={(e) => updateDateEntry(index, 'label', e.target.value)} placeholder="E.G. SHOOT" /><datalist id="date-types">{DATE_TYPES.map(t => <option key={t} value={t} />)}</datalist></div><div className="flex-1 min-w-[150px] space-y-2"><label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Start Date</label><input type="date" className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold shadow-sm" value={pd.startDate} onChange={(e) => updateDateEntry(index, 'startDate', e.target.value)} /></div><div className="flex-1 min-w-[150px] space-y-2"><label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">End Date</label><input type="date" className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold shadow-sm" value={pd.endDate} onChange={(e) => updateDateEntry(index, 'endDate', e.target.value)} /></div><button onClick={() => removeDateEntry(index)} className="text-gray-300 hover:text-red-500 p-3 hover:bg-red-50 rounded-full transition mb-0.5"><Trash2 size={20} /></button></div>
                    ))}</div> : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8"><div className="border-l-8 border-blue-600 pl-6 bg-white p-6 rounded-r-[2rem] shadow-sm flex flex-col justify-center min-h-[100px]"><div className="text-[10px] font-black text-blue-600 uppercase tracking-[0.3em]">Operational Window</div><div className="text-base font-black text-gray-900 mt-2 tracking-tight uppercase">{formatDate(selectedProject.startDate)} — {formatDate(selectedProject.endDate)}</div></div>{selectedProject.projectDates.map((pd, idx) => (
                      <div key={idx} className="border-l-8 border-gray-300 pl-6 bg-white/50 p-6 rounded-r-[2rem] shadow-sm transition hover:border-blue-400 flex flex-col justify-center min-h-[100px]"><div className="text-[10px] font-black text-gray-400 uppercase tracking-[0.3em]">{pd.label}</div><div className="text-base font-bold text-gray-800 mt-2 tracking-tight uppercase">{formatDate(pd.startDate)} — {formatDate(pd.endDate)}</div></div>
                    ))}</div>}</div>
                  </div>
                </div>
              )}
            </div>
            <div className="p-8 border-t border-gray-100 bg-gray-50/50 flex justify-end gap-4 shrink-0">
              {isEditMode ? <><button onClick={() => setIsEditMode(false)} className="px-8 py-4 text-xs font-black text-gray-400 hover:text-gray-800 transition uppercase tracking-[0.2em]">Discard Changes</button><button onClick={handleUpdateProject} className="px-12 py-4 bg-blue-600 text-white rounded-2xl font-black uppercase text-xs tracking-[0.2em] shadow-xl shadow-blue-100 hover:bg-blue-700 transition-all hover:-translate-y-0.5"><Save size={18} /> Update Project File</button></> : <button onClick={() => setIsDetailsOpen(false)} className="px-12 py-4 bg-gray-900 text-white rounded-2xl font-black uppercase text-xs tracking-[0.2em] shadow-xl shadow-gray-200 hover:bg-black transition-all hover:-translate-y-0.5">Close Detail View</button>}
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-[3rem] shadow-2xl w-full max-w-md p-10 border border-white/20 animate-in zoom-in-95 duration-300"><div className="flex justify-between items-center mb-10"><h3 className="text-2xl font-black text-gray-900 uppercase tracking-tighter border-l-8 border-blue-600 pl-5">New Production</h3><button onClick={() => setIsModalOpen(false)} className="text-gray-300 hover:text-gray-600 transition-colors"><X size={28} /></button></div><form onSubmit={handleCreateProject} className="space-y-6"><div className="space-y-2"><label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Project Identifier</label><input required placeholder="E.G. SUMMER MUSIC FESTIVAL" className="w-full border-none bg-gray-50 rounded-2xl px-6 py-4 text-sm outline-none focus:ring-2 focus:ring-blue-500 transition shadow-inner font-bold uppercase tracking-tight shadow-sm" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} /></div><div className="space-y-2"><label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Operating Location</label><LocationInput value={formData.location} onChange={(val) => setFormData({...formData, location: val})} placeholder="STUDIO, CITY OR VENUE" className="w-full border-none bg-gray-50 rounded-2xl px-6 py-4 text-sm outline-none focus:ring-2 focus:ring-blue-500 transition shadow-inner font-bold shadow-sm" /></div><div className="space-y-2"><label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Mission Scope</label><textarea placeholder="DESCRIBE THE PRODUCTION REQUIREMENTS..." className="w-full border-none bg-gray-50 rounded-2xl px-6 py-4 text-sm resize-none outline-none focus:ring-2 focus:ring-blue-500 transition shadow-inner h-32 leading-relaxed shadow-sm font-medium" value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})} /></div><div className="flex gap-4 pt-4"><button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 text-gray-400 font-black uppercase text-[10px] tracking-[0.2em] hover:text-gray-800 transition">Cancel</button><button type="submit" className="flex-1 bg-blue-600 text-white py-4 rounded-[2rem] font-black uppercase text-[10px] tracking-[0.2em] shadow-xl shadow-blue-100 hover:bg-blue-700 transition">Create Record</button></div></form></div>
        </div>
      )}

      {loading ? (
        <div className="text-center py-40"><div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent mb-6"></div><div className="text-gray-400 font-black uppercase tracking-[0.3em] text-[10px] animate-pulse">Syncing Production Cloud...</div></div>
      ) : sortedProjects.length === 0 ? (
        <div className="text-center py-40 bg-white rounded-[3rem] border-4 border-dashed border-gray-50 text-gray-300"><FolderOpen size={64} className="mx-auto mb-6 opacity-20" /><div className="text-xl font-black uppercase tracking-[0.2em]">No Records found</div><p className="text-xs font-bold uppercase mt-2 tracking-widest opacity-50">Refine your search or create a new entry.</p></div>
      ) : viewMode === 'tile' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
          {sortedProjects.map(project => (
            <div key={project.id} className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-gray-100 hover:shadow-2xl hover:shadow-blue-500/10 hover:-translate-y-2 transition-all duration-500 group flex flex-col relative overflow-hidden"><div className="absolute top-0 right-0 w-24 h-24 bg-blue-50/50 -mr-12 -mt-12 rounded-full transition-transform duration-700 group-hover:scale-[3] pointer-events-none" /><div className="flex justify-between items-start mb-4 relative z-10"><div className="flex-1 mr-4"><h3 className="font-black text-gray-900 group-hover:text-blue-600 transition-colors duration-300 line-clamp-2 text-xl uppercase tracking-tighter leading-tight cursor-pointer" onClick={() => handleViewDetails(project.id)}>{project.name}</h3><div className="flex items-center gap-1.5 text-[10px] text-gray-400 mt-2 font-black uppercase tracking-widest"><MapPin size={12} className="text-red-400" /> {project.location || 'GLOBAL'}</div></div><div className="flex gap-2"><button onClick={() => toggleArchiveProject(project)} title={project.archived ? "Restore" : "Archive"} className="p-2 text-gray-300 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all duration-300">{project.archived ? <RotateCcw size={20} /> : <Archive size={20} />}</button></div></div><div className="flex flex-wrap gap-2 mt-4 mb-6 relative z-10 min-h-[1.5rem]">{project.tags.map(tag => <span key={tag} className="bg-blue-50/50 text-blue-600 border border-blue-100 px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-tighter">{tag}</span>)}{project.tags.length === 0 && <span className="text-[9px] text-gray-200 font-black uppercase tracking-[0.2em] italic mt-1">Untitled Category</span>}</div><div className="text-sm text-gray-500 mb-10 line-clamp-3 flex-1 leading-relaxed font-medium relative z-10">{project.description || 'Internal production notes remain confidential.'}</div><div className="flex justify-between items-center pt-6 border-t border-gray-50 relative z-10"><div className="flex flex-col"><span className="text-[8px] text-gray-300 font-black uppercase tracking-[0.2em] mb-1">Production Stage</span><span className={`text-[9px] font-black px-3 py-1 rounded-full uppercase tracking-widest border shadow-sm ${project.status === 'Lead' ? 'bg-purple-50 text-purple-600 border-purple-100' : project.status === 'In Progress' ? 'bg-green-50 text-green-600 border-green-100' : 'bg-blue-50 text-blue-600 border-blue-100'}`}>{project.status}</span></div><button onClick={() => handleViewDetails(project.id)} className="px-6 py-3 bg-gray-50 text-blue-600 text-[10px] font-black uppercase tracking-[0.2em] rounded-xl hover:bg-blue-600 hover:text-white transition-all duration-300 shadow-sm border border-gray-100 hover:shadow-blue-200">Inspect</button></div></div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 overflow-hidden"><table className="w-full text-left border-collapse"><thead className="bg-gray-50/50 text-[10px] font-black text-gray-400 uppercase tracking-[0.3em] border-b border-gray-100"><tr><th className="px-10 py-6">Production Identity</th><th className="px-8 py-6">Mission Tags</th><th className="px-8 py-6">Stage</th><th className="px-10 py-6 text-right">Operations</th></tr></thead><tbody className="divide-y divide-gray-100">{sortedProjects.map(project => (
                <tr key={project.id} className="hover:bg-blue-50/10 transition-colors group"><td className="px-10 py-8"><button onClick={() => handleViewDetails(project.id)} className="font-black text-gray-900 hover:text-blue-600 transition-colors text-lg uppercase tracking-tighter">{project.name}</button><div className="flex items-center gap-2 text-[10px] text-gray-400 mt-1.5 font-bold uppercase tracking-widest italic"><MapPin size={10} className="text-red-300" /> {project.location || 'REMOTE'}</div></td><td className="px-8 py-8"><div className="flex flex-wrap gap-1.5">{project.tags.map(tag => <span key={tag} className="bg-white text-gray-400 border border-gray-200 px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-tighter shadow-sm">{tag}</span>)}</div></td><td className="px-8 py-8"><span className={`text-[9px] font-black px-3 py-1 rounded-full uppercase tracking-widest border ${project.status === 'Lead' ? 'bg-purple-50 text-purple-600 border-purple-100' : 'bg-blue-50 text-blue-600 border-blue-100'}`}>{project.status}</span></td><td className="px-10 py-8 text-right"><div className="flex justify-end gap-3 opacity-0 group-hover:opacity-100 transition-all duration-300"><button onClick={() => handleViewDetails(project.id)} className="p-3 text-blue-600 hover:bg-blue-100 rounded-2xl transition-colors shadow-sm bg-white" title="Open File"><FolderOpen size={20} /></button><button onClick={() => toggleArchiveProject(project)} className="p-3 text-gray-400 hover:bg-gray-100 rounded-2xl transition-colors shadow-sm bg-white">{project.archived ? <RotateCcw size={20} /> : <Archive size={20} />}</button></div></td></tr>
              ))}</tbody></table></div>
      )}
    </div>
  );
};

export default ProjectDashboard;
