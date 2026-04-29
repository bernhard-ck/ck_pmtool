import { useMemo } from 'react';
import type { Task } from './types';
import { DndContext, closestCorners, KeyboardSensor, PointerSensor, useSensor, useSensors, useDroppable } from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import axios from 'axios';
import { API_URL } from '../../api';
import { Calendar, CheckCircle2, AlertTriangle, AlertCircle, ArrowUp } from 'lucide-react';

const KanbanCard = ({ task, onSelectTask }: { task: Task, onSelectTask: (t: Task) => void }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id, data: task });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 50 : 'auto',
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
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => onSelectTask(task)}
      className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 hover:border-blue-200 hover:shadow-md transition cursor-grab active:cursor-grabbing space-y-3"
    >
      <div className="flex justify-between items-start gap-2">
        <h4 className="font-bold text-gray-900 text-sm leading-tight">{task.title}</h4>
        <div className="shrink-0">{getImportanceIcon(task.importance)}</div>
      </div>
      
      {task.projects.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {task.projects.map(p => (
            <span key={p.id} className="text-[8px] font-black uppercase bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded tracking-tighter">
              {p.name}
            </span>
          ))}
        </div>
      )}

      <div className="flex justify-between items-center pt-2">
        <div className="flex items-center gap-2">
          {task.assignee ? (
            <div className="w-6 h-6 rounded-md bg-blue-100 text-blue-700 flex items-center justify-center text-[10px] font-black border border-white shadow-sm" title={`${task.assignee.firstName} ${task.assignee.lastName}`}>
              {task.assignee.firstName?.[0]}{task.assignee.lastName?.[0]}
            </div>
          ) : (
            <div className="w-6 h-6 rounded-md bg-gray-100 text-gray-400 flex items-center justify-center text-[10px] font-black border border-white border-dashed shadow-sm" title="Unassigned">
              ?
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs font-bold text-gray-400">
          {task._count?.checklist && task._count.checklist > 0 ? (
             <div className="flex items-center gap-1"><CheckCircle2 size={12} /> {task._count.checklist}</div>
          ) : null}
          {task.deadline && (
            <div className={`flex items-center gap-1 ${new Date(task.deadline) < new Date() && task.status !== 'Done' ? 'text-red-500' : ''}`}>
              <Calendar size={12} /> {new Date(task.deadline).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const KanbanColumn = ({ status, tasks, onSelectTask }: { status: string, tasks: Task[], onSelectTask: (t: Task) => void }) => {
  const { setNodeRef } = useDroppable({ id: status, data: { type: 'Column', status } });
  const taskIds = useMemo(() => tasks.map(t => t.id), [tasks]);
  
  return (
    <div ref={setNodeRef} className="flex-1 min-w-[280px] bg-gray-50/50 rounded-[2rem] p-4 flex flex-col h-full border border-gray-100">
      <div className="flex justify-between items-center mb-4 px-2">
        <h3 className="text-xs font-black uppercase tracking-widest text-gray-500">{status}</h3>
        <span className="text-[10px] font-bold text-gray-400 bg-white px-2 py-0.5 rounded-full shadow-sm border border-gray-100">{tasks.length}</span>
      </div>
      <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
        <div className="flex-1 overflow-y-auto space-y-3 no-scrollbar pb-4 px-1 min-h-[100px]">
          {tasks.map(task => (
            <KanbanCard key={task.id} task={task} onSelectTask={onSelectTask} />
          ))}
        </div>
      </SortableContext>
    </div>
  );
};

const TaskKanbanView = ({ tasks, onSelectTask, onTaskStatusChange }: { tasks: Task[], onSelectTask: (t: Task) => void, onTaskStatusChange: () => void }) => {
  const columns = ['To Do', 'In Progress', 'Review', 'Done'];
  
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor)
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id;
    const activeTask = active.data.current as Task;
    if (!activeTask) return;

    let newStatus = activeTask.status;

    if (over.data.current?.type === 'Column') {
      newStatus = over.data.current.status;
    } else if (over.data.current) {
      newStatus = (over.data.current as Task).status;
    }

    if (activeTask.status !== newStatus) {
      try {
        await axios.put(`${API_URL}/api/tasks/${activeId}`, { status: newStatus });
        onTaskStatusChange(); // Trigger re-fetch
      } catch (error) {
        console.error('Failed to update status', error);
      }
    }
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
      <div className="h-full overflow-x-auto p-6 flex gap-6 no-scrollbar">
        {columns.map(status => (
          <KanbanColumn 
            key={status} 
            status={status} 
            tasks={tasks.filter(t => t.status === status)} 
            onSelectTask={onSelectTask}
          />
        ))}
      </div>
    </DndContext>
  );
};

export default TaskKanbanView;