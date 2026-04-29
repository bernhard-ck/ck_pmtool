import { useState, useEffect } from 'react';
import axios from 'axios';
import { API_URL } from '../../api';
import type { Task } from './types';
import { X, Check, Save, Trash2, Calendar, User as UserIcon, Tag as TagIcon, List as ListIcon, Link as LinkIcon, Plus, Copy, AlertCircle } from 'lucide-react';

interface TaskDetailModalProps {
  task: Task | null;
  onClose: () => void;
  onSave: () => void;
}

const TaskDetailModal = ({ task, onClose, onSave }: TaskDetailModalProps) => {
  const [formData, setFormData] = useState<Partial<Task>>({
    title: '',
    description: '',
    deadline: null,
    importance: 'Medium',
    status: 'To Do',
    categoryId: null,
    assigneeId: null,
    archived: false,
    checklist: [] as any[],
    projects: [] as any[],
    history: [] as any[]
  });

  const [users, setUsers] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'details' | 'checklist' | 'history'>('details');
  const [newChecklistItem, setNewChecklistItem] = useState('');
  
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  useEffect(() => {
    const fetchSelectData = async () => {
      try {
        const [usersRes, catRes, projRes] = await Promise.all([
          axios.get(`${API_URL}/api/users`),
          axios.get(`${API_URL}/api/settings/tasks/categories`),
          axios.get(`${API_URL}/api/projects`)
        ]);
        setUsers(usersRes.data);
        setCategories(catRes.data);
        setProjects(projRes.data);
      } catch (error) {
        console.error('Failed to fetch select data', error);
      }
    };
    fetchSelectData();

    if (task) {
      axios.get(`${API_URL}/api/tasks/${task.id}`).then(res => {
        setFormData(res.data);
      });
    }
  }, [task]);

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) {
      setIsCreatingCategory(false);
      return;
    }
    try {
      const res = await axios.post(`${API_URL}/api/settings/tasks/categories`, { name: newCategoryName.trim() });
      setCategories([...categories, res.data]);
      setFormData({ ...formData, categoryId: res.data.id });
      setNewCategoryName('');
      setIsCreatingCategory(false);
    } catch (error) {
      alert('Failed to create category. It might already exist.');
      setIsCreatingCategory(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        ...formData,
        projectIds: formData.projects?.map(p => p.id)
      };

      if (task) {
        await axios.put(`${API_URL}/api/tasks/${task.id}`, payload);
      } else {
        await axios.post(`${API_URL}/api/tasks`, payload);
      }
      onSave();
      onClose();
    } catch (error) {
      alert('Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!task) return;
    if (!window.confirm('Are you sure you want to delete this task?')) return;
    try {
      await axios.delete(`${API_URL}/api/tasks/${task.id}`);
      onSave();
      onClose();
    } catch (error) {
      alert('Delete failed.');
    }
  };

  const handleDuplicate = async () => {
    if (!task) return;
    try {
      await axios.post(`${API_URL}/api/tasks/${task.id}/duplicate`);
      onSave();
      onClose();
    } catch (error) {
      alert('Duplicate failed.');
    }
  };

  const addChecklistItem = () => {
    if (!newChecklistItem.trim()) return;
    setFormData(prev => ({
      ...prev,
      checklist: [...(prev.checklist || []), { content: newChecklistItem.trim(), isDone: false }]
    }));
    setNewChecklistItem('');
  };

  const toggleChecklist = (index: number) => {
    const updated = [...(formData.checklist || [])];
    updated[index].isDone = !updated[index].isDone;
    setFormData({ ...formData, checklist: updated });
  };

  const removeChecklist = (index: number) => {
    const updated = [...(formData.checklist || [])];
    updated.splice(index, 1);
    setFormData({ ...formData, checklist: updated });
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-2 sm:p-4 animate-in fade-in duration-300">
      <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-4xl overflow-hidden max-h-[calc(100vh-2rem)] flex flex-col font-sans border border-white/20 animate-in zoom-in-95 duration-300">
        
        <div className="p-6 sm:p-8 border-b border-gray-100 flex justify-between items-start bg-gray-50/50 shrink-0">
          <div className="flex-1 mr-4">
            <div className="mb-4">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2">Task Title</label>
              <input
                type="text"
                placeholder="Enter task name..."
                className="text-xl sm:text-2xl font-black text-gray-900 w-full bg-white border border-gray-200 rounded-2xl focus:border-blue-500 focus:ring-2 focus:ring-blue-500 outline-none transition px-4 py-3 shadow-sm"
                value={formData.title || ''}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              />
            </div>
            <div className="flex flex-wrap gap-4 px-1 items-center">
              <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${formData.status === 'Done' ? 'bg-green-50 text-green-700 border-green-100' : 'bg-blue-50 text-blue-700 border-blue-100'}`}>
                {formData.status}
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Update Status:</span>
                <select 
                  className="text-[10px] font-black uppercase tracking-widest bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-gray-600 cursor-pointer outline-none hover:border-blue-300 transition"
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                >
                  <option value="To Do">To Do</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Review">Review</option>
                  <option value="Done">Done</option>
                  <option value="Archived">Archived</option>
                </select>
              </div>
            </div>
          </div>
          <button onClick={onClose} className="p-2 sm:p-2.5 text-gray-400 hover:bg-gray-100 rounded-2xl transition-all duration-300 border border-gray-100 shrink-0"><X size={20} /></button>
        </div>

        <div className="flex border-b border-gray-100 bg-white px-6 shrink-0 overflow-x-auto no-scrollbar">
          <button onClick={() => setActiveTab('details')} className={`py-4 px-6 text-[10px] font-black uppercase tracking-widest border-b-4 transition whitespace-nowrap ${activeTab === 'details' ? 'border-blue-600 text-blue-600 bg-blue-50/20' : 'border-transparent text-gray-400 hover:text-gray-600 hover:bg-gray-50'}`}>Details</button>
          <button onClick={() => setActiveTab('checklist')} className={`py-4 px-6 text-[10px] font-black uppercase tracking-widest border-b-4 transition whitespace-nowrap ${activeTab === 'checklist' ? 'border-blue-600 text-blue-600 bg-blue-50/20' : 'border-transparent text-gray-400 hover:text-gray-600 hover:bg-gray-50'}`}>
            Checklist ({(formData.checklist || []).filter(c => c.isDone).length}/{(formData.checklist || []).length})
          </button>
          {task && <button onClick={() => setActiveTab('history')} className={`py-4 px-6 text-[10px] font-black uppercase tracking-widest border-b-4 transition whitespace-nowrap ${activeTab === 'history' ? 'border-blue-600 text-blue-600 bg-blue-50/20' : 'border-transparent text-gray-400 hover:text-gray-600 hover:bg-gray-50'}`}>History</button>}
        </div>

        <div className="flex-1 overflow-y-auto p-6 sm:p-8 bg-white">
          {activeTab === 'details' && (
            <div className="space-y-8">
              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2 flex items-center gap-2"><ListIcon size={12} /> Description</label>
                <textarea
                  className="w-full bg-gray-50 border border-gray-100 rounded-2xl p-4 text-sm font-medium outline-none focus:ring-2 focus:ring-blue-500 transition min-h-[120px]"
                  placeholder="Task details..."
                  value={formData.description || ''}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2 flex items-center gap-2"><Calendar size={12} /> Start Date</label>
                  <input
                    type="date"
                    className="w-full bg-gray-50 border border-gray-100 rounded-xl p-3 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500"
                    value={formData.startDate ? new Date(formData.startDate).toISOString().split('T')[0] : ''}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value || null })}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2 flex items-center gap-2"><Calendar size={12} /> Deadline</label>
                  <input
                    type="date"
                    className="w-full bg-gray-50 border border-gray-100 rounded-xl p-3 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500"
                    value={formData.deadline ? new Date(formData.deadline).toISOString().split('T')[0] : ''}
                    onChange={(e) => setFormData({ ...formData, deadline: e.target.value || null })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2 flex items-center gap-2"><AlertCircle size={12} /> Importance</label>
                  <select
                    className="w-full bg-gray-50 border border-gray-100 rounded-xl p-3 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500"
                    value={formData.importance}
                    onChange={(e) => setFormData({ ...formData, importance: e.target.value })}
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2 flex items-center gap-2"><UserIcon size={12} /> Assignee</label>
                  <select
                    className="w-full bg-gray-50 border border-gray-100 rounded-xl p-3 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500"
                    value={formData.assigneeId || ''}
                    onChange={(e) => setFormData({ ...formData, assigneeId: e.target.value ? parseInt(e.target.value) : null })}
                  >
                    <option value="">Unassigned</option>
                    {users.map(u => (
                      <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>
                    ))}
                  </select>
                </div>
              </div>
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2 flex items-center gap-2"><TagIcon size={12} /> Category</label>
                  {isCreatingCategory ? (
                    <input 
                      type="text" autoFocus
                      className="w-full bg-white border border-blue-500 ring-2 ring-blue-100 rounded-xl p-3 text-xs font-bold outline-none transition shadow-sm"
                      placeholder="Type name and press Enter..."
                      value={newCategoryName}
                      onChange={e => setNewCategoryName(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && handleCreateCategory()}
                      onBlur={handleCreateCategory}
                    />
                  ) : (
                    <select
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl p-3 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500"
                      value={formData.categoryId || ''}
                      onChange={(e) => {
                        if (e.target.value === 'new') setIsCreatingCategory(true);
                        else setFormData({ ...formData, categoryId: e.target.value ? parseInt(e.target.value) : null });
                      }}
                    >
                      <option value="">No Category</option>
                      {categories.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                      <option value="new" className="font-bold text-blue-600 bg-blue-50">+ Create New Category</option>
                    </select>
                  )}
                </div>

              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2 flex items-center gap-2"><LinkIcon size={12} /> Linked Projects</label>
                <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {(formData.projects || []).map((p: any) => (
                      <span key={p.id} className="bg-white border border-gray-200 px-3 py-1.5 rounded-lg text-xs font-bold text-gray-700 flex items-center gap-2 shadow-sm">
                        {p.name}
                        <button onClick={() => setFormData({ ...formData, projects: (formData.projects || []).filter((proj: any) => proj.id !== p.id) })} className="text-gray-400 hover:text-red-500"><X size={14} /></button>
                      </span>
                    ))}
                  </div>
                  <select
                    className="w-full bg-white border border-gray-200 rounded-xl p-3 text-xs font-bold outline-none"
                    value=""
                    onChange={(e) => {
                      if (!e.target.value) return;
                      const proj = projects.find(p => p.id === parseInt(e.target.value));
                      if (proj && !(formData.projects || []).find((p: any) => p.id === proj.id)) {
                        setFormData({ ...formData, projects: [...(formData.projects || []), proj] });
                      }
                    }}
                  >
                    <option value="">+ Link another project...</option>
                    {projects.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'checklist' && (
            <div className="space-y-4">
              <div className="flex gap-2">
                <input 
                  type="text"
                  placeholder="Add new sub-task..."
                  className="flex-1 bg-gray-50 border border-gray-100 rounded-xl p-3 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  value={newChecklistItem}
                  onChange={(e) => setNewChecklistItem(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addChecklistItem()}
                />
                <button onClick={addChecklistItem} className="bg-blue-600 text-white p-3 rounded-xl hover:bg-blue-700 transition">
                  <Plus size={20} />
                </button>
              </div>
              <div className="space-y-2 mt-4">
                {(formData.checklist || []).length === 0 ? (
                  <p className="text-center text-gray-400 text-xs italic py-8">No checklist items.</p>
                ) : (
                  (formData.checklist || []).map((item: any, index: number) => (
                    <div key={index} className={`flex items-center gap-3 p-3 rounded-xl border ${item.isDone ? 'bg-gray-50 border-transparent text-gray-400' : 'bg-white border-gray-100 text-gray-700'} transition-colors`}>
                      <button onClick={() => toggleChecklist(index)} className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${item.isDone ? 'bg-green-500 border-green-500 text-white' : 'border-gray-300'}`}>
                        {item.isDone && <Check size={12} />}
                      </button>
                      <input 
                        className={`flex-1 text-sm bg-transparent outline-none ${item.isDone ? 'line-through text-gray-400' : 'font-medium text-gray-700'}`}
                        value={item.content}
                        onChange={(e) => {
                          const updated = [...(formData.checklist || [])];
                          updated[index].content = e.target.value;
                          setFormData({ ...formData, checklist: updated });
                        }}
                      />
                      <button onClick={() => removeChecklist(index)} className="text-gray-300 hover:text-red-500 p-1"><Trash2 size={16} /></button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="space-y-6">
              {(formData.history || []).length === 0 ? (
                <p className="text-center text-gray-400 text-xs italic py-8">No history recorded.</p>
              ) : (
                <div className="relative border-l-2 border-gray-100 ml-3 space-y-8">
                  {(formData.history || []).map((h: any, i: number) => (
                    <div key={i} className="relative pl-6">
                      <div className="absolute -left-[9px] top-1 w-4 h-4 rounded-full bg-blue-100 border-2 border-white flex items-center justify-center">
                        <div className="w-1.5 h-1.5 bg-blue-500 rounded-full" />
                      </div>
                      <div className="text-xs text-gray-500 mb-1">
                        <span className="font-bold text-gray-900">{h.user.firstName} {h.user.lastName}</span> 
                        <span className="mx-2 text-gray-300">•</span>
                        {new Date(h.createdAt).toLocaleString()}
                      </div>
                      <div className="text-sm font-medium text-gray-700 bg-gray-50 p-3 rounded-xl border border-gray-100">
                        {h.changeType === 'TASK_CREATED' && 'Created task.'}
                        {h.changeType === 'STATUS_CHANGE' && <span>Changed status from <b>{h.oldValue}</b> to <b>{h.newValue}</b>.</span>}
                        {h.changeType === 'ASSIGNMENT_CHANGE' && <span>Changed assignment.</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="p-6 border-t border-gray-100 bg-gray-50/50 flex justify-between items-center shrink-0">
          <div className="flex gap-2">
            {task && (
              <>
                <button onClick={handleDelete} className="p-3 text-red-500 bg-red-50 hover:bg-red-100 rounded-xl font-bold transition flex items-center gap-2" title="Delete Task"><Trash2 size={18} /></button>
                <button onClick={handleDuplicate} className="p-3 text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-xl font-bold transition flex items-center gap-2" title="Duplicate Task"><Copy size={18} /></button>
              </>
            )}
          </div>
          <div className="flex gap-3">
            <button onClick={onClose} className="px-6 py-3 font-bold text-gray-500 hover:bg-gray-100 rounded-xl transition">Cancel</button>
            <button 
              onClick={handleSave} 
              disabled={saving || !formData.title?.trim()}
              className="px-8 py-3 bg-blue-600 text-white rounded-xl font-black uppercase tracking-widest text-xs shadow-lg shadow-blue-100 hover:bg-blue-700 transition flex items-center gap-2 disabled:opacity-50"
            >
              <Save size={16} /> {saving ? 'Saving...' : 'Save Task'}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};

export default TaskDetailModal;