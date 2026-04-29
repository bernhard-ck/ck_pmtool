import type { Task } from './types';
import { Gantt, ViewMode } from 'gantt-task-react';
import type { Task as GanttTask } from 'gantt-task-react';
import 'gantt-task-react/dist/index.css';

const TaskTimelineView = ({ tasks, onSelectTask }: { tasks: Task[], onSelectTask: (t: Task) => void }) => {
  const ganttTasks: GanttTask[] = tasks
    .filter(t => t.deadline) // Gantt needs dates
    .map(t => {
      // For a simple timeline, if there's no start date, we make it a 1-day milestone or start from createdAt
      const end = new Date(t.deadline!);
      const start = t.startDate ? new Date(t.startDate) : new Date(t.deadline!); // Start equals end for a milestone if no start date

      let progress = 0;
      if (t.status === 'Done') progress = 100;
      else if (t.status === 'Review') progress = 90;
      else if (t.status === 'In Progress') progress = 50;

      return {
        start,
        end,
        name: t.title,
        id: t.id.toString(),
        type: t.startDate ? 'task' : 'milestone',
        progress,
        isDisabled: false,
        styles: { 
          progressColor: '#3b82f6', 
          progressSelectedColor: '#2563eb', 
          backgroundColor: '#eff6ff', 
          backgroundSelectedColor: '#dbeafe' 
        }
      };
    });

  if (ganttTasks.length === 0) {
    return (
      <div className="p-20 text-center text-gray-400 font-bold uppercase tracking-widest text-xs">
        No tasks with deadlines found.
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto no-scrollbar p-6">
      <Gantt 
        tasks={ganttTasks}
        viewMode={ViewMode.Day}
        onClick={(task) => {
          const originalTask = tasks.find(t => t.id.toString() === task.id);
          if (originalTask) onSelectTask(originalTask);
        }}
        listCellWidth="155px"
        columnWidth={60}
      />
    </div>
  );
};

export default TaskTimelineView;