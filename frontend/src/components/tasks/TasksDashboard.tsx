import { useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';
import { API_URL } from '../../api';
import { useAuth } from '../../auth/AuthProvider';
import { CheckSquare, Plus, Search, LayoutGrid, List as ListIcon, Calendar as CalendarIcon, Download, FileText, Filter as FilterIcon, RotateCcw, UserCircle, Archive, CheckCircle2, ChevronDown } from 'lucide-react';
import TaskListView from './TaskListView';
import TaskKanbanView from './TaskKanbanView';
import TaskTimelineView from './TaskTimelineView';
import TaskDetailModal from './TaskDetailModal';
import type { Task } from './types';

const MultiSelect = ({ label, options, values, setValues }: { label: string, options: {label: string, value: string}[], values: string[], setValues: (v: string[]) => void }) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggle = (val: string) => {
    if (values.includes(val)) setValues(values.filter(v => v !== val));
    else setValues([...values, val]);
  };
  
  const displayValue = values.length === 0 ? 'All' : values.length === 1 ? options.find(o => o.value === values[0])?.label : `${values.length} selected`;

  return (
    <div className="space-y-1 relative" ref={dropdownRef}>
      <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1 flex justify-between">
        {label}
        {values.length > 0 && <span className="text-blue-500 cursor-pointer" onClick={() => setValues([])}>Clear</span>}
      </label>
      <div 
        className="w-full bg-gray-50 border border-gray-100 rounded-xl p-2.5 flex justify-between items-center cursor-pointer text-xs font-bold text-gray-700 hover:border-gray-200 transition"
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className="truncate">{displayValue}</span>
        <ChevronDown size={14} className={`text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </div>
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-100 shadow-xl rounded-xl p-2 max-h-48 overflow-y-auto z-20">
          {options.map(opt => (
            <label key={opt.value} className="flex items-center gap-2 text-xs font-bold text-gray-700 cursor-pointer hover:bg-blue-50 p-1.5 rounded transition">
              <input 
                type="checkbox" 
                className="rounded text-blue-600 focus:ring-blue-500" 
                checked={values.includes(opt.value)} 
                onChange={() => toggle(opt.value)} 
              />
              <span className="truncate">{opt.label}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
};

const TasksDashboard: React.FC = () => {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'list' | 'kanban' | 'timeline'>('list');
  const [taskState, setTaskState] = useState<'active' | 'archived' | 'all'>('active');
  const [searchTerm, setSearchTerm] = useState('');
  
  const [showFilters, setShowFilters] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string[]>([]);
  const [filterAssignee, setFilterAssignee] = useState<string[]>([]);
  const [filterImportance, setFilterImportance] = useState<string[]>([]);
  const [filterCategory, setFilterCategory] = useState<string[]>([]);
  const [filterProject, setFilterProject] = useState<string[]>([]);
  const [filterDateStart, setFilterDateStart] = useState('');
  const [filterDateEnd, setFilterDateEnd] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  const fetchTasks = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_URL}/api/tasks`);
      setTasks(res.data);
    } catch (error) {
      console.error('Failed to fetch tasks', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, []);

  const resetFilters = () => {
    setSearchTerm('');
    setFilterStatus([]);
    setFilterAssignee([]);
    setFilterImportance([]);
    setFilterCategory([]);
    setFilterProject([]);
    setFilterDateStart('');
    setFilterDateEnd('');
  };

  const handleExport = (format: 'CSV' | 'PDF') => {
    window.open(`${API_URL}/api/tasks/export?format=${format}&search=${encodeURIComponent(searchTerm)}`, '_blank');
  };

  const assignees = useMemo(() => Array.from(new Map(tasks.filter(t => t.assignee).map(t => [t.assigneeId, t.assignee])).values()), [tasks]);
  const categories = useMemo(() => Array.from(new Map(tasks.filter(t => t.category).map(t => [t.categoryId, t.category])).values()), [tasks]);
  const allProjects = useMemo(() => {
    const projMap = new Map();
    tasks.forEach(t => t.projects.forEach(p => projMap.set(p.id, p)));
    return Array.from(projMap.values());
  }, [tasks]);

  const filteredTasks = tasks.filter(t => {
    const isArchived = t.archived || t.status === 'Archived';
    const isActive = !isArchived && (!t.startDate || new Date(t.startDate) <= new Date());
    
    if (taskState === 'active' && !isActive) return false;
    if (taskState === 'archived' && !isArchived) return false;
    if (taskState === 'all' && isArchived) return false;

    const matchesSearch = t.title.toLowerCase().includes(searchTerm.toLowerCase()) || (t.description || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus.length === 0 || filterStatus.includes(t.status);
    
    const assigneeVal = t.assigneeId === null ? 'Unassigned' : t.assigneeId.toString();
    const matchesAssignee = filterAssignee.length === 0 || filterAssignee.includes(assigneeVal) || (filterAssignee.includes('Me') && t.assignee && `${t.assignee.firstName} ${t.assignee.lastName}` === user?.name);

    const matchesImportance = filterImportance.length === 0 || filterImportance.includes(t.importance);
    const categoryVal = t.categoryId === null ? 'Uncategorized' : t.categoryId.toString();
    const matchesCategory = filterCategory.length === 0 || filterCategory.includes(categoryVal);

    const matchesProject = filterProject.length === 0 || (t.projects.length === 0 && filterProject.includes('Unassigned')) || t.projects.some(p => filterProject.includes(p.id.toString()));
    
    let matchesDate = true;
    if (filterDateStart) {
      matchesDate = matchesDate && t.deadline !== null && t.deadline >= filterDateStart;
    }
    if (filterDateEnd) {
      matchesDate = matchesDate && t.deadline !== null && t.deadline <= filterDateEnd;
    }

    return matchesSearch && matchesStatus && matchesAssignee && matchesImportance && matchesCategory && matchesProject && matchesDate;
  });

  return (
    <div className="space-y-6 font-sans h-[calc(100vh-8rem)] flex flex-col">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shrink-0">
        <div>
          <h2 className="text-3xl font-black text-gray-900 flex items-center gap-3 tracking-tight">
            <CheckSquare size={32} className="text-blue-600" />
            TASK MANAGEMENT
          </h2>
          <p className="text-gray-500 font-medium">Track, assign, and manage production tasks.</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center bg-white rounded-2xl shadow-sm border border-gray-100 p-1">
            <button onClick={() => handleExport('CSV')} className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition" title="Export CSV">
              <FileText size={18} />
            </button>
            <div className="w-px h-6 bg-gray-100 mx-1"></div>
            <button onClick={() => handleExport('PDF')} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition" title="Export PDF">
              <Download size={18} />
            </button>
          </div>
          <button 
            onClick={() => { setSelectedTask(null); setIsModalOpen(true); }}
            className="px-6 py-3 bg-blue-600 text-white rounded-2xl font-black uppercase text-xs tracking-widest shadow-xl shadow-blue-100 hover:bg-blue-700 transition flex items-center gap-2 whitespace-nowrap"
          >
            <Plus size={16} /> New Task
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-4 shrink-0">
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white p-4 rounded-[2rem] shadow-sm border border-gray-100">
          <div className="relative w-full md:w-80 flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input 
              className="w-full pl-12 pr-4 py-3 bg-gray-50 border border-gray-100 rounded-xl text-sm font-medium outline-none focus:ring-2 focus:ring-blue-500 transition"
              placeholder="Search tasks..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-center">
            <div className="flex items-center gap-1 bg-gray-50 p-1.5 rounded-xl border border-gray-100 mr-2">
              <button onClick={() => setTaskState('active')} className={`p-2 px-4 rounded-lg flex items-center gap-2 text-xs font-bold transition-colors ${taskState === 'active' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}>
                <CheckCircle2 size={16} /> Active
              </button>
              <button onClick={() => setTaskState('archived')} className={`p-2 px-4 rounded-lg flex items-center gap-2 text-xs font-bold transition-colors ${taskState === 'archived' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}>
                <Archive size={16} /> Archived
              </button>
              <button onClick={() => setTaskState('all')} className={`p-2 px-4 rounded-lg flex items-center gap-2 text-xs font-bold transition-colors ${taskState === 'all' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}>
                All
              </button>
            </div>

            <button 
              onClick={() => {
                if (filterAssignee.includes('Me')) setFilterAssignee(filterAssignee.filter(v => v !== 'Me'));
                else setFilterAssignee([...filterAssignee, 'Me']);
              }} 
              className={`p-3 rounded-xl flex items-center gap-2 text-xs font-bold transition-colors border ${filterAssignee.includes('Me') ? 'bg-blue-50 text-blue-600 border-blue-200' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'}`}
              title="Show my tasks"
            >
              <UserCircle size={16} /> My Tasks
            </button>

            <button 
              onClick={() => setShowFilters(!showFilters)} 
              className={`p-3 rounded-xl flex items-center gap-2 text-xs font-bold transition-colors border ${showFilters ? 'bg-blue-50 text-blue-600 border-blue-200' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'}`}
            >
              <FilterIcon size={16} /> Filters
            </button>
            <div className="flex items-center gap-2 bg-gray-50 p-1.5 rounded-xl border border-gray-100 md:ml-2">
              <button onClick={() => setView('list')} className={`p-2 rounded-lg flex items-center gap-2 text-xs font-bold transition-colors ${view === 'list' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}>
                <ListIcon size={16} /> <span className="hidden md:inline">List</span>
              </button>
              <button onClick={() => setView('kanban')} className={`p-2 rounded-lg flex items-center gap-2 text-xs font-bold transition-colors ${view === 'kanban' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}>
                <LayoutGrid size={16} /> <span className="hidden md:inline">Kanban</span>
              </button>
              <button onClick={() => setView('timeline')} className={`p-2 rounded-lg flex items-center gap-2 text-xs font-bold transition-colors ${view === 'timeline' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}>
                <CalendarIcon size={16} /> <span className="hidden md:inline">Timeline</span>
              </button>
            </div>
          </div>
        </div>

        {showFilters && (
          <div className="bg-white p-6 rounded-[2rem] shadow-sm border border-gray-100 flex flex-wrap gap-4 animate-in slide-in-from-top-2 duration-200">
            <div className="flex-1 min-w-[160px]">
              <MultiSelect 
                label="Status" 
                options={[
                  {label: 'To Do', value: 'To Do'}, {label: 'In Progress', value: 'In Progress'}, 
                  {label: 'Review', value: 'Review'}, {label: 'Done', value: 'Done'}
                ]} 
                values={filterStatus} setValues={setFilterStatus} 
              />
            </div>
            <div className="flex-1 min-w-[160px]">
              <MultiSelect 
                label="Assignee" 
                options={[{label: 'My Tasks', value: 'Me'}, {label: 'Unassigned', value: 'Unassigned'}, ...assignees.map((u: any) => ({label: `${u.firstName} ${u.lastName}`, value: u.id.toString()}))]} 
                values={filterAssignee} setValues={setFilterAssignee} 
              />
            </div>
            <div className="flex-1 min-w-[160px]">
              <MultiSelect 
                label="Importance" 
                options={[{label: 'Low', value: 'Low'}, {label: 'Medium', value: 'Medium'}, {label: 'High', value: 'High'}, {label: 'Critical', value: 'Critical'}]} 
                values={filterImportance} setValues={setFilterImportance} 
              />
            </div>
            <div className="flex-1 min-w-[160px]">
              <MultiSelect 
                label="Category" 
                options={[{label: 'Uncategorized', value: 'Uncategorized'}, ...categories.map((c: any) => ({label: c.name, value: c.id.toString()}))]} 
                values={filterCategory} setValues={setFilterCategory} 
              />
            </div>
            <div className="flex-1 min-w-[160px]">
              <MultiSelect 
                label="Projects" 
                options={[{label: 'No Project', value: 'Unassigned'}, ...allProjects.map((p: any) => ({label: p.name, value: p.id.toString()}))]} 
                values={filterProject} setValues={setFilterProject} 
              />
            </div>
            <div className="flex-1 min-w-[160px] space-y-1">
              <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Due Date</label>
              <div className="flex flex-col gap-2">
                <input type="date" className="w-full bg-gray-50 border border-gray-100 rounded-xl p-2.5 text-xs font-bold outline-none" value={filterDateStart} onChange={e => setFilterDateStart(e.target.value)} />
                <input type="date" className="w-full bg-gray-50 border border-gray-100 rounded-xl p-2.5 text-xs font-bold outline-none" value={filterDateEnd} onChange={e => setFilterDateEnd(e.target.value)} />
              </div>
            </div>
            <div className="w-full flex justify-end pt-2 border-t border-gray-50">
              <button 
                onClick={resetFilters}
                className="px-6 py-2 text-red-500 bg-red-50 hover:bg-red-100 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2"
              >
                <RotateCcw size={14} /> Reset Filters
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-hidden rounded-[2rem] bg-white shadow-sm border border-gray-100">
        {loading ? (
          <div className="h-full flex items-center justify-center text-gray-400 font-bold uppercase text-xs tracking-widest animate-pulse">Loading Tasks...</div>
        ) : view === 'list' ? (
          <TaskListView tasks={filteredTasks} onSelectTask={(t) => { setSelectedTask(t); setIsModalOpen(true); }} />
        ) : view === 'kanban' ? (
          <TaskKanbanView tasks={filteredTasks} onSelectTask={(t) => { setSelectedTask(t); setIsModalOpen(true); }} onTaskStatusChange={fetchTasks} />
        ) : (
          <TaskTimelineView tasks={filteredTasks} onSelectTask={(t) => { setSelectedTask(t); setIsModalOpen(true); }} />
        )}
      </div>

      {isModalOpen && (
        <TaskDetailModal 
          task={selectedTask} 
          onClose={() => setIsModalOpen(false)} 
          onSave={fetchTasks} 
        />
      )}
    </div>
  );
};

export default TasksDashboard;