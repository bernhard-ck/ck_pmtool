export interface Task {
  id: number;
  title: string;
  description: string;
  startDate: string | null;
  deadline: string | null;
  importance: string;
  status: string;
  categoryId: number | null;
  category: { id: number; name: string } | null;
  creatorId: number;
  creator: { id: number; firstName: string; lastName: string; displayName: string };
  assigneeId: number | null;
  assignee: { id: number; firstName: string; lastName: string; displayName: string } | null;
  projects: { id: number; name: string }[];
  archived: boolean;
  checklist?: any[];
  history?: any[];
  _count?: { checklist: number };
}