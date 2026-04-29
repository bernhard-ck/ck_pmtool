import { useState, useMemo } from 'react';
import type { Task } from './types';
import { Calendar, CheckCircle2, AlertTriangle, AlertCircle, ArrowUp, ArrowUpDown } from 'lucide-react';

type SortField = 'title' | 'status' | 'assignee' | 'deadline' | 'importance' | 'category' | 'progress';

const TaskListView = ({ tasks, onSelectTask }: { tasks: Task[], onSelectTask: (t: Task) => void }) => {
  const [sortField, setSortField] = useState<SortField>('deadline');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const sortedTasks = useMemo(() => {
    return [...tasks].sort((a, b) => {
      let valA: any = a[sortField as keyof Task];
      let valB: any = b[sortField as keyof Task];

      switch (sortField) {
        case 'title':
          valA = a.title.toLowerCase();
          valB = b.title.toLowerCase();
          break;
        case 'status':
          valA = a.status.toLowerCase();
          valB = b.status.toLowerCase();
          break;
        case 'assignee':
          valA = a.assignee ? `${a.assignee.firstName} ${a.assignee.lastName}`.toLowerCase() : '';
          valB = b.assignee ? `${b.assignee.firstName} ${b.assignee.lastName}`.toLowerCase() : '';
          break;
        case 'deadline':
          valA = a.deadline ? new Date(a.deadline).getTime() : (sortDir === 'asc' ? Infinity : -Infinity);
          valB = b.deadline ? new Date(b.deadline).getTime() : (sortDir === 'asc' ? Infinity : -Infinity);
          break;
        case 'importance':
          const impOrder: Record<string, number> = { 'Critical': 4, 'High': 3, 'Medium': 2, 'Low': 1 };
          valA = impOrder[a.importance] || 0;
          valB = impOrder[b.importance] || 0;
          break;
        case 'category':
          valA = a.category?.name.toLowerCase() || '';
          valB = b.category?.name.toLowerCase() || '';
          break;
        case 'progress':
          valA = a.checklist && a.checklist.length > 0 ? (a.checklist.filter(c => c.isDone).length / a.checklist.length) : 0;
          valB = b.checklist && b.checklist.length > 0 ? (b.checklist.filter(c => c.isDone).length / b.checklist.length) : 0;
          break;
      }

      if (valA < valB) return sortDir === 'asc' ? -1 : 1;
      if (valA > valB) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [tasks, sortField, sortDir]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'To Do': return 'bg-gray-100 text-gray-700';
      case 'In Progress': return 'bg-blue-100 text-blue-700';
      case 'Review': return 'bg-purple-100 text-purple-700';
      case 'Done': return 'bg-green-100 text-green-700';
      case 'Archived': return 'bg-gray-50 text-gray-400';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  const getImportanceIcon = (imp: string) => {
    switch (imp) {
      case 'Low': return <ArrowUp size={14} className="text-gray-400" />;
      case 'Medium': return <ArrowUp size={14} className="text-blue-500" />;
      case 'High': return <AlertTriangle size={14} className="text-amber-500" />;
      case 'Critical': return <AlertCircle size={14} className="text-red-500" />;
      default: return null;
    }
  };

  return (
    <div className="h-full overflow-y-auto no-scrollbar">
      <table className="w-full text-left border-collapse">
        <thead className="bg-gray-50 text-[10px] font-black text-gray-400 uppercase tracking-widest sticky top-0 z-10 shadow-sm border-b border-gray-100">
          <tr>
            <th className="px-6 py-4 cursor-pointer hover:text-blue-600 transition-colors select-none" onClick={() => toggleSort('title')}>
              <div className="flex items-center gap-2">Task Name {sortField === 'title' && <ArrowUpDown size={12} className={sortDir === 'desc' ? 'rotate-180' : ''} />}</div>
            </th>
            <th className="px-6 py-4 cursor-pointer hover:text-blue-600 transition-colors select-none" onClick={() => toggleSort('status')}>
              <div className="flex items-center gap-2">Status {sortField === 'status' && <ArrowUpDown size={12} className={sortDir === 'desc' ? 'rotate-180' : ''} />}</div>
            </th>
            <th className="px-6 py-4 cursor-pointer hover:text-blue-600 transition-colors select-none" onClick={() => toggleSort('assignee')}>
              <div className="flex items-center gap-2">Assignee {sortField === 'assignee' && <ArrowUpDown size={12} className={sortDir === 'desc' ? 'rotate-180' : ''} />}</div>
            </th>
            <th className="px-6 py-4 cursor-pointer hover:text-blue-600 transition-colors select-none" onClick={() => toggleSort('deadline')}>
              <div className="flex items-center gap-2">Due Date {sortField === 'deadline' && <ArrowUpDown size={12} className={sortDir === 'desc' ? 'rotate-180' : ''} />}</div>
            </th>
            <th className="px-6 py-4 cursor-pointer hover:text-blue-600 transition-colors select-none" onClick={() => toggleSort('importance')}>
              <div className="flex items-center gap-2">Importance {sortField === 'importance' && <ArrowUpDown size={12} className={sortDir === 'desc' ? 'rotate-180' : ''} />}</div>
            </th>
            <th className="px-6 py-4 cursor-pointer hover:text-blue-600 transition-colors select-none" onClick={() => toggleSort('category')}>
              <div className="flex items-center gap-2">Category {sortField === 'category' && <ArrowUpDown size={12} className={sortDir === 'desc' ? 'rotate-180' : ''} />}</div>
            </th>
            <th className="px-6 py-4 cursor-pointer hover:text-blue-600 transition-colors select-none text-right" onClick={() => toggleSort('progress')}>
              <div className="flex items-center justify-end gap-2">Progress {sortField === 'progress' && <ArrowUpDown size={12} className={sortDir === 'desc' ? 'rotate-180' : ''} />}</div>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {sortedTasks.length === 0 ? (
            <tr>
              <td colSpan={7} className="p-20 text-center text-gray-400 font-bold uppercase tracking-widest text-xs">
                No tasks found matching criteria.
              </td>
            </tr>
          ) : sortedTasks.map((task) => (
            <tr key={task.id} onClick={() => onSelectTask(task)} className="hover:bg-blue-50/30 transition cursor-pointer">
              <td className="px-6 py-4">
                <div className="font-bold text-gray-900">{task.title}</div>
                {task.projects.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {task.projects.map(p => (
                      <span key={p.id} className="text-[9px] font-black uppercase bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded tracking-tighter">
                        {p.name}
                      </span>
                    ))}
                  </div>
                )}
              </td>
              <td className="px-6 py-4">
                <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${getStatusColor(task.status)}`}>
                  {task.status}
                </span>
              </td>
              <td className="px-6 py-4">
                {task.assignee ? (
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-md bg-blue-100 text-blue-700 flex items-center justify-center text-[10px] font-black">
                      {task.assignee.firstName?.[0]}{task.assignee.lastName?.[0]}
                    </div>
                    <span className="text-xs font-bold text-gray-700">{task.assignee.firstName} {task.assignee.lastName}</span>
                  </div>
                ) : (
                  <span className="text-xs font-medium text-gray-400 italic">Unassigned</span>
                )}
              </td>
              <td className="px-6 py-4">
                {task.deadline ? (
                  <div className="flex items-center gap-2 text-xs font-bold text-gray-600">
                    <Calendar size={14} className="text-gray-400" />
                    {new Date(task.deadline).toLocaleDateString()}
                  </div>
                ) : (
                  <span className="text-xs text-gray-400">—</span>
                )}
              </td>
              <td className="px-6 py-4">
                <div className="flex items-center gap-1.5">
                  {getImportanceIcon(task.importance)}
                  <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">{task.importance}</span>
                </div>
              </td>
              <td className="px-6 py-4">
                {task.category ? (
                  <span className="text-[10px] font-black uppercase tracking-widest text-gray-500 bg-gray-100 px-2 py-1 rounded-md">{task.category.name}</span>
                ) : (
                  <span className="text-xs text-gray-400">—</span>
                )}
              </td>
              <td className="px-6 py-4 text-right">
                {task.checklist && task.checklist.length > 0 ? (
                  <div className="flex flex-col items-end gap-1.5">
                    <div className="flex items-center justify-end gap-1.5 text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                      <CheckCircle2 size={12} className={task.checklist.filter(c => c.isDone).length === task.checklist.length ? "text-green-500" : "text-gray-400"} />
                      {task.checklist.filter(c => c.isDone).length}/{task.checklist.length} items
                    </div>
                    <div className="w-24 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full ${task.checklist.filter(c => c.isDone).length === task.checklist.length ? "bg-green-500" : "bg-blue-500"}`}
                        style={{ width: `${(task.checklist.filter(c => c.isDone).length / task.checklist.length) * 100}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <span className="text-[10px] text-gray-300 font-bold uppercase tracking-widest">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default TaskListView;