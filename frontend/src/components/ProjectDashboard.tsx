import React, { useEffect, useState, useCallback, useRef } from 'react';
import axios from 'axios';
import { 
  Briefcase, Calendar, FolderOpen, Plus, X, Trash2, ArrowUpDown, MapPin, Edit3, Save, 
  ExternalLink, LayoutGrid, List as ListIcon, Filter, Search, Archive, Tag as TagIcon, 
  RotateCcw, FileText, Users as UsersIcon, ShoppingBag, Package, 
  Upload, Loader2, Cloud, Minus, UserPlus, Check, Building2,
  Image as ImageIcon, FileAudio, FileVideo, Download, Eye, File, Folder, MessageSquare, AlertCircle, CheckSquare, Smile, Frown, HelpCircle, Heart, Star, DollarSign
} from 'lucide-react';
import LocationInput from './LocationInput';
import { useAuth } from '../auth/AuthProvider';
import { API_URL } from '../api';

interface ProjectDate { id?: number; label: string; startDate: string; endDate: string; }
interface ProjectNeed { id: number; name: string; quantity: number; category: string; subCategory?: string; location?: string; fromDate?: string; untilDate?: string; }
interface ProjectDebrief { id: number; content: string; category: string; sentiment: string; resolved: boolean; important: boolean; createdAt: string; }
interface ProjectLink { id: number; title: string; url: string; sticky: boolean; createdAt: string; }
interface ProjectExport { id: number; filename: string; type: 'PDF' | 'CSV'; version: number; createdAt: string; }
interface RateCard { id?: number; title?: string; rate8hr?: number; rate10hr?: number; rate12hr?: number; travelDayRate?: number; buyoutRate?: number; mileageRate?: number; }

interface Invoice {
  id: number;
  projectId: number;
  amount: number;
  status: 'IN_PROGRESS' | 'READY' | 'SENT' | 'PAID' | 'HOLD';
  poNumber?: string;
  description?: string;
  date: string;
}

interface ProjectBudgetLine {
  id: number;
  category: string;
  name: string;
  estimatedCost?: number;
  workCost?: number;
  isHidden: boolean;
  expenses: ProjectExpense[];
  positions: Position[];
}

interface ProjectExpense {
  id: number;
  vendor: string;
  description?: string;
  amount: number;
  date: string;
  budgetLineId?: number;
}

interface Booking {
  id: number;
  status: string;
  startDate?: string;
  endDate?: string;
  crewMemberId?: number;
  crewMember?: {
    id: number;
    firstName: string;
    lastName: string;
    displayName?: string;
    type: string;
    rating?: number;
    rateCards?: RateCard[];
  };
  notes?: string;
  rateType?: 'RATE_CARD' | 'CUSTOM_DAY' | 'CUSTOM_TOTAL';
  rateCardId?: number;
  rateCard?: RateCard;
  selectedRate?: string;
  customRate?: number | string;
  totalKm?: number | string;
  mileageExpenses?: number | string | null;
  mealExpenses?: number | string;
  otherExpenses?: number | string;
}

interface Position { id: number; role: string; quantity: number; startDate?: string; endDate?: string; bookings: Booking[]; budgetLineId?: number; }
interface Project {
  id: number; name: string; description?: string; status: string; location?: string;
  startDate?: string; endDate?: string; archived: boolean; tags: string[];
  projectDates: ProjectDate[]; positions: Position[]; documents: any[]; links: ProjectLink[]; needs: ProjectNeed[]; debriefs: ProjectDebrief[]; exports: ProjectExport[];
  budgetLines: ProjectBudgetLine[]; expenses: ProjectExpense[]; assets?: any[];
  clientId?: number;
  client?: any;
  salesBudget?: number;
  invoices: Invoice[];
}
type ProjectTab = 'info' | 'crew' | 'files' | 'links' | 'needs' | 'assets' | 'schedule' | 'debrief' | 'financials';

const getProjectMetrics = (project: Project) => {
  const totalPositions = (project.positions || []).reduce((acc, pos) => acc + (pos.quantity || 1), 0);
  const confirmedBookings = (project.positions || []).reduce((acc, pos) => {
    return acc + (pos.bookings || []).filter(b => b.status === 'CONFIRMED').length;
  }, 0);
  const openPositions = Math.max(0, totalPositions - confirmedBookings);
  const fillPercentage = totalPositions > 0 ? Math.round((confirmedBookings / totalPositions) * 100) : 0;
  return { totalPositions, confirmedBookings, openPositions, fillPercentage };
};

const parseNum = (val: any) => typeof val === 'string' ? parseFloat(val.replace(',', '.')) || 0 : Number(val || 0);

const calculateBookingTotal = (booking: Partial<Booking>) => {
  if (!booking.startDate || !booking.endDate) return 0;
  const start = new Date(booking.startDate);
  const end = new Date(booking.endDate);
  const days = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1);

  let baseRate = 0;

  if (booking.rateType === 'CUSTOM_TOTAL') {
    baseRate = parseNum(booking.customRate);
  } else if (booking.rateType === 'CUSTOM_DAY') {
    baseRate = parseNum(booking.customRate) * days;
  } else if (booking.rateType === 'RATE_CARD' && booking.rateCard && booking.selectedRate) {
    const rateValue = (booking.rateCard as any)[booking.selectedRate] || 0;
    baseRate = rateValue * days;
  }

  const defaultMileageRate = booking.rateCard?.mileageRate || booking.crewMember?.rateCards?.[0]?.mileageRate || 0;
  const appliedMileageRate = (booking.mileageExpenses !== undefined && booking.mileageExpenses !== null && booking.mileageExpenses !== '') 
    ? parseNum(booking.mileageExpenses) 
    : defaultMileageRate;
    
  const mileageTotal = parseNum(booking.totalKm) * appliedMileageRate;

  return baseRate + mileageTotal + parseNum(booking.mealExpenses) + parseNum(booking.otherExpenses);
};

const EuropeanNumberInput: React.FC<{
  value: any;
  onChange: (val: string) => void;
  placeholder?: string;
  className?: string;
}> = ({ value, onChange, placeholder, className }) => {
  const [displayValue, setDisplayValue] = useState(String(value ?? '').replace('.', ','));

  useEffect(() => {
    setDisplayValue(String(value ?? '').replace('.', ','));
  }, [value]);

  return (
    <input
      type="text"
      className={className}
      placeholder={placeholder}
      value={displayValue}
      onChange={(e) => {
        const val = e.target.value;
        if (/^[0-9]*[.,]?[0-9]*$/.test(val) || val === '') {
          setDisplayValue(val);
          onChange(val);
        }
      }}
    />
  );
};

interface CrewMember {
  id: number;
  firstName: string;
  lastName: string;
  displayName?: string;
  type: string;
  rating?: number;
  rateCards?: RateCard[];
  skills: { name: string }[];
}

const SearchableCrewDropdown: React.FC<{
  allCrew: CrewMember[];
  role: string;
  onSelect: (id: number) => void;
  hasSensitiveAccess: boolean;
}> = ({ allCrew, role, onSelect, hasSensitiveAccess }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [openUpwards, setOpenUpwards] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const filteredCrew = allCrew
    .filter(c => c.skills.some((s: any) => s.name.toLowerCase() === role.toLowerCase()))
    .filter(c => {
      if (!searchTerm) return true;
      const fullSearch = searchTerm.toLowerCase();
      return (
        c.firstName.toLowerCase().includes(fullSearch) ||
        c.lastName.toLowerCase().includes(fullSearch) ||
        (c.displayName || '').toLowerCase().includes(fullSearch)
      );
    });

  const displayCrew = searchTerm ? filteredCrew : filteredCrew.slice(0, 5);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleDropdown = () => {
    if (!isOpen && dropdownRef.current) {
      const rect = dropdownRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUpwards(spaceBelow < 300);
    }
    setIsOpen(!isOpen);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <div 
        className="flex items-center gap-2 border border-gray-200 rounded-xl px-4 py-3 bg-white w-full cursor-pointer hover:border-blue-400 transition-all shadow-sm"
        onClick={toggleDropdown}
      >
        <Search size={14} className="text-gray-400" />
        <span className="text-xs font-bold text-gray-400 uppercase tracking-widest truncate">
          {isOpen ? 'Searching...' : 'Select Crew Member...'}
        </span>
      </div>

      {isOpen && (
        <div className={`absolute z-50 left-0 right-0 bg-white border border-gray-100 rounded-[1.5rem] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 ${openUpwards ? 'bottom-full mb-2' : 'top-full mt-2'}`}>
          <div className="p-3 border-b border-gray-50 bg-gray-50/50">
            <input 
              autoFocus
              className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500 shadow-inner"
              placeholder="Type name to search..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onClick={(e) => e.stopPropagation()}
            />
          </div>
          <div className="max-h-60 overflow-y-auto no-scrollbar">
            {displayCrew.length > 0 ? (
              displayCrew.map(c => (
                <button
                  key={c.id}
                  className="w-full text-left px-5 py-4 hover:bg-blue-50 transition-colors border-b border-gray-50 last:border-0 flex items-center justify-between group"
                  onClick={() => {
                    onSelect(c.id);
                    setIsOpen(false);
                    setSearchTerm('');
                  }}
                >
                  <div className="flex flex-col">
                    <span className="text-[11px] font-black text-gray-900 uppercase tracking-tight group-hover:text-blue-600 transition-colors">
                      {c.displayName || `${c.firstName} ${c.lastName}`}
                    </span>
                    <span className="text-[8px] font-black text-gray-400 uppercase tracking-[0.1em]">
                      {c.type.replace('_', ' ')}
                    </span>
                  </div>
                  {hasSensitiveAccess && (
                    <div className="flex gap-0.5">
                      {[1, 2, 3, 4, 5].map(star => (
                        <Star key={star} size={8} className={star <= (c.rating || 0) ? 'fill-amber-400 text-amber-400' : 'text-gray-200'} />
                      ))}
                    </div>
                  )}
                </button>
              ))
            ) : (
              <div className="p-8 text-center text-[10px] font-black text-gray-300 uppercase tracking-widest">
                No matching crew found
              </div>
            )}
          </div>
          {!searchTerm && filteredCrew.length > 5 && (
            <div className="p-3 bg-gray-50 text-center border-t border-gray-50">
              <span className="text-[8px] font-black text-gray-400 uppercase tracking-widest">
                Showing top 5 — search to see more ({filteredCrew.length} total)
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const AutocompleteInput: React.FC<{
  label: string; placeholder: string; suggestions: string[]; onSelect: (val: string) => void; 
  icon: React.ReactNode; value: string; onChange: (val: string) => void;
}> = ({ label, placeholder, suggestions, onSelect, icon, value, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const filtered = (suggestions || []).filter(s => 
    typeof s === 'string' && 
    s.toLowerCase().includes((value || '').toLowerCase()) && 
    (value || '').length > 0
  );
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
        <div className="absolute z-[100] left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-xl max-h-40 overflow-y-auto py-1">
          {filtered.map((s, i) => (<button key={i} type="button" className="w-full text-left px-4 py-2 text-xs hover:bg-blue-50 font-bold text-gray-700" onClick={() => { onSelect(s); setIsOpen(false); }}>{s}</button>))}
        </div>
      )}
    </div>
  );
};

const getEmbedUrl = (url: string) => {
  if (!url) return null;
  if (url.includes('youtube.com/watch?v=')) return url.replace('watch?v=', 'embed/');
  if (url.includes('youtu.be/')) return url.replace('youtu.be/', 'youtube.com/embed/');
  if (url.includes('vimeo.com/')) {
    const vimeoId = url.split('/').pop();
    return `https://player.vimeo.com/video/${vimeoId}`;
  }
  // Spotify
  if (url.includes('spotify.com/')) {
    return url.replace('spotify.com/', 'spotify.com/embed/');
  }
  // Twitch
  if (url.includes('twitch.tv/')) {
    const channel = url.split('/').pop();
    return `https://player.twitch.tv/?channel=${channel}&parent=${window.location.hostname}`;
  }
  return null;
};

const ProjectDashboard: React.FC = () => {
  const { user, token } = useAuth();
  const hasSensitiveAccess = user?.roles?.some(r => ['admin', 'accountant', 'producer', 'external producer'].includes(r.toLowerCase()));
  const [projects, setProjects] = useState<Project[]>([]);
  const [allCrew, setAllCrew] = useState<any[]>([]);
  const [allCompanies, setAllCompanies] = useState<any[]>([]);
  const [projectFiles, setProjectFiles] = useState<any[]>([]);
  const [currentPath, setCurrentPath] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [activeTab, setActiveTab] = useState<ProjectTab>('info');
  const [viewMode, setViewMode] = useState<'tile' | 'list'>('tile');
  const [sortBy] = useState<'name' | 'date' | 'status'>('date');
  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [filterTag, setFilterTag] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [needsSuggestions, setNeedsSuggestions] = useState<{ names: string[], categories: string[], subCategories: string[] }>({ names: [], categories: [], subCategories: [] });
  const [globalPhases, setGlobalPhases] = useState<string[]>([]);
  const [isAddingNeed, setIsAddingNeed] = useState(false);
  const [needsViewMode, setNeedsViewMode] = useState<'list' | 'gantt'>('list');
  const [editingNeedId, setEditingNeedId] = useState<number | null>(null);
  const [editingNeed, setEditingNeed] = useState<Partial<ProjectNeed>>({});
  const [newNeed, setNewNeed] = useState({ name: '', quantity: 1, category: '', subCategory: '', location: '', fromDate: '', untilDate: '' });
  const [newCustomPhase, setNewCustomPhase] = useState<string | null>(null);
  const [isAddingDebrief, setIsAddingDebrief] = useState(false);
  const [editingDebriefId, setEditingDebriefId] = useState<number | null>(null);
  const [tempEditingDebrief, setTempEditingDebrief] = useState<Partial<ProjectDebrief>>({});
  const [newDebrief, setNewDebrief] = useState({ content: '', category: 'general', sentiment: 'neutral', important: false });

  const [isAddingLink, setIsAddingLink] = useState(false);
  const [editingLinkId, setEditingLinkId] = useState<number | null>(null);
  const [tempEditingLink, setTempEditingLink] = useState<Partial<ProjectLink>>({});
  const [newLink, setNewLink] = useState({ url: '', title: '', sticky: false });
  const [expandedLinkIds, setExpandedLinkIds] = useState<number[]>([]);
  const [editingBookingId, setEditingBookingId] = useState<number | null>(null);
  const [editingBookingData, setEditingBookingData] = useState<any>({});
  const [editingPositionId, setEditingPositionId] = useState<number | null>(null);
  const [editingPositionData, setEditingPositionData] = useState<any>({});

  const handleAddLink = async (e: React.FormEvent) => {
    e.preventDefault(); if (!selectedProject || !newLink.url) return;
    try {
      await axios.post(`${API_URL}/api/projects/${selectedProject.id}/links`, newLink);
      setIsAddingLink(false); setNewLink({ url: '', title: '', sticky: false });
      handleViewDetails(selectedProject.id, true);
    } catch (error) { alert('Failed to add link.'); }
  };

  const handleUpdateLink = async (id: number, data: any, closeMode = true) => {
    try {
      await axios.put(`${API_URL}/api/links/${id}`, data);
      if (closeMode) {
        setEditingLinkId(null);
        setTempEditingLink({});
      }
      if (selectedProject) handleViewDetails(selectedProject.id, true);
    } catch (error) { alert('Update failed'); }
  };

  const handleDeleteLink = async (id: number) => {
    if (!window.confirm('Delete this link?')) return;
    try {
      await axios.delete(`${API_URL}/api/links/${id}`);
      if (selectedProject) handleViewDetails(selectedProject.id, true);
    } catch (error) { alert('Delete failed'); }
  };

  // --- Financial Handlers ---
  const [isAddingBudgetLine, setIsAddingBudgetLine] = useState(false);
  const [editingBudgetLineId, setEditingBudgetLineId] = useState<number | null>(null);
  const [newBudgetLine, setNewBudgetLine] = useState({ name: '', category: 'General', estimatedCost: '', workCost: '', isHidden: false });

  const [isAddingExpense, setIsAddingExpense] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState<number | null>(null);
  const [newExpense, setNewExpense] = useState({ vendor: '', description: '', amount: '', date: new Date().toISOString().split('T')[0], budgetLineId: '' });

  const handleAddBudgetLine = async (e: React.FormEvent) => {
    e.preventDefault(); if (!selectedProject || !newBudgetLine.name) return;
    try {
      await axios.post(`${API_URL}/api/projects/${selectedProject.id}/budget-lines`, newBudgetLine);
      setIsAddingBudgetLine(false);
      setNewBudgetLine({ name: '', category: 'General', estimatedCost: '', workCost: '', isHidden: false });
      if (selectedProject) handleViewDetails(selectedProject.id, true);
    } catch (error) { alert('Failed to add budget line'); }
  };

  const handleUpdateBudgetLine = async (id: number, data: any) => {
    try {
      await axios.put(`${API_URL}/api/budget-lines/${id}`, data);
      setEditingBudgetLineId(null);
      if (selectedProject) handleViewDetails(selectedProject.id, true);
    } catch (error) { alert('Update failed'); }
  };

  const handleDeleteBudgetLine = async (id: number) => {
    if (!window.confirm('Delete this budget line? This will unlink associated expenses.')) return;
    try {
      await axios.delete(`${API_URL}/api/budget-lines/${id}`);
      if (selectedProject) handleViewDetails(selectedProject.id, true);
    } catch (error) { alert('Delete failed'); }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault(); if (!selectedProject || !newExpense.vendor || !newExpense.amount) return;
    try {
      if (editingExpenseId) {
        await axios.put(`${API_URL}/api/expenses/${editingExpenseId}`, newExpense);
      } else {
        await axios.post(`${API_URL}/api/projects/${selectedProject.id}/expenses`, newExpense);
      }
      setIsAddingExpense(false);
      setEditingExpenseId(null);
      setNewExpense({ vendor: '', description: '', amount: '', date: new Date().toISOString().split('T')[0], budgetLineId: '' });
      if (selectedProject) handleViewDetails(selectedProject.id, true);
    } catch (error) { alert('Failed to save expense'); }
  };

  const handleDeleteExpense = async (id: number) => {
    if (!window.confirm('Delete this expense?')) return;
    try {
      await axios.delete(`${API_URL}/api/expenses/${id}`);
      if (selectedProject) handleViewDetails(selectedProject.id, true);
    } catch (error) { alert('Delete failed'); }
  };

  const [isExporting, setIsExporting] = useState(false);
  const [isExportDropdownOpen, setIsExportDropdownOpen] = useState(false);

  const handleExportNeeds = async (type: 'PDF' | 'CSV') => {
    if (!selectedProject) return;
    setIsExporting(true);
    setIsExportDropdownOpen(false);
    try {
      await axios.post(`${API_URL}/api/projects/${selectedProject.id}/exports`, { type });
      if (selectedProject) handleViewDetails(selectedProject.id, true);
    } catch (error) {
      alert('Export failed');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadExport = async (id: number, filename: string) => {
    try {
      const response = await axios.get(`${API_URL}/api/exports/${id}/download`, {
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      alert('Download failed');
    }
  };

  const handleDeleteExport = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this export? The file will be permanently removed.')) return;
    try {
      await axios.delete(`${API_URL}/api/exports/${id}`);
      if (selectedProject) handleViewDetails(selectedProject.id, true);
    } catch (error) {
      alert('Delete failed');
    }
  };

  const initialFormState = { 
    name: '', description: '', status: 'Lead', location: '', startDate: '', endDate: '', 
    tags: [] as string[], projectDates: [] as ProjectDate[], 
    clientId: '' as string | number
  };

  const handleAddDebrief = async (e: React.FormEvent) => {
    e.preventDefault(); if (!selectedProject || !newDebrief.content) return;
    try {
      await axios.post(`${API_URL}/api/projects/${selectedProject.id}/debriefs`, newDebrief);
      setIsAddingDebrief(false); setNewDebrief({ content: '', category: 'general', sentiment: 'neutral', important: false });
      handleViewDetails(selectedProject.id, true);
    } catch (error) { alert('Failed.'); }
  };

  const handleUpdateDebrief = async (id: number, data: any, closeMode = true) => {
    try {
      await axios.put(`${API_URL}/api/debriefs/${id}`, data);
      if (closeMode) {
        setEditingDebriefId(null);
        setTempEditingDebrief({});
      }
      if (selectedProject) handleViewDetails(selectedProject.id, true);
    } catch (error) { alert('Update failed'); }
  };

  const handleDeleteDebrief = async (id: number) => {
    if (!window.confirm('Delete debrief entry?')) return;
    try {
      await axios.delete(`${API_URL}/api/debriefs/${id}`);
      if (selectedProject) handleViewDetails(selectedProject.id, true);
    } catch (error) { alert('Delete failed'); }
  };
  const [formData, setFormData] = useState(initialFormState);
  const [newTag, setNewTag] = useState('');
  const STATUS_OPTIONS = ['All', 'Lead', 'Planning', 'In Progress', 'Completed', 'On Hold'];
  const BOOKING_STATUS_OPTIONS = [
    'PROPOSED', 'AVAILABILITY_REQUESTED', 'PENCILED', 'CONFIRMED', 'DECLINED', 'CANCELLED_BY_CREW', 'CANCELLED_BY_PRODUCER'
  ];

  const [isAddingPosition, setIsAddingPosition] = useState(false);
  const [newPositionData, setNewPositionData] = useState({ role: '', quantity: 1, startDate: '', endDate: '', budgetLineId: '' });
  const [globalSkills, setGlobalSkills] = useState<string[]>([]);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API_URL}/api/projects`, { params: { search: searchTerm, status: filterStatus, tag: filterTag, archived: showArchived } });
      setProjects(response.data);
    } catch (error) { console.error(error); } finally { setLoading(false); }
  }, [searchTerm, filterStatus, filterTag, showArchived]);

  const fetchSuggestions = async () => {
    try { 
      const [needsRes, skillsRes] = await Promise.all([
        axios.get(`${API_URL}/api/settings/needs/suggestions`),
        axios.get(`${API_URL}/api/settings/skills`)
      ]);
      const mappedNeeds = {
        names: needsRes.data.names || [],
        categories: (needsRes.data.categories || []).map((c: any) => typeof c === 'string' ? c : c.name),
        subCategories: (needsRes.data.subCategories || []).map((s: any) => typeof s === 'string' ? s : s.name)
      };
      setNeedsSuggestions(mappedNeeds); 
      setGlobalSkills(skillsRes.data.map((s: any) => s.name));
    } catch (error) { console.error(error); }
  };

  const fetchPhases = async () => {
    try { const res = await axios.get(`${API_URL}/api/settings/phases`); setGlobalPhases(res.data); } catch (error) { console.error(error); }
  };

  const fetchProjectFiles = useCallback(async (projectId: number, subPath: string = '') => {
    try {
      const res = await axios.get(`${API_URL}/api/projects/${projectId}/documents`, {
        params: { subPath }
      });
      setProjectFiles(res.data);
    } catch (error) { console.error('Error fetching project files:', error); }
  }, []);

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => { fetchProjects(); }, 300);
    return () => clearTimeout(delayDebounceFn);
  }, [searchTerm, filterStatus, filterTag, showArchived, fetchProjects]);

  useEffect(() => {
    if (isDetailsOpen && selectedProject && activeTab === 'files') {
      fetchProjectFiles(selectedProject.id, currentPath);
    }
  }, [activeTab, isDetailsOpen, selectedProject, fetchProjectFiles, currentPath]);

  useEffect(() => {
    if (!isDetailsOpen) setCurrentPath('');
  }, [isDetailsOpen]);

  useEffect(() => {
    const fetchInit = async () => {
      try { 
        const [crewRes, compRes] = await Promise.all([
          axios.get(`${API_URL}/api/crew`),
          axios.get(`${API_URL}/api/companies`)
        ]);
        setAllCrew(crewRes.data);
        setAllCompanies(compRes.data);
      } catch (error) { console.error(error); }
      fetchSuggestions();
      fetchPhases();
    };
    fetchInit();
  }, []);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await axios.post(`${API_URL}/api/projects`, formData);
      setIsModalOpen(false); setFormData(initialFormState); fetchProjects();
    } catch (error: any) { alert("Failed to create project"); }
  };

  const handleUpdateProject = async (e: React.FormEvent) => {
    e.preventDefault(); if (!selectedProject) return;
    try {
      await axios.put(`${API_URL}/api/projects/${selectedProject.id}`, formData);
      setIsEditMode(false); handleViewDetails(selectedProject.id, true); fetchProjects();
    } catch (error) { alert('Failed.'); }
  };

  const toggleArchiveProject = async (project: Project) => {
    try {
      await axios.put(`${API_URL}/api/projects/${project.id}`, { archived: !project.archived });
      fetchProjects(); if (isDetailsOpen) setIsDetailsOpen(false);
    } catch (error) { alert('Failed.'); }
  };

  const handleViewDetails = async (id: number, keepTab = false) => {
    try {
      const response = await axios.get(`${API_URL}/api/projects/${id}`);
      const project = response.data; 
      if (!project) return;
      
      // Ensure all required fields are present to prevent crashes in render
      const safeProject = {
        ...project,
        tags: project.tags || [],
        projectDates: project.projectDates || [],
        positions: project.positions || [],
        links: project.links || [],
        needs: project.needs || [],
        debriefs: project.debriefs || [],
        exports: project.exports || [],
        budgetLines: project.budgetLines || [],
        expenses: project.expenses || [],
        assets: project.assets || []
      };

      setSelectedProject(safeProject);
      setFormData({
        name: safeProject.name, description: safeProject.description || '', status: safeProject.status, location: safeProject.location || '',
        startDate: safeProject.startDate ? safeProject.startDate.split('T')[0] : '',
        endDate: safeProject.endDate ? safeProject.endDate.split('T')[0] : '',
        tags: safeProject.tags,
        clientId: safeProject.clientId || '',
        projectDates: safeProject.projectDates.map((pd: any) => ({ 
          id: pd.id, 
          label: pd.label || 'Date Entry', 
          startDate: pd.startDate ? pd.startDate.split('T')[0] : '', 
          endDate: pd.endDate ? pd.endDate.split('T')[0] : '' 
        }))
      });
      setIsDetailsOpen(true); setIsEditMode(false);
      if (!keepTab) setActiveTab('info');
    } catch (error) { console.error('VIEW DETAILS ERROR:', error); alert('Failed to load project details.'); }
  };
  const handleAddNeed = async (e: React.FormEvent) => {
    e.preventDefault(); if (!selectedProject) return;
    if (!newNeed.name) {
      alert("Please enter a requirement name (e.g. Table).");
      return;
    }
    if (!newNeed.category) {
      alert("Please assign a category (e.g. Catering).");
      return;
    }
    if (newNeed.fromDate && newNeed.untilDate && newNeed.fromDate > newNeed.untilDate) {
      alert("Until date cannot be before From date.");
      return;
    }
    try {
      await axios.post(`${API_URL}/api/projects/${selectedProject.id}/needs`, newNeed);
      setIsAddingNeed(false); setNewNeed({ name: '', quantity: 1, category: '', subCategory: '', location: '', fromDate: '', untilDate: '' });
      handleViewDetails(selectedProject.id, true); fetchSuggestions();
    } catch (error) { alert('Failed.'); }
  };

  const handleUpdateNeed = async (id: number, data: any) => {
    if (data.fromDate && data.untilDate && data.fromDate > data.untilDate) {
      alert("Until date cannot be before From date");
      return;
    }
    try {
      await axios.put(`${API_URL}/api/needs/${id}`, data);
      setEditingNeedId(null);
      if (selectedProject) handleViewDetails(selectedProject.id, true);
    } catch (error) { alert('Update failed'); }
  };

  const handleAdjustNeedDate = async (need: ProjectNeed, field: 'fromDate' | 'untilDate', days: number) => {
    const currentStr = (need as any)[field];
    let current: Date;
    if (currentStr) {
      const [y, m, d] = currentStr.split('T')[0].split('-').map(Number);
      current = new Date(y, m - 1, d);
    } else {
      current = new Date();
    }
    current.setDate(current.getDate() + days);
    
    const newDateStr = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}-${String(current.getDate()).padStart(2, '0')}`;
    
    const otherField = field === 'fromDate' ? 'untilDate' : 'fromDate';
    const otherValue = (need as any)[otherField];

    if (otherValue) {
      const otherDate = otherValue.split('T')[0];
      if (field === 'fromDate' && newDateStr > otherDate) {
        alert("From date cannot be after Until date");
        return;
      }
      if (field === 'untilDate' && newDateStr < otherDate) {
        alert("Until date cannot be before From date");
        return;
      }
    }

    try {
      await axios.put(`${API_URL}/api/needs/${need.id}`, { 
        [field]: newDateStr,
        [otherField]: otherValue ? otherValue.split('T')[0] : null 
      });
      if (selectedProject) handleViewDetails(selectedProject.id, true);
    } catch (error) { alert('Failed.'); }
  };

  const handleDeleteNeed = async (id: number) => {
    if (!window.confirm('Delete?')) return;
    try { await axios.delete(`${API_URL}/api/needs/${id}`); if (selectedProject) handleViewDetails(selectedProject.id, true); } catch (error) { alert('Failed.'); }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement> | null, droppedFile?: File) => {
    if (!selectedProject) return;
    const file = droppedFile || (e?.target.files ? e.target.files[0] : null);
    if (!file) return;

    const uploadFormData = new FormData();
    uploadFormData.append('file', file);
    uploadFormData.append('subPath', currentPath);
    setUploading(true);
    try {
      await axios.post(`${API_URL}/api/projects/${selectedProject.id}/documents`, uploadFormData, { headers: { 'Content-Type': 'multipart/form-data' } });
      fetchProjectFiles(selectedProject.id, currentPath);
    } catch (error: any) { alert("Upload failed"); } finally { setUploading(false); }
  };

  const handleUpdateBooking = async (bookingId: number, data: any) => {
    try { 
      const sanitizedData = {
        ...data,
        customRate: typeof data.customRate === 'string' ? parseFloat(data.customRate.replace(',', '.')) : data.customRate,
        totalKm: typeof data.totalKm === 'string' ? parseFloat(data.totalKm.replace(',', '.')) : data.totalKm,
        mileageExpenses: typeof data.mileageExpenses === 'string' ? (data.mileageExpenses === '' ? null : parseFloat(data.mileageExpenses.replace(',', '.'))) : data.mileageExpenses,
        mealExpenses: typeof data.mealExpenses === 'string' ? parseFloat(data.mealExpenses.replace(',', '.')) : data.mealExpenses,
        otherExpenses: typeof data.otherExpenses === 'string' ? parseFloat(data.otherExpenses.replace(',', '.')) : data.otherExpenses,
      };
      await axios.patch(`${API_URL}/api/bookings/${bookingId}`, sanitizedData); 
      setEditingBookingId(null);
      if (selectedProject) handleViewDetails(selectedProject.id, true); 
    } catch (error) { console.error(error); }
  };

  const handleUpdatePosition = async (positionId: number, data: any) => {
    try {
      await axios.patch(`${API_URL}/api/positions/${positionId}`, data);
      setEditingPositionId(null);
      if (selectedProject) handleViewDetails(selectedProject.id, true);
    } catch (error) { console.error(error); }
  };

  const handleDeletePosition = async (id: number) => {
    if (!window.confirm('Delete this position and all its bookings?')) return;
    try {
      await axios.delete(`${API_URL}/api/positions/${id}`);
      if (selectedProject) handleViewDetails(selectedProject.id, true);
    } catch (error) { console.error(error); }
  };

  const handleAllocateCrew = async (positionId: number, crewMemberId: number) => {
    try { await axios.post(`${API_URL}/api/positions/${positionId}/book`, { crewMemberId, status: 'PROPOSED' }); if (selectedProject) handleViewDetails(selectedProject.id, true); } catch (error) { console.error(error); }
  };
  const handleAddPosition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !newPositionData.role) return;
    try {
      await axios.post(`${API_URL}/api/projects/${selectedProject.id}/positions`, newPositionData);
      setIsAddingPosition(false);
      setNewPositionData({ role: '', quantity: 1, startDate: '', endDate: '', budgetLineId: '' } as any);
      handleViewDetails(selectedProject.id, true);
    } catch (error) { alert('Failed to add position.'); }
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

  const getProjectTimelineInsights = (project: Project) => {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];

    let currentPhase = null;
    const milestones: { label: string, date: string }[] = [];

    (project.projectDates || []).forEach(pd => {
      const start = pd.startDate?.split('T')[0];
      const end = pd.endDate?.split('T')[0];

      if (start && end && todayStr >= start && todayStr <= end) {
        currentPhase = pd.label;
      }

      const lowerLabel = (pd.label || '').toLowerCase();
      if (['show', 'production', 'deadline'].includes(lowerLabel) && pd.startDate) {
        milestones.push({
          label: pd.label,
          date: new Date(pd.startDate).toLocaleDateString(undefined, { day: '2-digit', month: 'short' })
        });
      }
    });

    return { currentPhase, milestones };
  };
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
            <div className="flex border-b border-gray-100 bg-white sticky top-0 z-20 overflow-x-auto no-scrollbar px-2 sm:px-4 shrink-0 shadow-sm">
              {[ 
                { id: 'info', label: 'Overview', icon: <FileText size={18} /> }, 
                { id: 'schedule', label: 'Schedule', icon: <Calendar size={18} /> },
                { id: 'debrief', label: 'Debrief', icon: <MessageSquare size={18} /> },
                { id: 'crew', label: 'Crewing', icon: <UsersIcon size={18} /> },
                { id: 'files', label: 'Documents', icon: <Cloud size={18} /> },
                { id: 'links', label: 'Links', icon: <ExternalLink size={18} /> },
                { id: 'needs', label: 'Needs', icon: <ShoppingBag size={18} /> },
                { id: 'assets', label: 'Assets', icon: <Package size={18} /> },
                hasSensitiveAccess ? { id: 'financials', label: 'Financials', icon: <DollarSign size={18} /> } : null
                ].filter(Boolean).map(tab => (

                <button 
                  key={(tab as any).id} 
                  onClick={() => { setActiveTab((tab as any).id as ProjectTab); setIsEditMode(false); }} 
                  className={`flex items-center gap-2 sm:gap-3 px-4 sm:px-6 py-4 sm:py-6 text-[9px] sm:text-[10px] font-black uppercase tracking-[0.2em] transition-all border-b-4 whitespace-nowrap ${activeTab === (tab as any).id ? 'border-blue-600 text-blue-600 bg-blue-50/20' : 'border-transparent text-gray-400 hover:text-gray-700 hover:bg-gray-50'}`}
                >
                  {(tab as any).icon}
                  <span className="">{(tab as any).label}</span>
                </button>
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
                      
                      <div className="pt-6 border-t border-gray-200 space-y-6">
                        <div>
                          <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3 flex items-center gap-2"><Building2 size={12} /> Commercial Details</h4>
                          {isEditMode ? (
                            <div className="space-y-4">
                              <select 
                                className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm bg-white shadow-sm outline-none focus:ring-2 focus:ring-blue-500 font-bold uppercase"
                                value={formData.clientId}
                                onChange={(e) => setFormData({...formData, clientId: e.target.value})}
                              >
                                <option value="">No Client Linked</option>
                                {(allCompanies || []).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                              </select>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
                                <span className="text-[8px] font-black text-gray-400 uppercase block mb-1">Client Entity</span>
                                <span className="text-xs font-black text-gray-800 uppercase">{selectedProject.client?.name || '—'}</span>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="pt-6 border-t border-gray-100">
                          <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Operational Status</h4>
                          {isEditMode ? <select className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm bg-white shadow-sm outline-none focus:ring-2 focus:ring-blue-500 font-bold uppercase" value={formData.status} onChange={(e) => setFormData({...formData, status: e.target.value})}>{STATUS_OPTIONS.slice(1).map(opt => <option key={opt} value={opt}>{opt}</option>)}</select> : <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-[0.2em] shadow-sm border ${selectedProject.status === 'Lead' ? 'bg-purple-100 text-purple-700' : selectedProject.status === 'In Progress' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}`}>{selectedProject.status}</span>}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              {activeTab === 'needs' && (
                <div className="space-y-8 animate-in fade-in duration-300">
                  <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center bg-blue-50/30 p-8 rounded-[2rem] border border-blue-100/50 shadow-inner gap-6">
                    <div className="flex items-center gap-4"><div className="p-3 bg-blue-600 text-white rounded-2xl shadow-lg"><ShoppingBag size={24} /></div><div><h4 className="font-black text-blue-900 uppercase tracking-widest text-sm">PRODUCTION REQUIREMENTS</h4><p className="text-[10px] text-blue-700/60 font-black uppercase tracking-widest mt-1">LOGISTICS, INFRASTRUCTURE & SPECIAL NEEDS</p></div></div>
                    <div className="flex items-center gap-3">
                      <div className="flex bg-white/50 border border-blue-100 rounded-xl p-1 shadow-sm mr-4">
                        <button onClick={() => setNeedsViewMode('list')} className={`p-2 rounded-lg transition-all ${needsViewMode === 'list' ? 'bg-blue-600 text-white shadow-md' : 'text-blue-400 hover:text-blue-600'}`} title="List View"><ListIcon size={18} /></button>
                        <button onClick={() => setNeedsViewMode('gantt')} className={`p-2 rounded-lg transition-all ${needsViewMode === 'gantt' ? 'bg-blue-600 text-white shadow-md' : 'text-blue-400 hover:text-blue-600'}`} title="Timeline View"><ArrowUpDown size={18} className="rotate-90" /></button>
                      </div>
                      
                      <div className="relative">
                        <button 
                          onClick={() => setIsExportDropdownOpen(!isExportDropdownOpen)}
                          disabled={isExporting} 
                          className={`bg-gray-100 text-gray-700 px-6 py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-3 transition shadow-sm disabled:opacity-50 ${isExportDropdownOpen ? 'bg-gray-200' : 'hover:bg-gray-200'}`}
                        >
                          {isExporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />} 
                          Export
                        </button>
                        {isExportDropdownOpen && (
                          <>
                            <div className="fixed inset-0 z-[90]" onClick={() => setIsExportDropdownOpen(false)} />
                            <div className="absolute right-0 top-full mt-2 w-48 bg-white border border-gray-100 rounded-2xl shadow-2xl z-[100] overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                              <button onClick={() => handleExportNeeds('PDF')} className="w-full text-left px-6 py-4 text-[10px] font-black uppercase tracking-widest hover:bg-blue-50 text-gray-600 transition-colors flex items-center gap-3 border-b border-gray-50"><FileText size={14} className="text-red-500" /> Save as PDF</button>
                              <button onClick={() => handleExportNeeds('CSV')} className="w-full text-left px-6 py-4 text-[10px] font-black uppercase tracking-widest hover:bg-blue-50 text-gray-600 transition-colors flex items-center gap-3"><File size={14} className="text-green-500" /> Save as CSV</button>
                            </div>
                          </>
                        )}
                      </div>
                      <button onClick={() => { setNewNeed({ name: '', quantity: 1, category: '', subCategory: '', location: selectedProject.location || '', fromDate: selectedProject.startDate ? selectedProject.startDate.split('T')[0] : '', untilDate: selectedProject.endDate ? selectedProject.endDate.split('T')[0] : '' }); setIsAddingNeed(!isAddingNeed); }} className="bg-blue-600 text-white px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-3 hover:bg-blue-700 transition shadow-xl shadow-blue-100">{isAddingNeed ? <X size={16} /> : <Plus size={16} />} {isAddingNeed ? 'Cancel Entry' : 'Add Requirement'}</button>
                    </div>
                  </div>

                  {selectedProject.exports && selectedProject.exports.length > 0 && (
                    <div className="bg-gray-50/50 p-6 rounded-[2rem] border border-gray-100/50 shadow-inner">
                      <h5 className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-4 ml-2">Export History & Versions</h5>
                      <div className="flex flex-wrap gap-4">
                        {selectedProject.exports.map((exp) => (
                          <div key={exp.id} className="flex items-center gap-1 bg-white border border-gray-200 rounded-xl hover:border-blue-300 hover:shadow-md transition-all group pr-1">
                            <button 
                              onClick={() => handleDownloadExport(exp.id, exp.filename)}
                              className="px-4 py-3 flex items-center gap-3"
                            >
                              {exp.type === 'PDF' ? <FileText size={14} className="text-red-500" /> : <File size={14} className="text-green-500" />}
                              <div className="text-left">
                                <p className="text-[8px] font-black text-gray-900 uppercase tracking-tighter truncate max-w-[150px]">{exp.filename}</p>
                                <p className="text-[7px] font-bold text-gray-400 uppercase tracking-widest">Version {exp.version} • {new Date(exp.createdAt).toLocaleString()}</p>
                              </div>
                              <Download size={12} className="text-gray-300 group-hover:text-blue-500 transition-colors" />
                            </button>
                            <div className="w-px h-8 bg-gray-100" />
                            <button 
                              onClick={() => handleDeleteExport(exp.id)}
                              className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                              title="Delete Export"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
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
                        <div className="flex gap-4 lg:col-span-1">
                          <AutocompleteInput label="Category" placeholder="e.g. Catering" suggestions={needsSuggestions.categories} icon={<TagIcon size={12} />} value={newNeed.category} onChange={v => setNewNeed({...newNeed, category: v})} onSelect={v => setNewNeed({...newNeed, category: v})} />
                          <AutocompleteInput label="Sub-Category" placeholder="e.g. Cold" suggestions={needsSuggestions.subCategories} icon={<Filter size={12} />} value={newNeed.subCategory || ''} onChange={v => setNewNeed({...newNeed, subCategory: v})} onSelect={v => setNewNeed({...newNeed, subCategory: v})} />
                        </div>
                        <div className="space-y-1 relative flex-1">
                          <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-1.5"><MapPin size={12} /> Delivery Point</label>
                          <input className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500 font-bold shadow-sm" value={newNeed.location} onChange={e => setNewNeed({...newNeed, location: e.target.value})} />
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
                  {needsViewMode === 'list' ? (
                    <div className="space-y-12">
                      {Object.entries((selectedProject.needs || []).reduce((acc: any, need) => { 
                        const cat = need.category || 'General'; 
                        const sub = need.subCategory || '';
                        if (!acc[cat]) acc[cat] = {}; 
                        if (!acc[cat][sub]) acc[cat][sub] = [];
                        acc[cat][sub].push(need); 
                        return acc; 
                      }, {}))
                      .sort(([a], [b]) => a.localeCompare(b))
                      .map(([category, subGroups]: [string, any]) => (
                      <div key={category} className="space-y-6">
                        <h5 className="flex items-center gap-3 text-xs font-black text-blue-900 tracking-[0.3em] border-l-4 border-blue-600 pl-4 ml-2 bg-blue-50/50 py-2 rounded-r-xl">{category}</h5>
                        <div className="space-y-8 ml-6 border-l border-gray-100 pl-6">
                          {Object.entries(subGroups)
                            .sort(([a], [b]) => {
                              if (a === '') return -1;
                              if (b === '') return 1;
                              return a.localeCompare(b);
                            })
                            .map(([subCategory, needs]: [string, any]) => (
                              <div key={subCategory} className="space-y-4">
                                {subCategory !== '' && <h6 className="text-[10px] font-black text-gray-400 tracking-[0.2em] flex items-center gap-2"><Filter size={10} /> {subCategory}</h6>}
                                <div className="grid grid-cols-1 gap-3">
                                  {needs.map((need: ProjectNeed) => (
                                    <div key={need.id} className={`flex flex-col lg:flex-row lg:items-center justify-between p-6 bg-white border rounded-3xl shadow-sm hover:shadow-md transition group ${editingNeedId === need.id ? 'border-blue-400 ring-2 ring-blue-50' : 'border-gray-100'}`}>
                                      {editingNeedId === need.id ? (
                                        <div className="flex-1 space-y-4 animate-in fade-in duration-300">
                                          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                                            <div className="md:col-span-1 shrink-0">
                                              <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest block mb-1 ml-1">QTY</label>
                                              <input type="number" className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-bold" value={editingNeed.quantity} onChange={e => setEditingNeed({...editingNeed, quantity: parseInt(e.target.value)})} />
                                            </div>
                                            <div className="md:col-span-3">
                                              <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest block mb-1 ml-1">NAME</label>
                                              <input className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-bold" value={editingNeed.name} onChange={e => setEditingNeed({...editingNeed, name: e.target.value})} />
                                            </div>
                                            <div className="md:col-span-2">
                                              <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest block mb-1 ml-1">CATEGORY</label>
                                              <input className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-bold" value={editingNeed.category} onChange={e => setEditingNeed({...editingNeed, category: e.target.value})} />
                                            </div>
                                            <div className="md:col-span-2">
                                              <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest block mb-1 ml-1">SUB-CATEGORY</label>
                                              <input className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-bold" value={editingNeed.subCategory || ''} onChange={e => setEditingNeed({...editingNeed, subCategory: e.target.value})} />
                                            </div>
                                            <div className="md:col-span-4">
                                              <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest block mb-1 ml-1">DELIVERY POINT</label>
                                              <input className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-bold" value={editingNeed.location || ''} onChange={e => setEditingNeed({...editingNeed, location: e.target.value})} />
                                            </div>
                                          </div>
                                          <div className="flex flex-col md:flex-row justify-between items-end gap-4 border-t border-gray-50 pt-4">
                                            <div className="flex-1 grid grid-cols-2 gap-4 max-w-sm">
                                              <div>
                                                <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest block mb-1 ml-1">FROM DATE</label>
                                                <input type="date" className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-bold" value={editingNeed.fromDate ? editingNeed.fromDate.split('T')[0] : ''} onChange={e => setEditingNeed({...editingNeed, fromDate: e.target.value})} />
                                              </div>
                                              <div>
                                                <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest block mb-1 ml-1">UNTIL DATE</label>
                                                <input type="date" className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-bold" value={editingNeed.untilDate ? editingNeed.untilDate.split('T')[0] : ''} onChange={e => setEditingNeed({...editingNeed, untilDate: e.target.value})} />
                                              </div>
                                            </div>
                                            <div className="flex gap-2">
                                              <button type="button" onClick={() => setEditingNeedId(null)} className="px-6 py-2 text-[10px] font-black text-gray-400 uppercase tracking-widest hover:text-gray-600 transition">Cancel</button>
                                              <button type="button" onClick={() => handleUpdateNeed(need.id, editingNeed)} className="px-8 py-2 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-blue-100 hover:bg-blue-700 transition">Apply Changes</button>
                                            </div>
                                          </div>
                                        </div>
                                      ) : (
                                        <>
                                          <div className="flex items-center gap-6 flex-1 min-w-0">
                                            <div className="p-3 bg-gray-50 text-gray-400 rounded-2xl group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors flex items-center justify-center min-w-[3.5rem]">
                                              {need.quantity > 1 ? <span className="text-lg font-black">{need.quantity}</span> : <ShoppingBag size={20} />}
                                            </div>
                                            <div className="min-w-0">
                                              <div className="text-sm font-black text-gray-900 tracking-tight truncate">{need.name} {need.quantity > 1 && <span className="text-gray-400 font-bold ml-1">x{need.quantity}</span>}</div>
                                              <div className="flex items-center gap-3 text-[10px] text-gray-400 font-bold mt-1 tracking-tighter"><MapPin size={10} className="text-red-300" /> {need.location || 'Location TBD'}</div>
                                            </div>
                                          </div>                                            <div className="flex flex-wrap items-center gap-4 mt-4 lg:mt-0 lg:ml-6 shrink-0">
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
                                              <div className="flex items-center gap-1 ml-2">
                                                <button onClick={() => { setEditingNeedId(need.id); setEditingNeed(need); }} className="p-2 text-gray-300 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition"><Edit3 size={18} /></button>
                                                <button onClick={() => handleDeleteNeed(need.id)} className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition"><Trash2 size={18} /></button>
                                              </div>
                                            </div>
                                          </>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              ))}
                          </div>
                        </div>
                      ))}
                      {selectedProject.needs.length === 0 && !isAddingNeed && <div className="p-32 text-center bg-gray-50/30 rounded-[3rem] border-4 border-dashed border-gray-100"><ShoppingBag size={48} className="mx-auto mb-4 text-gray-200 opacity-20" /><h5 className="font-black text-gray-300 uppercase tracking-[0.3em] text-xs">No project requirements defined yet</h5><button onClick={() => setIsAddingNeed(true)} className="mt-6 text-blue-600 text-[10px] font-black uppercase tracking-widest hover:underline">+ ADD FIRST REQUIREMENT</button></div>}
                    </div>
                  ) : (
                    <div className="bg-gray-50/50 p-6 sm:p-10 rounded-[2.5rem] border border-gray-100 overflow-x-auto shadow-inner min-h-[500px]">
                      <div className="min-w-[800px] space-y-8">
                        {(() => {
                          const projStart = selectedProject.startDate ? new Date(selectedProject.startDate) : new Date();
                          const projEnd = selectedProject.endDate ? new Date(selectedProject.endDate) : new Date(projStart);
                          if (projEnd < projStart) projEnd.setTime(projStart.getTime());
                          
                          const dayDiff = Math.ceil((projEnd.getTime() - projStart.getTime()) / (1000 * 60 * 60 * 24));
                          const totalDays = Math.max(14, dayDiff + 6); // At least 14 days, or project length + padding
                          const timelineStart = new Date(projStart);
                          timelineStart.setDate(timelineStart.getDate() - 3); // 3 day padding at start

                          return (
                            <>
                              <div className="flex gap-4 mb-4">
                                <div className="w-48 shrink-0" />
                                <div className="flex-1 flex border-b border-gray-200 pb-2">
                                  {Array.from({ length: totalDays }).map((_, i) => {
                                    const d = new Date(timelineStart); d.setDate(d.getDate() + i);
                                    return (
                                      <div key={i} className="flex-1 text-center border-r border-gray-100 last:border-none min-w-[30px]">
                                        <div className="text-[7px] font-black text-gray-400 uppercase tracking-tighter">{d.toLocaleDateString(undefined, { weekday: 'narrow' })}</div>
                                        <div className="text-[9px] font-black text-gray-900">{d.getDate()}</div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                              {Object.entries((selectedProject.needs || []).reduce((acc: any, need) => {
                                const cat = need.category || 'General';
                                if (!acc[cat]) acc[cat] = [];
                                acc[cat].push(need);
                                return acc;
                              }, {})).map(([cat, needs]: [string, any]) => (
                                <div key={cat} className="space-y-4">
                                  <div className="flex items-center gap-3 text-[9px] font-black text-blue-600 tracking-widest border-b border-blue-100/50 pb-2">{cat}</div>
                                  {needs.map((need: ProjectNeed) => {
                                    const start = need.fromDate ? new Date(need.fromDate) : null;
                                    const end = need.untilDate ? new Date(need.untilDate) : start;
                                    if (!start) return null;
                                    
                                    const diffStart = (start.getTime() - timelineStart.getTime()) / (1000 * 60 * 60 * 24);
                                    const diffEnd = end ? ((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1 : 1;
                                    
                                    const leftPos = (diffStart / totalDays) * 100;
                                    const widthPos = (diffEnd / totalDays) * 100;

                                    if (leftPos + widthPos < 0 || leftPos > 100) return null;

                                    return (
                                      <div key={need.id} className="flex gap-4 items-center">
                                        <div className="w-48 shrink-0 truncate text-[10px] font-black text-gray-700 tracking-tight">{need.name}</div>
                                        <div className="flex-1 h-8 bg-white/30 rounded-lg relative flex items-center shadow-inner overflow-hidden border border-gray-50">
                                          <div className="absolute h-6 bg-blue-600/80 rounded-md shadow-lg border border-blue-400/30 flex items-center px-3 transition-all" style={{ left: `${Math.max(0, leftPos)}%`, width: `${Math.min(100 - Math.max(0, leftPos), widthPos)}%` }}>
                                            <span className="text-[8px] font-black text-white truncate">{need.quantity > 1 ? `${need.quantity}x ` : ''}{need.name}</span>
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              ))}
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  )}
                </div>
              )}
              {activeTab === 'assets' && (
                <div className="space-y-6 animate-in fade-in duration-300">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-black text-gray-900 uppercase tracking-tighter">Assigned Assets</h3>
                  </div>
                  
                  <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 overflow-hidden">
                    <div className="p-4 bg-gray-50/50 border-b border-gray-100 flex items-center justify-between">
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                        Total Items: {selectedProject?.assets?.length || 0}
                      </p>
                    </div>
                    
                    {(!selectedProject?.assets || selectedProject.assets.length === 0) ? (
                      <div className="p-12 text-center text-gray-400 font-medium">
                        No assets checked out to this project.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-white border-b border-gray-100">
                              <th className="p-4 text-[10px] font-black text-gray-400 uppercase tracking-widest w-1/3">Item / Case</th>
                              <th className="p-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Barcode</th>
                              <th className="p-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Status</th>
                              <th className="p-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Contents</th>
                            </tr>
                          </thead>
                          <tbody>
                            {selectedProject.assets.map((asset: any) => (
                              <tr key={asset.id} className="border-b border-gray-100 hover:bg-gray-50/50">
                                <td className="p-4">
                                  <div className="flex items-center gap-3">
                                    <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-blue-50 text-blue-600 shrink-0">
                                      <Package size={16} />
                                    </div>
                                    <div>
                                      <p className="text-sm font-bold text-gray-900">{asset.name}</p>
                                      <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wider">{asset.category || 'Uncategorized'}</p>
                                    </div>
                                  </div>
                                </td>
                                <td className="p-4 font-mono text-xs text-gray-500">{asset.barcode || '-'}</td>
                                <td className="p-4">
                                  <span className="inline-flex items-center gap-1.5 py-1 px-2.5 rounded-md text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                    {asset.status.replace('_', ' ')}
                                  </span>
                                </td>
                                <td className="p-4">
                                  {asset.children && asset.children.length > 0 ? (
                                    <span className="text-xs font-bold text-gray-600">{asset.children.length} nested items</span>
                                  ) : (
                                    <span className="text-xs text-gray-400">-</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}
              {activeTab === 'files' && (
                <div 
                  className={`space-y-8 animate-in fade-in duration-300 relative transition-all ${isDragging ? 'scale-[0.99] opacity-70' : ''}`}
                  onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    const file = e.dataTransfer.files[0];
                    if (file) handleFileUpload(null, file);
                  }}
                >
                  {isDragging && (
                    <div className="absolute inset-0 z-[100] border-4 border-dashed border-blue-500 rounded-[3rem] bg-blue-50/50 flex items-center justify-center backdrop-blur-sm animate-in zoom-in duration-200">
                      <div className="text-center">
                        <Upload size={48} className="mx-auto text-blue-600 mb-4 animate-bounce" />
                        <h3 className="text-xl font-black text-blue-900 uppercase tracking-widest">Drop to Upload</h3>
                        <p className="text-sm font-bold text-blue-600/70 uppercase tracking-tighter">Releasing will upload to the current folder</p>
                      </div>
                    </div>
                  )}
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-gray-50/50 p-8 rounded-[2rem] border border-gray-100 shadow-inner gap-6">
                    <div className="space-y-1">
                      <div className="flex items-center gap-3">
                        <h4 className="font-black text-blue-600 uppercase tracking-widest text-sm">Nextcloud Explorer</h4>
                        {currentPath && (
                          <button 
                            onClick={() => {
                              const parts = currentPath.split('/').filter(p => p);
                              parts.pop();
                              setCurrentPath(parts.length > 0 ? '/' + parts.join('/') : '');
                            }}
                            className="bg-white border border-gray-200 px-3 py-1 rounded-xl text-[9px] font-black text-gray-500 hover:text-blue-600 transition flex items-center gap-2 shadow-sm"
                          >
                            <RotateCcw size={10} /> Back
                          </button>
                        )}
                      </div>
                      <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest">
                        Path: <span className="text-gray-600">/ck-projectmanagement/projects/{selectedProject.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}{currentPath}</span>
                      </p>
                    </div>
                    <label className={`cursor-pointer bg-blue-600 text-white px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-3 hover:bg-blue-700 transition shadow-xl shadow-blue-100 ${uploading ? 'opacity-50 pointer-events-none' : ''}`}>
                      {uploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                      {uploading ? 'Processing...' : 'Upload here'}
                      <input type="file" className="hidden" onChange={handleFileUpload} disabled={uploading} />
                    </label>
                  </div>
                  
                  <div className="bg-white border border-gray-100 rounded-[2.5rem] overflow-hidden shadow-sm">
                    <table className="w-full text-left border-collapse table-auto">
                      <thead className="bg-gray-50 text-[9px] font-black text-gray-400 uppercase tracking-[0.3em] border-b border-gray-100">
                        <tr>
                          <th className="px-8 py-5">Item Identity</th>
                          <th className="px-6 py-5">Metadata</th>
                          <th className="px-6 py-5">Modified</th>
                          <th className="px-8 py-5 text-right whitespace-nowrap">Operations</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {projectFiles.map((file, i) => {
                          const isFile = file.type === 'file';
                          const isImage = isFile && /\.(jpg|jpeg|png|webp|gif)$/i.test(file.basename);
                          const downloadUrl = isFile ? `${API_URL}/api/projects/${selectedProject.id}/documents/download?filePath=${encodeURIComponent(file.filename)}&token=${token}` : '#';
                          const forceDownloadUrl = downloadUrl + '&download=true';

                          const getFileIcon = (fileItem: any) => {
                            if (fileItem.type === 'directory') return <Folder size={18} className="text-blue-400" />;
                            const ext = fileItem.basename.split('.').pop()?.toLowerCase();
                            if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext!)) return <ImageIcon size={18} className="text-orange-400" />;
                            if (['pdf'].includes(ext!)) return <FileText size={18} className="text-red-400" />;
                            if (['mp4', 'mov', 'avi'].includes(ext!)) return <FileVideo size={18} className="text-purple-400" />;
                            if (['mp3', 'wav'].includes(ext!)) return <FileAudio size={18} className="text-blue-400" />;
                            if (['zip', 'rar', '7z'].includes(ext!)) return <Package size={18} className="text-amber-600" />;
                            return <File size={18} className="text-gray-400" />;
                          };

                          const enterFolder = () => {
                            const projectRoot = `/ck-projectmanagement/projects/${selectedProject.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}`;
                            const relativePath = file.filename.split(projectRoot)[1] || '';
                            setCurrentPath(relativePath);
                          };

                          return (
                            <tr key={i} className={`hover:bg-blue-50/10 transition-colors group ${!isFile ? 'cursor-pointer' : ''}`} onClick={() => !isFile && enterFolder()}>
                              <td className="px-8 py-5 max-w-md">
                                <div className="flex items-center gap-4">
                                  <div className="p-2 bg-gray-50 rounded-xl group-hover:bg-white transition-colors border border-transparent group-hover:border-gray-100 shrink-0">
                                    {getFileIcon(file)}
                                  </div>
                                  <div className="min-w-0">
                                    <div className={`text-sm font-black uppercase tracking-tight truncate ${isFile ? 'text-gray-900' : 'text-blue-600 font-black'}`}>
                                      {file.basename}
                                      {!isFile && <span className="ml-2 opacity-0 group-hover:opacity-100 text-[8px] text-blue-400 tracking-widest transition-opacity">→ ENTER FOLDER</span>}
                                    </div>
                                    <div className="text-[9px] text-gray-400 font-bold uppercase truncate max-w-[300px]">{file.filename}</div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-6 py-5 max-w-[150px]">
                                {isFile ? (
                                  <>
                                    <div className="text-[10px] font-black text-gray-500 uppercase">{(file.size / 1024 / 1024).toFixed(2)} MB</div>
                                    <div className="text-[8px] font-bold text-gray-300 uppercase tracking-widest truncate" title={file.mime}>
                                      {file.mime?.includes('wordprocessingml') ? 'DOCX Document' : (file.mime || 'Binary')}
                                    </div>
                                  </>
                                ) : (
                                  <div className="text-[8px] font-black text-blue-400 uppercase tracking-widest italic">Directory</div>
                                )}
                              </td>
                              <td className="px-6 py-5 text-[10px] font-bold text-gray-400 whitespace-nowrap">
                                {new Date(file.lastmod).toLocaleString()}
                              </td>
                              <td className="px-8 py-5 text-right relative whitespace-nowrap min-w-[120px]">
                                <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-all">
                                  {isImage && (
                                    <button 
                                      className="p-2.5 bg-white border border-gray-100 rounded-xl text-blue-600 shadow-sm hover:shadow-md transition" 
                                      onMouseEnter={() => setPreviewUrl(downloadUrl)}
                                      onMouseLeave={() => setPreviewUrl(null)}
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <Eye size={18} />
                                    </button>
                                  )}
                                  {isFile && (
                                    <a 
                                      href={forceDownloadUrl} 
                                      download={file.basename}
                                      onClick={(e) => e.stopPropagation()}
                                      className="p-2.5 bg-white border border-gray-100 rounded-xl text-green-600 shadow-sm hover:shadow-md transition"
                                    >
                                      <Download size={18} />
                                    </a>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    {/* Global Preview Overlay */}
                    {previewUrl && (
                      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[9999] pointer-events-none animate-in fade-in zoom-in duration-200">
                        <div className="bg-white p-3 rounded-[2.5rem] shadow-[0_40px_80px_rgba(0,0,0,0.5)] border border-gray-100 w-[500px] h-[500px] flex items-center justify-center ring-8 ring-white/80">
                          <img src={previewUrl} alt="High Res Preview" className="max-w-full max-h-full object-contain rounded-2xl" />
                        </div>
                      </div>
                    )}
                    {projectFiles.length === 0 && (
                      <div className="py-40 text-center bg-white">
                        <Cloud size={64} className="mx-auto mb-6 text-gray-100" />
                        <h5 className="font-black text-gray-300 uppercase tracking-[0.3em] text-xs underline decoration-blue-100 decoration-4 underline-offset-8">No content in this directory</h5>
                        {currentPath && <button onClick={() => setCurrentPath('')} className="mt-8 text-[9px] font-black text-blue-600 uppercase tracking-widest hover:underline">Return to Root</button>}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'links' && (
                <div className="space-y-8 animate-in fade-in duration-300">
                  <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center bg-blue-50/30 p-8 rounded-[2rem] border border-blue-100/50 shadow-inner gap-6">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-blue-600 text-white rounded-2xl shadow-lg"><ExternalLink size={24} /></div>
                      <div>
                        <h4 className="font-black text-blue-900 uppercase tracking-widest text-sm">Project Links</h4>
                        <p className="text-[10px] text-blue-700/60 font-black uppercase tracking-widest mt-1">External resources, documents & media</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => { setIsAddingLink(!isAddingLink); setNewLink({ url: '', title: '', sticky: false }); }}
                      className="bg-blue-600 text-white px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-3 hover:bg-blue-700 transition shadow-xl shadow-blue-100"
                    >
                      {isAddingLink ? <X size={16} /> : <Plus size={16} />} {isAddingLink ? 'Cancel' : 'Add Link'}
                    </button>
                  </div>

                  {isAddingLink && (
                    <div className="bg-white p-10 rounded-[2.5rem] border-2 border-blue-100 shadow-xl space-y-8 animate-in slide-in-from-top-4 duration-300">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">URL (REQUIRED)</label>
                          <input 
                            className="w-full border border-gray-200 rounded-2xl px-6 py-4 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-blue-500" 
                            placeholder="https://google.com/..." 
                            value={newLink.url} 
                            onChange={(e) => setNewLink({...newLink, url: e.target.value})}
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">TITLE (OPTIONAL - AUTO-FETCHED IF EMPTY)</label>
                          <input 
                            className="w-full border border-gray-200 rounded-2xl px-6 py-4 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-blue-500" 
                            placeholder="Project Spreadsheet" 
                            value={newLink.title} 
                            onChange={(e) => setNewLink({...newLink, title: e.target.value})}
                          />
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-4 cursor-pointer group">
                          <div className={`w-12 h-6 rounded-full p-1 transition-colors ${newLink.sticky ? 'bg-blue-600' : 'bg-gray-200'}`}>
                            <div className={`w-4 h-4 bg-white rounded-full transition-transform ${newLink.sticky ? 'translate-x-6' : 'translate-x-0'}`} />
                          </div>
                          <input type="checkbox" className="hidden" checked={newLink.sticky} onChange={(e) => setNewLink({...newLink, sticky: e.target.checked})} />
                          <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest group-hover:text-blue-600 transition-colors">Sticky (Pinned to top)</span>
                        </label>
                        <button onClick={handleAddLink} className="bg-blue-600 text-white px-10 py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] shadow-lg hover:bg-blue-700 transition">Save Link</button>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-6">
                    {(selectedProject.links || []).length === 0 ? (
                      <div className="p-32 text-center text-gray-300 font-black uppercase tracking-[0.3em] text-xs bg-gray-50/30 rounded-[3rem] border-2 border-dashed border-gray-100">
                        No links added yet.
                      </div>
                    ) : (
                      (selectedProject.links || []).map((link) => {
                        const embedUrl = getEmbedUrl(link.url);
                        const isEditing = editingLinkId === link.id;
                        const isExpanded = expandedLinkIds.includes(link.id);
                        
                        return (
                          <div key={link.id} className={`p-8 bg-white border rounded-[2.5rem] shadow-sm hover:shadow-md transition-all ${link.sticky ? 'border-blue-200 bg-blue-50/5' : 'border-gray-100'}`}>
                            <div className="flex flex-col space-y-6">
                              <div className="flex justify-between items-start gap-4">
                                <div className="flex-1 min-w-0">
                                  {isEditing ? (
                                    <div className="space-y-4">
                                      <input 
                                        className="w-full border border-gray-200 rounded-xl px-4 py-2 text-sm font-bold" 
                                        value={tempEditingLink.title} 
                                        onChange={(e) => setTempEditingLink({...tempEditingLink, title: e.target.value})} 
                                      />
                                      <input 
                                        className="w-full border border-gray-200 rounded-xl px-4 py-2 text-xs font-medium text-gray-500" 
                                        value={tempEditingLink.url} 
                                        onChange={(e) => setTempEditingLink({...tempEditingLink, url: e.target.value})} 
                                      />
                                      <div className="flex items-center gap-4">
                                        <label className="flex items-center gap-2 cursor-pointer">
                                          <input type="checkbox" checked={tempEditingLink.sticky} onChange={(e) => setTempEditingLink({...tempEditingLink, sticky: e.target.checked})} />
                                          <span className="text-[10px] font-black uppercase tracking-widest">Sticky</span>
                                        </label>
                                        <button onClick={() => handleUpdateLink(link.id, tempEditingLink)} className="text-[10px] font-black text-green-600 uppercase tracking-widest hover:underline">Save</button>
                                        <button onClick={() => setEditingLinkId(null)} className="text-[10px] font-black text-gray-400 uppercase tracking-widest hover:underline">Cancel</button>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="space-y-1">
                                      <div className="flex items-center gap-3">
                                        {link.sticky && <Star size={14} className="text-blue-600 fill-blue-600" />}
                                        <h5 className="font-black text-gray-900 uppercase tracking-widest text-sm truncate">{link.title || link.url}</h5>
                                      </div>
                                      <p className="text-[10px] text-gray-400 font-bold truncate">{link.url}</p>
                                    </div>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  {!isEditing && (
                                    <>
                                      {embedUrl && (
                                        <button 
                                          onClick={() => setExpandedLinkIds(prev => isExpanded ? prev.filter(id => id !== link.id) : [...prev, link.id])}
                                          className={`p-2 rounded-xl transition-all ${isExpanded ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-blue-600 hover:bg-blue-50'}`}
                                          title={isExpanded ? "Hide Preview" : "Show Preview"}
                                        >
                                          <Eye size={16} />
                                        </button>
                                      )}
                                      <button onClick={() => { setEditingLinkId(link.id); setTempEditingLink(link); }} className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"><Edit3 size={16} /></button>
                                      <button onClick={() => handleDeleteLink(link.id)} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"><Trash2 size={16} /></button>
                                    </>
                                  )}
                                  <a href={link.url} target="_blank" rel="noopener noreferrer" className="bg-gray-100 text-gray-900 px-6 py-3 rounded-xl text-[9px] font-black uppercase tracking-widest flex items-center gap-2 hover:bg-gray-900 hover:text-white transition shadow-sm">
                                    Open <ExternalLink size={12} />
                                  </a>
                                </div>
                              </div>
                              
                              {embedUrl && isExpanded && (
                                <div className="mt-4 rounded-[1.5rem] overflow-hidden border border-gray-100 shadow-inner bg-black aspect-video animate-in zoom-in-95 duration-300">
                                  <iframe 
                                    src={embedUrl} 
                                    className="w-full h-full" 
                                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                                    allowFullScreen
                                    title={link.title}
                                  />
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'crew' && (
                <div className="space-y-8 animate-in fade-in duration-300">
                  <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center bg-blue-50/30 p-8 rounded-[2rem] border border-blue-100/50 shadow-inner gap-6">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-blue-600 text-white rounded-2xl shadow-lg"><UsersIcon size={24} /></div>
                      <div>
                        <h4 className="font-black text-blue-900 uppercase tracking-widest text-sm">Personnel & Bookings</h4>
                        <p className="text-[10px] text-blue-700/60 font-black uppercase tracking-widest mt-1">Manage project-specific roles and allocations.</p>
                      </div>
                    </div>
                    <button
                      onClick={() => { setIsAddingPosition(!isAddingPosition); setNewPositionData({ role: '', quantity: 1, startDate: '', endDate: '', budgetLineId: '' }); }}
                      className="bg-blue-600 text-white px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-3 hover:bg-blue-700 transition shadow-xl shadow-blue-100"
                    >
                      {isAddingPosition ? <X size={16} /> : <Plus size={16} />} {isAddingPosition ? 'Cancel' : 'New Position'}
                    </button>
                  </div>

                  {hasSensitiveAccess && (
                    <div className="bg-amber-50/50 p-8 rounded-[2rem] border border-amber-100/50 shadow-inner flex items-center justify-between">
                      <div>
                        <p className="text-[10px] font-black text-amber-600 uppercase tracking-widest mb-1">Estimated Personnel Expenditure</p>
                        <h3 className="text-3xl font-black text-amber-900">
                          €{(selectedProject.positions || []).reduce((acc, pos) => {
                            return acc + (pos.bookings || []).reduce((bAcc, b) => bAcc + calculateBookingTotal(b), 0);
                          }, 0).toLocaleString('de-DE', { minimumFractionDigits: 2 })}
                        </h3>
                      </div>
                      <div className="p-4 bg-amber-500 text-white rounded-2xl shadow-lg">
                        <DollarSign size={24} />
                      </div>
                    </div>
                    )}

                    {isAddingPosition && (                    <form onSubmit={handleAddPosition} className="bg-white p-10 rounded-[2.5rem] border-2 border-blue-100 shadow-xl space-y-8 animate-in slide-in-from-top-4 duration-300">
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        <AutocompleteInput 
                          label="Role / Skill" 
                          placeholder="e.g. Director" 
                          suggestions={globalSkills} 
                          icon={<Briefcase size={12} />} 
                          value={newPositionData.role} 
                          onChange={(val) => setNewPositionData({...newPositionData, role: val})} 
                          onSelect={(val) => setNewPositionData({...newPositionData, role: val})} 
                        />
                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Quantity</label>
                          <input 
                            type="number" min="1" 
                            className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-blue-500" 
                            value={newPositionData.quantity} 
                            onChange={(e) => setNewPositionData({...newPositionData, quantity: parseInt(e.target.value) || 1})}
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Start Date</label>
                          <input 
                            type="date" 
                            className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-blue-500" 
                            value={newPositionData.startDate} 
                            onChange={(e) => setNewPositionData({...newPositionData, startDate: e.target.value})}
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">End Date</label>
                          <input 
                            type="date" 
                            className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-blue-500" 
                            value={newPositionData.endDate} 
                            onChange={(e) => setNewPositionData({...newPositionData, endDate: e.target.value})}
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Budget Allocation</label>
                          <select 
                            className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-blue-500 bg-white uppercase"
                            value={newPositionData.budgetLineId}
                            onChange={(e) => setNewPositionData({...newPositionData, budgetLineId: e.target.value})}
                          >
                            <option value="">No Specific Budget Line</option>
                            {(selectedProject.budgetLines || []).map(line => (
                              <option key={line.id} value={line.id}>{line.category}: {line.name}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div className="flex justify-end">
                        <button type="submit" className="bg-blue-600 text-white px-10 py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] shadow-lg hover:bg-blue-700 transition">Initialize Position</button>
                      </div>
                    </form>
                  )}                  <div className="grid grid-cols-1 gap-6">
                    {(selectedProject.positions || []).length === 0 ? (
                      <div className="p-32 text-center text-gray-300 font-black uppercase tracking-[0.3em] text-xs bg-gray-50/30 rounded-[3rem] border-2 border-dashed border-gray-100">
                        No positions created yet.
                      </div>
                    ) : (
                      (selectedProject.positions || []).map((pos: Position) => {
                        const confirmedCount = (pos.bookings || []).filter(b => b.status === 'CONFIRMED').length;
                        const fillRate = Math.round((confirmedCount / (pos.quantity || 1)) * 100);
                        const positionTotal = (pos.bookings || []).reduce((acc, b) => acc + calculateBookingTotal(b), 0);
                        const isEditingPosition = editingPositionId === pos.id;

                        if (isEditingPosition) {
                          return (
                            <div key={pos.id} className="p-8 bg-blue-50/50 border border-blue-100 rounded-[2.5rem] animate-in fade-in zoom-in-95 duration-200">
                              <div className="flex justify-between items-center mb-6">
                                <h3 className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Edit Position</h3>
                                <button onClick={() => setEditingPositionId(null)} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-5 gap-6 mb-6">
                                <div className="space-y-1">
                                  <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Role</label>
                                  <input 
                                    className="w-full border border-blue-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-blue-500"
                                    value={editingPositionData.role}
                                    onChange={(e) => setEditingPositionData({...editingPositionData, role: e.target.value})}
                                  />
                                </div>
                                <div className="space-y-1">
                                  <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Quantity</label>
                                  <input 
                                    type="number" min="1"
                                    className="w-full border border-blue-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-blue-500"
                                    value={editingPositionData.quantity}
                                    onChange={(e) => setEditingPositionData({...editingPositionData, quantity: parseInt(e.target.value) || 1})}
                                  />
                                </div>
                                <div className="space-y-1">
                                  <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Start Date</label>
                                  <input 
                                    type="date"
                                    className="w-full border border-blue-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-blue-500"
                                    value={editingPositionData.startDate?.split('T')[0] || ''}
                                    onChange={(e) => setEditingPositionData({...editingPositionData, startDate: e.target.value})}
                                  />
                                </div>
                                <div className="space-y-1">
                                  <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">End Date</label>
                                  <input 
                                    type="date"
                                    className="w-full border border-blue-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-blue-500"
                                    value={editingPositionData.endDate?.split('T')[0] || ''}
                                    onChange={(e) => setEditingPositionData({...editingPositionData, endDate: e.target.value})}
                                  />
                                </div>
                                <div className="space-y-1">
                                  <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Budget Allocation</label>
                                  <select 
                                    className="w-full border border-blue-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-blue-500 bg-white uppercase"
                                    value={editingPositionData.budgetLineId || ''}
                                    onChange={(e) => setEditingPositionData({...editingPositionData, budgetLineId: e.target.value})}
                                  >
                                    <option value="">No Specific Budget Line</option>
                                    {selectedProject.budgetLines.map(line => (
                                      <option key={line.id} value={line.id}>{line.category}: {line.name}</option>
                                    ))}
                                  </select>
                                </div>
                              </div>
                              <div className="flex justify-end gap-3">
                                <button 
                                  onClick={() => handleDeletePosition(pos.id)}
                                  className="bg-red-50 text-red-600 px-6 py-3 rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-red-100 transition"
                                >
                                  Delete Position
                                </button>
                                <button 
                                  onClick={() => handleUpdatePosition(pos.id, editingPositionData)}
                                  className="bg-blue-600 text-white px-10 py-3 rounded-xl text-[9px] font-black uppercase tracking-widest shadow-lg shadow-blue-100 hover:bg-blue-700 transition"
                                >
                                  Save Changes
                                </button>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div key={pos.id} className="p-8 bg-white border border-gray-100 rounded-[2.5rem] shadow-sm hover:shadow-md transition-shadow group/position">
                            <div className="flex flex-col space-y-8">
                              {/* Position Header */}
                              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-gray-50">
                                <div className="space-y-2">
                                  <div className="flex items-center gap-3">
                                    <span className="text-xl font-black text-gray-900 uppercase tracking-tight">{pos.role}</span>
                                    <span className={`text-[9px] font-black px-2.5 py-1 rounded-full uppercase tracking-[0.2em] border ${confirmedCount >= (pos.quantity || 1) ? 'bg-green-50 text-green-600 border-green-100' : 'bg-blue-50 text-blue-600 border-blue-100'}`}>
                                      {pos.quantity || 1} Needed
                                    </span>
                                    {hasSensitiveAccess && positionTotal > 0 && (
                                      <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-50 rounded-lg border border-amber-100">
                                        <DollarSign size={10} className="text-amber-600" />
                                        <span className="text-[10px] font-black text-amber-700 uppercase tracking-tighter">€{positionTotal.toLocaleString('de-DE', { minimumFractionDigits: 2 })} Total</span>
                                      </div>
                                    )}
                                    <div className="flex items-center gap-1 opacity-0 group-hover/position:opacity-100 transition-opacity ml-2">
                                      <button 
                                        onClick={() => {
                                          setEditingPositionId(pos.id);
                                          setEditingPositionData({
                                            role: pos.role,
                                            quantity: pos.quantity,
                                            startDate: pos.startDate,
                                            endDate: pos.endDate
                                          });
                                        }}
                                        className="p-1.5 text-gray-300 hover:text-blue-500 transition-colors"
                                      >
                                        <Edit3 size={16} />
                                      </button>
                                      <button 
                                        onClick={() => handleDeletePosition(pos.id)}
                                        className="p-1.5 text-gray-300 hover:text-red-500 transition-colors"
                                      >
                                        <Trash2 size={16} />
                                      </button>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">
                                    <div className="flex items-center gap-1.5"><Calendar size={12} /> {formatDate(pos.startDate)} — {formatDate(pos.endDate)}</div>
                                    <div className="w-1 h-1 rounded-full bg-gray-200" />
                                    <div className={confirmedCount >= (pos.quantity || 1) ? 'text-green-500' : 'text-amber-500'}>{confirmedCount} / {pos.quantity || 1} Confirmed ({fillRate}%)</div>
                                  </div>
                                </div>
                                
                                <div className="shrink-0 bg-gray-50/50 p-6 rounded-[2rem] border border-gray-100 shadow-inner min-w-[300px]">
                                  <h5 className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-3 ml-1 flex items-center gap-2">
                                    <UserPlus size={12} /> Allocate Qualified Personnel
                                  </h5>
                                  <SearchableCrewDropdown 
                                    allCrew={allCrew as any} 
                                    role={pos.role} 
                                    onSelect={(crewMemberId) => handleAllocateCrew(pos.id, crewMemberId)} 
                                    hasSensitiveAccess={!!hasSensitiveAccess}
                                  />
                                  <div className="mt-2 text-[8px] font-black text-gray-300 uppercase tracking-tighter text-right">
                                    Only showing crew with "{pos.role}" skill
                                  </div>
                                </div>
                              </div>

                              {/* Bookings Grid */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                {(pos.bookings || []).length === 0 ? (
                                  <div className="col-span-full py-12 text-center border-2 border-dashed border-gray-50 rounded-[2rem]">
                                    <div className="text-[10px] font-black text-gray-300 uppercase tracking-widest">No candidates allocated to this position yet.</div>
                                  </div>
                                ) : (
                                  (pos.bookings || []).map((booking: any) => {
                                    const getStatusStyles = (status: string) => {
                                      switch(status) {
                                        case 'CONFIRMED': return 'bg-green-500 shadow-[0_0_12px_rgba(34,197,94,0.4)]';
                                        case 'PENCILED': return 'bg-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.4)]';
                                        case 'AVAILABILITY_REQUESTED': return 'bg-amber-300';
                                        case 'PROPOSED': return 'bg-blue-500 shadow-[0_0_12px_rgba(59,130,246,0.4)]';
                                        case 'DECLINED': return 'bg-red-400';
                                        case 'CANCELLED_BY_CREW': return 'bg-red-600';
                                        case 'CANCELLED_BY_PRODUCER': return 'bg-gray-500';
                                        default: return 'bg-gray-200';
                                      }
                                    };

                                    const isEditing = editingBookingId === booking.id;

                                    if (isEditing) {
                                      return (
                                        <div key={booking.id} className="flex flex-col p-5 bg-blue-50 border border-blue-200 rounded-3xl shadow-lg animate-in zoom-in-95 duration-200">
                                          <div className="flex justify-between items-center mb-4">
                                            <h4 className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Edit Booking</h4>
                                            <button onClick={() => setEditingBookingId(null)} className="text-gray-400 hover:text-gray-600"><X size={14} /></button>
                                          </div>
                                          
                                          <div className="space-y-4">
                                            <div className="space-y-1">
                                              <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Status</label>
                                              <select 
                                                className="w-full text-[10px] font-bold uppercase bg-white border border-blue-100 rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                                value={editingBookingData.status}
                                                onChange={(e) => setEditingBookingData({...editingBookingData, status: e.target.value})}
                                              >
                                                {BOOKING_STATUS_OPTIONS.map(opt => (
                                                  <option key={opt} value={opt}>{opt.replace(/_/g, ' ')}</option>
                                                ))}
                                              </select>
                                            </div>

                                            <div className="grid grid-cols-2 gap-2">
                                              <div className="space-y-1">
                                                <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">From</label>
                                                <input 
                                                  type="date"
                                                  className="w-full text-[10px] font-bold bg-white border border-blue-100 rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                                  value={editingBookingData.startDate?.split('T')[0] || ''}
                                                  onChange={(e) => setEditingBookingData({...editingBookingData, startDate: e.target.value})}
                                                />
                                              </div>
                                              <div className="space-y-1">
                                                <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Until</label>
                                                <input 
                                                  type="date"
                                                  className="w-full text-[10px] font-bold bg-white border border-blue-100 rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                                  value={editingBookingData.endDate?.split('T')[0] || ''}
                                                  onChange={(e) => setEditingBookingData({...editingBookingData, endDate: e.target.value})}
                                                />
                                              </div>
                                            </div>

                                            <div className="space-y-1">
                                              <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Notes</label>
                                              <textarea 
                                                className="w-full text-[10px] font-bold bg-white border border-blue-100 rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-blue-500 h-16 resize-none"
                                                placeholder="Booking notes..."
                                                value={editingBookingData.notes || ''}
                                                onChange={(e) => setEditingBookingData({...editingBookingData, notes: e.target.value})}
                                              />
                                            </div>

                                            {hasSensitiveAccess && (
                                              <div className="space-y-4 border-t border-blue-100 pt-4 mt-4">
                                                <div className="flex items-center gap-2 text-[9px] font-black text-amber-600 uppercase tracking-widest mb-2">
                                                  <DollarSign size={12} /> Financial configuration
                                                </div>
                                                
                                                <div className="space-y-3">
                                                  <div className="space-y-1">
                                                    <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Rate Type</label>
                                                    <select 
                                                      className="w-full text-[10px] font-bold uppercase bg-white border border-blue-100 rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                                      value={editingBookingData.rateType || ''}
                                                      onChange={(e) => setEditingBookingData({...editingBookingData, rateType: e.target.value as any})}
                                                    >
                                                      <option value="">None / TBD</option>
                                                      <option value="RATE_CARD">Use Rate Card</option>
                                                      <option value="CUSTOM_DAY">Custom Day Rate</option>
                                                      <option value="CUSTOM_TOTAL">Custom Total Rate</option>
                                                    </select>
                                                  </div>

                                                  {editingBookingData.rateType === 'RATE_CARD' && (
                                                    <div className="space-y-3">
                                                      <div className="space-y-1">
                                                        <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Select Rate Card</label>
                                                        <select 
                                                          className="w-full text-[10px] font-bold uppercase bg-white border border-blue-100 rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                                          value={editingBookingData.rateCardId || ''}
                                                          onChange={(e) => {
                                                            const id = parseInt(e.target.value);
                                                            const card = booking.crewMember?.rateCards?.find((rc: any) => rc.id === id);
                                                            setEditingBookingData({...editingBookingData, rateCardId: id, rateCard: card});
                                                          }}
                                                        >
                                                          <option value="" disabled>Choose a card...</option>
                                                          {booking.crewMember?.rateCards?.map((rc: any) => (
                                                            <option key={rc.id} value={rc.id}>
                                                              {rc.title || 'Untitled Card'} (€{rc.rate10hr}/10h)
                                                            </option>
                                                          ))}
                                                        </select>
                                                      </div>
                                                      
                                                      <div className="space-y-1">
                                                        <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Select Specific Rate</label>
                                                        <select 
                                                          className="w-full text-[10px] font-bold uppercase bg-white border border-blue-100 rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                                          value={editingBookingData.selectedRate || ''}
                                                          onChange={(e) => setEditingBookingData({...editingBookingData, selectedRate: e.target.value})}
                                                        >
                                                          <option value="" disabled>Choose an entry...</option>
                                                          <option value="rate8hr">8 Hour Rate</option>
                                                          <option value="rate10hr">10 Hour Rate</option>
                                                          <option value="rate12hr">12 Hour Rate</option>
                                                          <option value="travelDayRate">Travel Day</option>
                                                          <option value="buyoutRate">Buyout</option>
                                                        </select>
                                                      </div>
                                                    </div>
                                                  )}

                                                  {(editingBookingData.rateType === 'CUSTOM_DAY' || editingBookingData.rateType === 'CUSTOM_TOTAL') && (
                                                    <div className="space-y-1">
                                                      <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Custom Amount (€)</label>
                                                      <EuropeanNumberInput 
                                                        className="w-full text-[10px] font-bold bg-white border border-blue-100 rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                                        placeholder="e.g. 500,00"
                                                        value={editingBookingData.customRate}
                                                        onChange={(val) => setEditingBookingData({...editingBookingData, customRate: val})}
                                                      />
                                                    </div>
                                                  )}

                                                  <div className="space-y-1">
                                                    <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Total Kilometers</label>
                                                    <EuropeanNumberInput 
                                                      className="w-full text-[10px] font-bold bg-white border border-blue-100 rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                                      placeholder="e.g. 150,5"
                                                      value={editingBookingData.totalKm}
                                                      onChange={(val) => setEditingBookingData({...editingBookingData, totalKm: val})}
                                                    />
                                                  </div>

                                                  <div className="grid grid-cols-3 gap-2">
                                                    <div className="space-y-1">
                                                      <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Rate / km (€)</label>
                                                      <EuropeanNumberInput 
                                                        className="w-full text-[10px] font-bold bg-white border border-blue-100 rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                                        placeholder={(() => {
                                                          const activeMileageRate = editingBookingData.rateCard?.mileageRate || booking.crewMember?.rateCards?.[0]?.mileageRate || 0;
                                                          return activeMileageRate.toLocaleString('de-DE', { minimumFractionDigits: 2 });
                                                        })()}
                                                        value={editingBookingData.mileageExpenses}
                                                        onChange={(val) => setEditingBookingData({...editingBookingData, mileageExpenses: val})}
                                                      />
                                                    </div>
                                                    <div className="space-y-1">
                                                      <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Meals (€)</label>
                                                      <EuropeanNumberInput 
                                                        className="w-full text-[10px] font-bold bg-white border border-blue-100 rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                                        placeholder="0,00"
                                                        value={editingBookingData.mealExpenses}
                                                        onChange={(val) => setEditingBookingData({...editingBookingData, mealExpenses: val})}
                                                      />
                                                    </div>
                                                    <div className="space-y-1">
                                                      <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Other (€)</label>
                                                      <EuropeanNumberInput 
                                                        className="w-full text-[10px] font-bold bg-white border border-blue-100 rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                                        placeholder="0,00"
                                                        value={editingBookingData.otherExpenses}
                                                        onChange={(val) => setEditingBookingData({...editingBookingData, otherExpenses: val})}
                                                      />
                                                    </div>
                                                  </div>

                                                  <div className="bg-amber-600/10 p-3 rounded-xl border border-amber-600/20 flex justify-between items-center">
                                                    <span className="text-[8px] font-black text-amber-900 uppercase tracking-widest">Estimated Total</span>
                                                    <span className="text-xs font-black text-amber-900">€{calculateBookingTotal(editingBookingData).toLocaleString('de-DE', { minimumFractionDigits: 2 })}</span>
                                                  </div>
                                                </div>
                                              </div>
                                            )}

                                            <button 
                                              onClick={() => handleUpdateBooking(booking.id, editingBookingData)}
                                              className="w-full bg-blue-600 text-white py-2 rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-blue-700 transition shadow-md shadow-blue-100"
                                            >
                                              Save Changes
                                            </button>
                                          </div>
                                        </div>
                                      );
                                    }

                                    return (
                                      <div key={booking.id} className="flex flex-col p-5 bg-white border border-gray-100 rounded-3xl shadow-sm hover:shadow-md transition-all group/booking">
                                        <div className="flex justify-between items-start mb-4">
                                          <div className="flex items-center gap-3">
                                            <div className={`w-2.5 h-2.5 rounded-full ${getStatusStyles(booking.status)}`} />
                                            <div>
                                              <div className="text-sm font-black text-gray-900 uppercase tracking-tight truncate max-w-[120px]">
                                                {booking.crewMember ? (booking.crewMember.displayName || `${booking.crewMember.firstName} ${booking.crewMember.lastName}`) : 'Unknown'}
                                              </div>
                                              <div className="flex items-center gap-2">
                                                <div className="text-[8px] text-gray-400 font-black uppercase tracking-widest mt-0.5">{booking.status.replace(/_/g, ' ')}</div>
                                                {hasSensitiveAccess && typeof booking.crewMember?.rating === 'number' && (
                                                  <div className="flex gap-0.5">
                                                    {[1, 2, 3, 4, 5].map(star => (
                                                      <Star key={star} size={8} className={star <= (booking.crewMember?.rating || 0) ? 'fill-amber-400 text-amber-400' : 'text-gray-200'} />
                                                    ))}
                                                  </div>
                                                )}
                                              </div>

                                            </div>
                                          </div>
                                          <div className="flex items-center gap-1 opacity-0 group-hover/booking:opacity-100 transition-opacity">
                                            <button 
                                              onClick={() => {
                                                setEditingBookingId(booking.id);
                                                setEditingBookingData({
                                                  status: booking.status,
                                                  startDate: booking.startDate,
                                                  endDate: booking.endDate,
                                                  notes: booking.notes,
                                                  rateType: booking.rateType,
                                                  rateCardId: booking.rateCardId,
                                                  customRate: booking.customRate,
                                                  mileageExpenses: booking.mileageExpenses,
                                                  mealExpenses: booking.mealExpenses,
                                                  otherExpenses: booking.otherExpenses
                                                });
                                              }}
                                              className="p-1.5 text-gray-300 hover:text-blue-500 transition-colors"
                                            >
                                              <Edit3 size={14} />
                                            </button>
                                            <button 
                                              onClick={async () => {
                                                if(window.confirm('Remove this booking?')) {
                                                  try {
                                                    await axios.delete(`${API_URL}/api/bookings/${booking.id}`);
                                                    handleViewDetails(selectedProject.id, true);
                                                  } catch(e) { alert('Failed to remove'); }
                                                }
                                              }}
                                              className="p-1.5 text-gray-300 hover:text-red-500 transition-colors"
                                            >
                                              <Trash2 size={14} />
                                            </button>
                                          </div>
                                        </div>

                                        {(booking.startDate || booking.endDate) && (
                                          <div className="mb-3 flex items-center gap-2 text-[8px] font-black text-gray-400 uppercase tracking-tighter">
                                            <Calendar size={10} /> {formatDate(booking.startDate)} — {formatDate(booking.endDate)}
                                          </div>
                                        )}

                                        {booking.notes && (
                                          <div className="mb-4 p-2 bg-gray-50 rounded-lg text-[8px] text-gray-500 font-medium italic line-clamp-2">
                                            "{booking.notes}"
                                          </div>
                                        )}

                                        {hasSensitiveAccess && (booking.rateType === 'CUSTOM_DAY' || booking.rateType === 'CUSTOM_TOTAL' || (booking.crewMember?.rateCards && booking.crewMember.rateCards.length > 0)) && (
                                          <div className="mb-4 space-y-2 border-t border-amber-50 pt-3 text-left">

                                            <div className="text-[8px] font-black text-amber-600 uppercase tracking-widest flex items-center justify-between">
                                              <div className="flex items-center gap-1"><DollarSign size={10} /> {booking.rateType === 'RATE_CARD' ? 'Active Rate Card' : 'Custom Pricing'}</div>
                                              {booking.rateType === 'RATE_CARD' && booking.rateCard && (
                                                <div className="text-[7px] bg-amber-100/50 px-1.5 py-0.5 rounded italic truncate max-w-[80px]">
                                                  {booking.rateCard.title || 'Untitled Card'}
                                                </div>
                                              )}
                                            </div>
                                            <div className="grid grid-cols-2 gap-x-4 gap-y-1 bg-amber-50/30 p-2 rounded-xl border border-amber-100/50">
                                              <div className="flex justify-between items-center"><span className="text-[7px] font-bold text-gray-400 uppercase">Rate</span><span className="text-[9px] font-black text-gray-700">€{
                                                (booking.rateType === 'RATE_CARD' 
                                                  ? (booking.rateCard && booking.selectedRate ? (booking.rateCard as any)[booking.selectedRate] : 0)
                                                  : parseNum(booking.customRate)).toLocaleString('de-DE', { minimumFractionDigits: 2 })
                                              } {booking.rateType === 'CUSTOM_TOTAL' ? '(TOT)' : '(DAY)'}</span></div>
                                              <div className="flex justify-between items-center"><span className="text-[7px] font-bold text-gray-400 uppercase">Travel</span><span className="text-[9px] font-black text-gray-700">€{(booking.crewMember?.rateCards?.[0]?.travelDayRate || 0).toLocaleString('de-DE', { minimumFractionDigits: 2 })}</span></div>
                                              <div className="flex justify-between items-center"><span className="text-[7px] font-bold text-gray-400 uppercase">Mileage</span><span className="text-[9px] font-black text-gray-700">€{(() => {
                                                const defaultMileageRate = booking.rateCard?.mileageRate || booking.crewMember?.rateCards?.[0]?.mileageRate || 0;
                                                const appliedMileageRate = (booking.mileageExpenses !== null && booking.mileageExpenses !== undefined && booking.mileageExpenses !== '') 
                                                  ? parseNum(booking.mileageExpenses) 
                                                  : defaultMileageRate;
                                                const mileageTotal = parseNum(booking.totalKm) * appliedMileageRate;
                                                return mileageTotal.toLocaleString('de-DE', { minimumFractionDigits: 2 });
                                              })()}</span></div>
                                              <div className="flex justify-between items-center"><span className="text-[7px] font-bold text-gray-400 uppercase">Exp.</span><span className="text-[9px] font-black text-gray-700">€{(parseNum(booking.mealExpenses) + parseNum(booking.otherExpenses)).toLocaleString('de-DE', { minimumFractionDigits: 2 })}</span></div>
                                            </div>
                                            <div className="flex justify-between items-center px-2 pt-1 border-t border-amber-100/50">
                                              <span className="text-[8px] font-black text-amber-900 uppercase">Estimated Total</span>
                                              <span className="text-[10px] font-black text-amber-900">€{calculateBookingTotal(booking).toLocaleString('de-DE', { minimumFractionDigits: 2 })}</span>
                                            </div>
                                          </div>
                                        )}
                                        
                                        <div className="mt-auto pt-4 border-t border-gray-50">
                                          <select 
                                            className="w-full text-[9px] font-black uppercase tracking-widest bg-gray-50 border-none rounded-lg px-2 py-1.5 outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                                            value={booking.status}
                                            onChange={(e) => handleUpdateBooking(booking.id, { status: e.target.value })}
                                          >
                                            {BOOKING_STATUS_OPTIONS.map(opt => (
                                              <option key={opt} value={opt}>{opt.replace(/_/g, ' ')}</option>
                                            ))}
                                          </select>
                                        </div>
                                      </div>
                                    );
                                  })
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'schedule' && (
                <div className="space-y-10 animate-in fade-in duration-300">
                  <div className="bg-gray-50/50 p-10 rounded-[3rem] border border-gray-100 shadow-inner">
                    <div className="flex justify-between items-center mb-10"><h4 className="text-sm font-black text-gray-900 flex items-center gap-3 uppercase tracking-widest"><Calendar size={20} className="text-blue-600" /> Production Timeline Phases</h4>{isEditMode && <button onClick={addDateEntry} className="text-[10px] font-black uppercase tracking-[0.2em] bg-white border border-gray-200 px-6 py-3 rounded-2xl flex items-center gap-2 hover:bg-gray-100 transition shadow-sm"><Plus size={16} /> Add New Phase</button>}</div>
                    <div className="space-y-6">{isEditMode && <div className="grid grid-cols-2 gap-8 pb-10 border-b border-gray-200 mb-10"><div className="space-y-2"><label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Total Project Start</label><input type="date" className="w-full border border-gray-200 rounded-2xl px-5 py-4 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-blue-500" value={formData.startDate} onChange={(e) => setFormData({...formData, startDate: e.target.value})} /></div><div className="space-y-2"><label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Total Project End</label><input type="date" className="w-full border border-gray-200 rounded-2xl px-5 py-4 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-blue-500" value={formData.endDate} onChange={(e) => setFormData({...formData, endDate: e.target.value})} /></div></div>}{isEditMode ? <div className="space-y-4">{(formData.projectDates || []).map((pd, index) => (
                      <div key={index} className="flex flex-wrap items-end gap-6 p-6 bg-white rounded-[2rem] border border-gray-100 shadow-sm transition-all hover:border-blue-300 group">
                        <div className="flex-1 min-w-[200px] space-y-2">
                          <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-1.5"><Calendar size={12} /> Phase Identity</label>
                          {newCustomPhase === index.toString() ? (
                            <div className="flex gap-2 animate-in slide-in-from-left-2">
                              <input 
                                autoFocus className="flex-1 border border-blue-300 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm outline-none ring-2 ring-blue-50 uppercase"
                                placeholder="ENTER CUSTOM PHASE..."
                                value={pd.label}
                                onChange={(e) => updateDateEntry(index, 'label', e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && setNewCustomPhase(null)}
                              />
                              <button onClick={() => setNewCustomPhase(null)} className="p-2 text-blue-600 bg-blue-50 rounded-xl hover:bg-blue-100 transition"><Check size={18} /></button>
                            </div>
                          ) : (
                            <select 
                              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold uppercase tracking-tight shadow-sm bg-white outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                              value={globalPhases.includes(pd.label) ? pd.label : (pd.label ? 'CUSTOM' : '')}
                              onChange={(e) => {
                                if (e.target.value === 'ADD_NEW') {
                                  updateDateEntry(index, 'label', '');
                                  setNewCustomPhase(index.toString());
                                } else if (e.target.value === 'CUSTOM') {
                                  setNewCustomPhase(index.toString());
                                } else {
                                  updateDateEntry(index, 'label', e.target.value);
                                }
                              }}
                            >
                              <option value="" disabled>SELECT PHASE...</option>
                              {(globalPhases || []).map(phase => (
                                <option key={phase} value={phase}>{phase}</option>
                              ))}
                              {pd.label && !(globalPhases || []).includes(pd.label) && <option value="CUSTOM" className="text-gray-400">--- {pd.label} ---</option>}
                              <option value="ADD_NEW" className="text-blue-600 font-black">+ ADD CUSTOM PHASE...</option>
                            </select>
                          )}
                        </div>
                        <div className="flex-1 min-w-[150px] space-y-2">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Start Date</label>
                          <input type="date" className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold shadow-sm" value={pd.startDate} onChange={(e) => updateDateEntry(index, 'startDate', e.target.value)} />
                        </div>
                        <div className="flex-1 min-w-[150px] space-y-2">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">End Date</label>
                          <input type="date" className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold shadow-sm" value={pd.endDate} onChange={(e) => updateDateEntry(index, 'endDate', e.target.value)} />
                        </div>
                        <button onClick={() => removeDateEntry(index)} className="text-gray-300 hover:text-red-500 p-3 hover:bg-red-50 rounded-full transition mb-0.5"><Trash2 size={20} /></button>
                      </div>
                    ))}</div> : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8"><div className="border-l-8 border-blue-600 pl-6 bg-white p-6 rounded-r-[2rem] shadow-sm flex flex-col justify-center min-h-[100px]"><div className="text-[10px] font-black text-blue-600 uppercase tracking-[0.3em]">Operational Window</div><div className="text-base font-black text-gray-900 mt-2 tracking-tight uppercase">{formatDate(selectedProject.startDate)} — {formatDate(selectedProject.endDate)}</div></div>{(selectedProject.projectDates || []).map((pd, idx) => (
                      <div key={idx} className="border-l-8 border-gray-300 pl-6 bg-white/50 p-6 rounded-r-[2rem] shadow-sm transition hover:border-blue-400 flex flex-col justify-center min-h-[100px]"><div className="text-[10px] font-black text-gray-400 uppercase tracking-[0.3em]">{pd.label}</div><div className="text-base font-bold text-gray-800 mt-2 tracking-tight uppercase">{formatDate(pd.startDate)} — {formatDate(pd.endDate)}</div></div>
                    ))}</div>}</div>
                  </div>
                </div>
              )}

              {activeTab === 'debrief' && (
                <div className="space-y-8 animate-in fade-in duration-300">
                  <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center bg-gray-50/50 p-8 rounded-[2rem] border border-gray-100 shadow-inner gap-6">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-gray-900 text-white rounded-2xl shadow-lg"><MessageSquare size={24} /></div>
                      <div>
                        <h4 className="font-black text-gray-900 uppercase tracking-widest text-sm text-blue-600">Project Debrief & Feedback</h4>
                        <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest mt-1">Post-production analysis and operational notes.</p>
                      </div>
                    </div>
                    <button onClick={() => setIsAddingDebrief(!isAddingDebrief)} className="bg-gray-900 text-white px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-3 hover:bg-black transition shadow-xl">{isAddingDebrief ? <X size={16} /> : <Plus size={16} />} {isAddingDebrief ? 'Cancel Entry' : 'Record Observation'}</button>
                  </div>

                  {isAddingDebrief && (
                    <form onSubmit={handleAddDebrief} className="p-8 bg-white border border-gray-100 rounded-[2.5rem] shadow-sm animate-in zoom-in-95 duration-200 space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="space-y-2">
                          <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Category</label>
                          <select className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-xs font-bold uppercase outline-none focus:ring-2 focus:ring-blue-500 bg-white" value={newDebrief.category} onChange={e => setNewDebrief({...newDebrief, category: e.target.value})}><option value="general">General</option><option value="technical">Technical</option><option value="production">Production</option><option value="others">Others</option></select>
                        </div>
                        <div className="space-y-2">
                          <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Sentiment</label>
                          <select className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-xs font-bold uppercase outline-none focus:ring-2 focus:ring-blue-500 bg-white" value={newDebrief.sentiment} onChange={e => setNewDebrief({...newDebrief, sentiment: e.target.value})}><option value="positive">Positive (+)</option><option value="negative">Negative (-)</option><option value="improvement">Needs Improvement</option><option value="thanks">Thanks for this!</option><option value="neutral">Neutral</option></select>
                        </div>
                        <div className="flex items-end pb-2">
                          <label className="flex items-center gap-2 text-[10px] font-black text-gray-400 uppercase tracking-widest cursor-pointer hover:text-red-500 transition-colors"><input type="checkbox" className="w-4 h-4 rounded border-gray-300 text-red-600 focus:ring-red-500" checked={newDebrief.important} onChange={e => setNewDebrief({...newDebrief, important: e.target.checked})} /> High Importance / Milestone</label>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Observation Details</label>
                        <textarea required className="w-full border border-gray-200 rounded-2xl px-6 py-4 text-sm resize-none h-32 font-medium leading-relaxed outline-none focus:ring-2 focus:ring-blue-500" placeholder="Type your post-project analysis here..." value={newDebrief.content} onChange={e => setNewDebrief({...newDebrief, content: e.target.value})} />
                      </div>
                      <div className="flex justify-end pt-2"><button type="submit" className="px-12 py-4 bg-gray-900 text-white rounded-2xl font-black uppercase text-[10px] tracking-[0.2em] shadow-xl shadow-gray-200 hover:bg-black transition-all">Publish to Debrief</button></div>
                    </form>
                  )}

                  <div className="space-y-6">
                    {!selectedProject.debriefs || selectedProject.debriefs.length === 0 ? (
                      <div className="py-32 text-center bg-gray-50/30 rounded-[3rem] border-2 border-dashed border-gray-100"><MessageSquare size={48} className="mx-auto mb-4 text-gray-100" /><h5 className="font-black text-gray-300 uppercase tracking-[0.3em] text-xs">No debrief observations recorded yet</h5></div>
                    ) : (
                      selectedProject.debriefs.map(debrief => {
                        const getSentimentIcon = (s: string) => {
                          if (s === 'positive') return <Smile size={18} className="text-green-500" />;
                          if (s === 'negative') return <Frown size={18} className="text-red-500" />;
                          if (s === 'improvement') return <AlertCircle size={18} className="text-amber-500" />;
                          if (s === 'thanks') return <Heart size={18} className="text-pink-500" />;
                          return <HelpCircle size={18} className="text-gray-400" />;
                        };
                        const isEditing = editingDebriefId === debrief.id;

                        return (
                          <div key={debrief.id} className={`p-8 bg-white border rounded-[2.5rem] shadow-sm hover:shadow-md transition group ${debrief.important ? 'ring-2 ring-red-50 border-red-100' : 'border-gray-100'}`}>
                            {isEditing ? (
                              <div className="space-y-6">
                                <div className="grid grid-cols-3 gap-6">
                                  <select className="border border-gray-200 rounded-xl px-4 py-2 text-xs font-bold uppercase outline-none bg-white" value={tempEditingDebrief.category} onChange={e => setTempEditingDebrief({...tempEditingDebrief, category: e.target.value})}><option value="general">General</option><option value="technical">Technical</option><option value="production">Production</option><option value="others">Others</option></select>
                                  <select className="border border-gray-200 rounded-xl px-4 py-2 text-xs font-bold uppercase outline-none bg-white" value={tempEditingDebrief.sentiment} onChange={e => setTempEditingDebrief({...tempEditingDebrief, sentiment: e.target.value})}><option value="positive">Positive</option><option value="negative">Negative</option><option value="improvement">Improvement</option><option value="thanks">Thanks</option><option value="neutral">Neutral</option></select>
                                  <div className="flex items-center gap-4">
                                    <label className="flex items-center gap-2 text-[10px] font-black uppercase text-red-600 cursor-pointer"><input type="checkbox" className="w-4 h-4 rounded" checked={tempEditingDebrief.important} onChange={e => setTempEditingDebrief({...tempEditingDebrief, important: e.target.checked})} /> Important</label>
                                    <label className="flex items-center gap-2 text-[10px] font-black uppercase text-green-600 cursor-pointer"><input type="checkbox" className="w-4 h-4 rounded" checked={tempEditingDebrief.resolved} onChange={e => setTempEditingDebrief({...tempEditingDebrief, resolved: e.target.checked})} /> Resolved</label>
                                  </div>
                                </div>
                                <textarea autoFocus className="w-full border border-blue-200 rounded-2xl p-6 text-sm font-medium h-32 outline-none focus:ring-2 focus:ring-blue-500" value={tempEditingDebrief.content} onChange={(e) => setTempEditingDebrief({...tempEditingDebrief, content: e.target.value})} />
                                <div className="flex justify-end gap-3">
                                  <button onClick={() => { setEditingDebriefId(null); setTempEditingDebrief({}); }} className="px-6 py-2 text-[10px] font-black uppercase text-gray-400 hover:text-gray-600">Cancel</button>
                                  <button onClick={() => handleUpdateDebrief(debrief.id, tempEditingDebrief)} className="px-8 py-3 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase shadow-lg shadow-blue-100 hover:bg-blue-700 transition-all">Save Changes</button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-start gap-8">
                                <div className={`p-4 rounded-2xl shadow-inner flex flex-col items-center gap-2 shrink-0 ${debrief.important ? 'bg-red-50 border border-red-100' : 'bg-gray-50 border border-gray-100'}`}>
                                  {getSentimentIcon(debrief.sentiment)}
                                  <div className={`text-[8px] font-black uppercase tracking-tighter ${debrief.important ? 'text-red-500' : 'text-gray-400'}`}>{debrief.sentiment}</div>
                                </div>
                                <div className="flex-1 space-y-4">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                      <span className="text-[10px] font-black uppercase text-blue-600 tracking-widest bg-blue-50 px-2 py-0.5 rounded border border-blue-100">{debrief.category}</span>
                                      <span className="text-[10px] font-bold text-gray-300">{new Date(debrief.createdAt).toLocaleDateString()}</span>
                                      {debrief.important && <span className="flex items-center gap-1.5 text-[10px] font-black text-red-600 uppercase animate-pulse"><Star size={12} fill="currentColor" /> Priority Item</span>}
                                      {debrief.resolved && <span className="flex items-center gap-1.5 text-[10px] font-black text-green-600 uppercase border border-green-100 bg-green-50 px-2 py-0.5 rounded"><CheckSquare size={12} /> Resolved</span>}
                                    </div>
                                    <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                      <button onClick={() => { setEditingDebriefId(debrief.id); setTempEditingDebrief(debrief); }} className="p-2 text-gray-300 hover:text-blue-600 transition"><Edit3 size={18} /></button>
                                      <button onClick={() => handleUpdateDebrief(debrief.id, { resolved: !debrief.resolved }, false)} className={`p-2 transition ${debrief.resolved ? 'text-green-600' : 'text-gray-300 hover:text-green-500'}`} title={debrief.resolved ? "Unresolve" : "Mark as Resolved"}><CheckSquare size={18} /></button>
                                      <button onClick={() => handleDeleteDebrief(debrief.id)} className="p-2 text-gray-300 hover:text-red-500 transition"><Trash2 size={18} /></button>
                                    </div>
                                  </div>
                                  <p className={`text-base font-medium leading-relaxed ${debrief.resolved ? 'text-gray-400 line-through decoration-gray-300 italic' : 'text-gray-700'}`}>{debrief.content}</p>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'financials' && (
                <div className="space-y-12 animate-in fade-in duration-300">
                  <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center bg-amber-50/30 p-8 rounded-[2rem] border border-amber-100/50 shadow-inner gap-6">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-amber-600 text-white rounded-2xl shadow-lg"><DollarSign size={24} /></div>
                      <div>
                        <h4 className="font-black text-amber-900 uppercase tracking-widest text-sm">Project Financials & Budget</h4>
                        <p className="text-[10px] text-amber-700/60 font-black uppercase tracking-widest mt-1">Multi-tiered budgeting and expense tracking.</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <button 
                        onClick={() => { setIsAddingBudgetLine(!isAddingBudgetLine); setIsAddingExpense(false); }}
                        className="bg-white border border-amber-200 text-amber-600 px-6 py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-3 hover:bg-amber-50 transition shadow-sm"
                      >
                        {isAddingBudgetLine ? <X size={16} /> : <Plus size={16} />} {isAddingBudgetLine ? 'Cancel' : 'New Budget Line'}
                      </button>
                      <button
                        onClick={() => { 
                          setIsAddingExpense(!isAddingExpense); 
                          setIsAddingBudgetLine(false); 
                          if (isAddingExpense) {
                            setEditingExpenseId(null);
                            setNewExpense({ vendor: '', description: '', amount: '', date: new Date().toISOString().split('T')[0], budgetLineId: '' });
                          }
                        }}
                        className="bg-amber-600 text-white px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-3 hover:bg-amber-700 transition shadow-xl shadow-amber-100"
                      >

                        {isAddingExpense ? <X size={16} /> : <Plus size={16} />} {isAddingExpense ? 'Cancel' : 'Record Expense'}
                      </button>
                    </div>
                  </div>

                  {/* Summary Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    <div className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-sm">
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Working Budget</p>
                      <h3 className="text-3xl font-black text-gray-900">
                        €{(selectedProject.budgetLines || []).reduce((acc, line) => acc + (line.workCost || 0), 0).toLocaleString('de-DE', { minimumFractionDigits: 2 })}
                      </h3>
                      <div className="mt-4 flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                        <span className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Allocated Production Funds</span>
                      </div>
                    </div>

                    <div className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-sm">
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Total Actual Expenses</p>
                      <h3 className="text-3xl font-black text-gray-900">
                        €{(
                          (selectedProject.expenses || []).reduce((acc, exp) => acc + (exp.amount || 0), 0) +
                          (selectedProject.positions || []).reduce((acc, pos) => acc + (pos.bookings || []).reduce((bAcc, b) => bAcc + calculateBookingTotal(b), 0), 0)
                        ).toLocaleString('de-DE', { minimumFractionDigits: 2 })}
                      </h3>
                      <div className="mt-4 flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                        <span className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Personnel + General Expenses</span>
                      </div>
                    </div>

                    <div className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-sm">
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Budget Variance</p>
                      {(() => {
                        const workBudget = (selectedProject.budgetLines || []).reduce((acc, line) => acc + (line.workCost || 0), 0);
                        const actualTotal = (selectedProject.expenses || []).reduce((acc, exp) => acc + (exp.amount || 0), 0) +
                                           (selectedProject.positions || []).reduce((acc, pos) => acc + (pos.bookings || []).reduce((bAcc, b) => bAcc + calculateBookingTotal(b), 0), 0);
                        const variance = workBudget - actualTotal;
                        return (
                          <>
                            <h3 className={`text-3xl font-black ${variance >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                              {variance >= 0 ? '+' : ''}€{variance.toLocaleString('de-DE', { minimumFractionDigits: 2 })}
                            </h3>
                            <div className="mt-4 flex items-center gap-2">
                              <div className={`w-1.5 h-1.5 rounded-full ${variance >= 0 ? 'bg-green-500' : 'bg-red-500'}`} />
                              <span className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Remaining vs. Working Budget</span>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  </div>

                  {isAddingBudgetLine && (
                    <form onSubmit={handleAddBudgetLine} className="p-10 bg-white border-2 border-amber-200 rounded-[2.5rem] shadow-xl animate-in slide-in-from-top-4 duration-300 space-y-8">
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Line Name</label>
                          <input required className="w-full border border-gray-200 rounded-2xl px-6 py-4 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-amber-500" placeholder="e.g. Camera Rental" value={newBudgetLine.name} onChange={e => setNewBudgetLine({...newBudgetLine, name: e.target.value})} />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Category</label>
                          <input className="w-full border border-gray-200 rounded-2xl px-6 py-4 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-amber-500" placeholder="e.g. Equipment" value={newBudgetLine.category} onChange={e => setNewBudgetLine({...newBudgetLine, category: e.target.value})} />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Work Budget (€)</label>
                          <EuropeanNumberInput className="w-full border border-gray-200 rounded-2xl px-6 py-4 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-amber-500" placeholder="0,00" value={newBudgetLine.workCost} onChange={val => setNewBudgetLine({...newBudgetLine, workCost: val})} />
                        </div>
                        {user?.roles?.some(r => ['admin', 'accountant'].includes(r.toLowerCase())) && (
                          <div className="space-y-2">
                            <label className="text-[10px] font-black text-amber-600 uppercase tracking-widest ml-1">Estimated Budget (€)</label>
                            <EuropeanNumberInput className="w-full border border-amber-200 rounded-2xl px-6 py-4 text-sm font-black shadow-sm outline-none focus:ring-2 focus:ring-amber-500 bg-amber-50/30" placeholder="0,00" value={newBudgetLine.estimatedCost} onChange={val => setNewBudgetLine({...newBudgetLine, estimatedCost: val})} />
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-4 cursor-pointer group">
                          <div className={`w-12 h-6 rounded-full p-1 transition-colors ${newBudgetLine.isHidden ? 'bg-amber-600' : 'bg-gray-200'}`}>
                            <div className={`w-4 h-4 bg-white rounded-full transition-transform ${newBudgetLine.isHidden ? 'translate-x-6' : 'translate-x-0'}`} />
                          </div>
                          <input type="checkbox" className="hidden" checked={newBudgetLine.isHidden} onChange={e => setNewBudgetLine({...newBudgetLine, isHidden: e.target.checked})} />
                          <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest group-hover:text-amber-600 transition-colors">Hide from Producers</span>
                        </label>
                        <button type="submit" className="bg-amber-600 text-white px-12 py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] shadow-lg hover:bg-amber-700 transition">Initialize Line Item</button>
                      </div>
                    </form>
                  )}

                  {isAddingExpense && (
                    <form onSubmit={handleAddExpense} className="p-10 bg-white border-2 border-amber-600 rounded-[2.5rem] shadow-xl animate-in slide-in-from-top-4 duration-300 space-y-8">
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Vendor / Supplier</label>
                          <input required className="w-full border border-gray-200 rounded-2xl px-6 py-4 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-amber-500" placeholder="e.g. Lites Camera" value={newExpense.vendor} onChange={e => setNewExpense({...newExpense, vendor: e.target.value})} />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Description</label>
                          <input className="w-full border border-gray-200 rounded-2xl px-6 py-4 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-amber-500" placeholder="e.g. ARRI Alexa Mini LF" value={newExpense.description} onChange={e => setNewExpense({...newExpense, description: e.target.value})} />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Amount (€)</label>
                          <EuropeanNumberInput className="w-full border border-gray-200 rounded-2xl px-6 py-4 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-amber-500" placeholder="0,00" value={newExpense.amount} onChange={val => setNewExpense({...newExpense, amount: val})} />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Date</label>
                          <input type="date" className="w-full border border-gray-200 rounded-2xl px-6 py-4 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-amber-500" value={newExpense.date} onChange={e => setNewExpense({...newExpense, date: e.target.value})} />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Link to Budget Line</label>
                          <select className="w-full border border-gray-200 rounded-2xl px-6 py-4 text-sm font-bold shadow-sm outline-none focus:ring-2 focus:ring-amber-500 bg-white uppercase" value={newExpense.budgetLineId} onChange={e => setNewExpense({...newExpense, budgetLineId: e.target.value})}>
                            <option value="">General Project Expense (Unlinked)</option>
                            {selectedProject.budgetLines.map(line => (
                              <option key={line.id} value={line.id}>{line.category}: {line.name}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div className="flex justify-end pt-4">
                        <button type="submit" className="bg-amber-600 text-white px-12 py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] shadow-lg hover:bg-amber-700 transition">{editingExpenseId ? 'Update Expense' : 'Record Expense'}</button>
                      </div>
                    </form>
                  )}

                  {/* Financial List */}
                  <div className="space-y-12">
                    {/* Personnel Budget Line (Virtual - Unallocated) */}
                    {(selectedProject.positions || []).some(pos => !pos.budgetLineId) && (
                    <div className="space-y-6">
                      <h5 className="flex items-center gap-3 text-xs font-black text-amber-900 uppercase tracking-[0.3em] border-l-4 border-amber-600 pl-4 ml-2 bg-amber-50/50 py-2 rounded-r-xl">General/Unallocated Personnel</h5>
                      <div className="ml-6 border-l border-gray-100 pl-6">
                        <div className="p-8 bg-white border border-gray-100 rounded-[2.5rem] shadow-sm">
                          <div className="flex justify-between items-center mb-6 pb-6 border-b border-gray-50">
                            <div className="space-y-1">
                              <h4 className="text-sm font-black text-gray-900 uppercase tracking-widest">Crew & Professional Fees</h4>
                              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-tight">Personnel not assigned to a specific budget line.</p>
                            </div>
                            <div className="text-right">
                              <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Incurred Cost</span>
                              <span className="text-xl font-black text-amber-600">
                                €{(selectedProject.positions || [])
                                  .filter(pos => !pos.budgetLineId)
                                  .reduce((acc, pos) => acc + (pos.bookings || []).reduce((bAcc, b) => bAcc + calculateBookingTotal(b), 0), 0)
                                  .toLocaleString('de-DE', { minimumFractionDigits: 2 })}
                              </span>
                            </div>
                          </div>
                          <div className="space-y-4">
                            {(selectedProject.positions || []).filter(pos => !pos.budgetLineId).map(pos => {
                              const posTotal = (pos.bookings || []).reduce((acc, b) => acc + calculateBookingTotal(b), 0);
                              if (posTotal === 0) return null;
                              return (
                                <div key={pos.id} className="flex justify-between items-center text-[10px] font-bold uppercase tracking-tight text-gray-500">
                                  <span>{pos.role}</span>
                                  <span className="font-black text-gray-900">€{posTotal.toLocaleString('de-DE', { minimumFractionDigits: 2 })}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                    )}

                    {/* Actual Budget Lines */}
                    {Object.entries((selectedProject.budgetLines || []).reduce((acc: any, line) => {
                      const cat = line.category || 'General';
                      if (!acc[cat]) acc[cat] = [];
                      acc[cat].push(line);
                      return acc;
                    }, {})).map(([category, lines]: [string, any]) => (
                      <div key={category} className="space-y-6">
                        <h5 className="flex items-center gap-3 text-xs font-black text-amber-900 uppercase tracking-[0.3em] border-l-4 border-amber-600 pl-4 ml-2 bg-amber-50/50 py-2 rounded-r-xl">{category}</h5>
                        <div className="space-y-8 ml-6 border-l border-gray-100 pl-6">
                          {(lines || []).map((line: ProjectBudgetLine) => {
                            const actualExpensesTotal = (selectedProject.expenses || [])
                              .filter(exp => exp.budgetLineId !== null && exp.budgetLineId !== undefined && Number(exp.budgetLineId) === Number(line.id))
                              .reduce((acc, exp) => acc + (exp.amount || 0), 0);
                            
                            const actualCrewTotal = (line.positions || [])
                              .reduce((acc, pos) => acc + (pos.bookings || []).reduce((bAcc, b) => bAcc + calculateBookingTotal(b), 0), 0);
                            
                            const actualLineTotal = actualExpensesTotal + actualCrewTotal;
                            const variance = (line.workCost || 0) - actualLineTotal;
                            const isEditing = editingBudgetLineId === line.id;

                            return (
                              <div key={line.id} className="p-8 bg-white border border-gray-100 rounded-[2.5rem] shadow-sm hover:shadow-md transition-shadow group/line">
                                {isEditing ? (
                                  <div className="space-y-6">
                                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                                      <div className="space-y-1">
                                        <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Name</label>
                                        <input className="w-full border border-blue-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm" value={line.name} onChange={e => handleUpdateBudgetLine(line.id, { name: e.target.value })} />
                                      </div>
                                      <div className="space-y-1">
                                        <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Work Budget</label>
                                        <EuropeanNumberInput className="w-full border border-blue-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm" value={line.workCost} onChange={val => handleUpdateBudgetLine(line.id, { workCost: val })} />
                                      </div>
                                      {user?.roles?.some(r => ['admin', 'accountant'].includes(r.toLowerCase())) && (
                                        <div className="space-y-1">
                                          <label className="text-[9px] font-black text-amber-600 uppercase tracking-widest ml-1">Estimated Budget</label>
                                          <EuropeanNumberInput className="w-full border border-amber-200 rounded-xl px-4 py-2.5 text-sm font-black shadow-sm bg-amber-50/30" value={line.estimatedCost} onChange={val => handleUpdateBudgetLine(line.id, { estimatedCost: val })} />
                                        </div>
                                      )}
                                      <div className="flex items-end justify-between gap-4">
                                        <label className="flex items-center gap-2 cursor-pointer mb-2">
                                          <input type="checkbox" checked={line.isHidden} onChange={e => handleUpdateBudgetLine(line.id, { isHidden: e.target.checked })} />
                                          <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Hidden</span>
                                        </label>
                                        <button onClick={() => setEditingBudgetLineId(null)} className="bg-blue-600 text-white px-8 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 transition shadow-lg">Done</button>
                                      </div>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex flex-col space-y-8">
                                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-gray-50">
                                      <div className="space-y-2">
                                        <div className="flex items-center gap-3">
                                          <h4 className="text-lg font-black text-gray-900 uppercase tracking-tight">{line.name}</h4>
                                          {line.isHidden && <span className="bg-amber-100 text-amber-600 text-[8px] font-black px-2 py-0.5 rounded uppercase tracking-widest border border-amber-200">Hidden from Producers</span>}
                                        </div>
                                        <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
                                          <div className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Work Budget: <span className="text-gray-900 font-black ml-1">€{(line.workCost || 0).toLocaleString('de-DE', { minimumFractionDigits: 2 })}</span></div>
                                          {user?.roles?.some(r => ['admin', 'accountant'].includes(r.toLowerCase())) && line.estimatedCost && (
                                            <div className="text-[10px] font-black text-amber-600 uppercase tracking-widest">Est. Budget: <span className="text-amber-900 font-black ml-1">€{line.estimatedCost.toLocaleString('de-DE', { minimumFractionDigits: 2 })}</span></div>
                                          )}
                                          <div className="text-[9px] font-bold text-gray-300 uppercase tracking-widest">(Incurred: €{actualExpensesTotal.toLocaleString('de-DE', { minimumFractionDigits: 2 })} Exp + €{actualCrewTotal.toLocaleString('de-DE', { minimumFractionDigits: 2 })} Crew)</div>
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-8">
                                        <div className="text-right">
                                          <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Incurred</span>
                                          <span className="text-xl font-black text-gray-900">€{actualLineTotal.toLocaleString('de-DE', { minimumFractionDigits: 2 })}</span>
                                        </div>
                                        <div className="text-right">
                                          <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Variance</span>
                                          <span className={`text-xl font-black ${variance >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                            €{variance.toLocaleString('de-DE', { minimumFractionDigits: 2 })}
                                          </span>
                                        </div>
                                        <div className="flex items-center gap-1 opacity-0 group-hover/line:opacity-100 transition-opacity ml-4">
                                          <button onClick={() => { setEditingBudgetLineId(line.id); }} className="p-2 text-gray-300 hover:text-blue-500 transition-colors"><Edit3 size={18} /></button>
                                          <button onClick={() => handleDeleteBudgetLine(line.id)} className="p-2 text-gray-300 hover:text-red-500 transition-colors"><Trash2 size={18} /></button>
                                        </div>
                                      </div>
                                    </div>

                                    {/* Associated Expenses List */}
                                    <div className="space-y-3">
                                      {(selectedProject.expenses || []).filter(exp => exp.budgetLineId === line.id).length === 0 ? (
                                        <p className="text-[10px] font-bold text-gray-300 uppercase tracking-widest text-center py-4 bg-gray-50/50 rounded-2xl border-2 border-dashed border-gray-50">No expenses recorded against this line item.</p>
                                      ) : (
                                        <div className="grid grid-cols-1 gap-2">
                                          {(selectedProject.expenses || []).filter(exp => exp.budgetLineId === line.id).map(exp => (
                                            <div key={exp.id} className="flex justify-between items-center p-4 bg-gray-50/50 rounded-2xl border border-gray-100 hover:bg-white transition-colors group/expense">
                                              <div className="flex items-center gap-4">
                                                <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-amber-600 border border-gray-100 shadow-sm"><ShoppingBag size={18} /></div>
                                                <div>
                                                  <div className="text-[11px] font-black text-gray-900 uppercase tracking-tight">{exp.vendor}</div>
                                                  <div className="text-[9px] text-gray-400 font-bold uppercase tracking-tighter">{exp.description || 'No description'} • {new Date(exp.date).toLocaleDateString()}</div>
                                                </div>
                                              </div>
                                              <div className="flex items-center gap-6">
                                                <div className="text-right">
                                                  <span className="text-[11px] font-black text-gray-900">€{exp.amount.toLocaleString('de-DE', { minimumFractionDigits: 2 })}</span>
                                                </div>
                                                <div className="flex items-center gap-1 opacity-0 group-hover/expense:opacity-100 transition-opacity">
                                                  <button onClick={() => { setEditingExpenseId(exp.id); setIsAddingExpense(true); setNewExpense({...exp, description: exp.description || '', date: exp.date.split('T')[0], budgetLineId: exp.budgetLineId?.toString() || '', amount: exp.amount.toString()}); }} className="p-1.5 text-gray-300 hover:text-blue-500 transition-colors">
<Edit3 size={14} /></button>
                                                  <button onClick={() => handleDeleteExpense(exp.id)} className="p-1.5 text-gray-300 hover:text-red-500 transition-colors"><Trash2 size={14} /></button>
                                                </div>
                                              </div>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}

                    {/* Unlinked Expenses */}
                    {selectedProject.expenses.filter(exp => !exp.budgetLineId).length > 0 && (
                      <div className="space-y-6">
                        <h5 className="flex items-center gap-3 text-xs font-black text-gray-400 uppercase tracking-[0.3em] border-l-4 border-gray-300 pl-4 ml-2 bg-gray-50/50 py-2 rounded-r-xl">General Project Expenses (Unlinked)</h5>
                        <div className="ml-6 border-l border-gray-100 pl-6 space-y-2">
                          {selectedProject.expenses.filter(exp => !exp.budgetLineId).map(exp => (
                            <div key={exp.id} className="flex justify-between items-center p-4 bg-white border border-gray-100 rounded-[2rem] shadow-sm hover:shadow-md transition group/expense">
                              <div className="flex items-center gap-4">
                                <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-400 border border-gray-100 shadow-sm"><Package size={18} /></div>
                                <div>
                                  <div className="text-[11px] font-black text-gray-900 uppercase tracking-tight">{exp.vendor}</div>
                                  <div className="text-[9px] text-gray-400 font-bold uppercase tracking-tighter">{exp.description || 'No description'} • {new Date(exp.date).toLocaleDateString()}</div>
                                </div>
                              </div>
                              <div className="flex items-center gap-6">
                                <div className="text-right">
                                  <span className="text-[11px] font-black text-gray-900">€{exp.amount.toLocaleString('de-DE', { minimumFractionDigits: 2 })}</span>
                                </div>
                                <div className="flex items-center gap-1 opacity-0 group-hover/expense:opacity-100 transition-opacity">
                                  <button onClick={() => { setEditingExpenseId(exp.id); setIsAddingExpense(true); setNewExpense({...exp, description: exp.description || '', date: exp.date.split('T')[0], budgetLineId: exp.budgetLineId?.toString() || '', amount: exp.amount.toString()}); }} className="p-1.5 text-gray-300 hover:text-blue-500 transition-colors">
<Edit3 size={14} /></button>
                                  <button onClick={() => handleDeleteExpense(exp.id)} className="p-1.5 text-gray-300 hover:text-red-500 transition-colors"><Trash2 size={14} /></button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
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
          <div className="bg-white rounded-[3rem] shadow-2xl w-full max-w-md p-10 border border-white/20 animate-in zoom-in-95 duration-300">
            <div className="flex justify-between items-center mb-10">
              <h3 className="text-2xl font-black text-gray-900 uppercase tracking-tighter border-l-8 border-blue-600 pl-5">New Production</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-300 hover:text-gray-600 transition-colors"><X size={28} /></button>
            </div>
            <form onSubmit={handleCreateProject} className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Project Identifier</label>
                <input required placeholder="E.G. SUMMER MUSIC FESTIVAL" className="w-full border-none bg-gray-50 rounded-2xl px-6 py-4 text-sm outline-none focus:ring-2 focus:ring-blue-500 transition shadow-inner font-bold uppercase tracking-tight shadow-sm" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} />
              </div>
              <div className="grid grid-cols-1 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Client Entity</label>
                  <select 
                    className="w-full border-none bg-gray-50 rounded-2xl px-6 py-4 text-xs outline-none focus:ring-2 focus:ring-blue-500 transition shadow-inner font-bold uppercase"
                    value={formData.clientId}
                    onChange={(e) => setFormData({...formData, clientId: e.target.value})}
                  >
                    <option value="">No Client Linked</option>
                    {(allCompanies || []).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Operating Location</label>
                <LocationInput value={formData.location} onChange={(val) => setFormData({...formData, location: val})} placeholder="STUDIO, CITY OR VENUE" className="w-full border-none bg-gray-50 rounded-2xl px-6 py-4 text-sm outline-none focus:ring-2 focus:ring-blue-500 transition shadow-inner font-bold shadow-sm" />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Mission Scope</label>
                <textarea placeholder="DESCRIBE THE PRODUCTION REQUIREMENTS..." className="w-full border-none bg-gray-50 rounded-2xl px-6 py-4 text-sm resize-none outline-none focus:ring-2 focus:ring-blue-500 transition shadow-inner h-32 leading-relaxed shadow-sm font-medium" value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})} />
              </div>
              <div className="flex gap-4 pt-4">
                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 px-8 py-4 text-xs font-black text-gray-400 hover:text-gray-600 transition uppercase tracking-widest">Cancel</button>
                <button type="submit" className="flex-1 bg-gray-900 text-white rounded-2xl py-4 font-black uppercase text-xs tracking-[0.2em] shadow-xl shadow-gray-200 hover:bg-black transition-all hover:-translate-y-0.5">Initialize File</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {loading ? (
        <div className="text-center py-40"><div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent mb-6"></div><div className="text-gray-400 font-black uppercase tracking-[0.3em] text-[10px] animate-pulse">Syncing Production Cloud...</div></div>
      ) : sortedProjects.length === 0 ? (
        <div className="text-center py-40 bg-white rounded-[3rem] border-4 border-dashed border-gray-50 text-gray-300"><FolderOpen size={64} className="mx-auto mb-6 opacity-20" /><div className="text-xl font-black uppercase tracking-[0.2em]">No Records found</div><p className="text-xs font-bold uppercase mt-2 tracking-widest opacity-50">Refine your search or create a new entry.</p></div>
      ) : viewMode === 'tile' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
          {sortedProjects.map(project => {
            const { currentPhase, milestones } = getProjectTimelineInsights(project);
            return (
              <div key={project.id} className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-gray-100 hover:shadow-2xl hover:shadow-blue-500/10 hover:-translate-y-2 transition-all duration-500 group flex flex-col relative overflow-hidden">
                <div className="absolute top-0 right-0 w-24 h-24 bg-blue-50/50 -mr-12 -mt-12 rounded-full transition-transform duration-700 group-hover:scale-[3] pointer-events-none" />
                <div className="flex justify-between items-start mb-4 relative z-10">
                  <div className="flex-1 mr-4">
                    <h3 className="font-black text-gray-900 group-hover:text-blue-600 transition-colors duration-300 line-clamp-2 text-xl uppercase tracking-tighter leading-tight cursor-pointer" onClick={() => handleViewDetails(project.id)}>{project.name}</h3>
                    <div className="flex items-center gap-1.5 text-[10px] text-gray-400 mt-2 font-black uppercase tracking-widest"><MapPin size={12} className="text-red-400" /> {project.location || 'GLOBAL'}</div>
                  </div>                  <div className="flex gap-2">
                    <button onClick={() => toggleArchiveProject(project)} title={project.archived ? "Restore" : "Archive"} className="p-2 text-gray-300 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all duration-300">{project.archived ? <RotateCcw size={20} /> : <Archive size={20} />}</button>
                  </div>
                </div>
                
                <div className="flex flex-wrap gap-2 mt-2 mb-4 relative z-10 min-h-[1.5rem]">
                  {project.tags.map(tag => <span key={tag} className="bg-blue-50/50 text-blue-600 border border-blue-100 px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-tighter">{tag}</span>)}
                  {project.tags.length === 0 && <span className="text-[9px] text-gray-200 font-black uppercase tracking-[0.2em] italic mt-1">Untitled Category</span>}
                </div>

                <div className="space-y-4 mb-8 flex-1 relative z-10">
                  {currentPhase && (
                    <div className="bg-blue-600 text-white px-4 py-2 rounded-xl shadow-lg shadow-blue-100 animate-pulse">
                      <div className="text-[8px] font-black uppercase tracking-[0.2em] opacity-80">Current Phase</div>
                      <div className="text-xs font-black uppercase tracking-widest">{currentPhase}</div>
                    </div>
                  )}
                  
                  {milestones.length > 0 && (
                    <div className="grid grid-cols-2 gap-2">
                      {milestones.map((m, idx) => (
                        <div key={idx} className="bg-gray-50 border border-gray-100 p-2 rounded-xl">
                          <div className="text-[7px] font-black text-gray-400 uppercase tracking-widest">{m.label}</div>
                          <div className="text-[10px] font-black text-gray-700 uppercase">{m.date}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="text-sm text-gray-500 line-clamp-3 leading-relaxed font-medium">
                    {project.description || 'Internal production notes remain confidential.'}
                  </div>
                  </div>

                  {(() => {
                  const { openPositions, fillPercentage } = getProjectMetrics(project);
                  return (
                    <div className="mb-6 relative z-10 space-y-2">
                      <div className="flex justify-between items-end">
                        <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Crewing Status</span>
                        <span className={`text-[10px] font-black uppercase tracking-widest ${openPositions > 0 ? 'text-amber-600' : 'text-green-600'}`}>
                          {openPositions} OPEN POSITIONS
                        </span>
                      </div>
                      <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden shadow-inner border border-gray-50">
                        <div 
                          className={`h-full transition-all duration-1000 ${fillPercentage === 100 ? 'bg-green-500' : 'bg-blue-600 shadow-[0_0_10px_rgba(37,99,235,0.4)]'}`}
                          style={{ width: `${fillPercentage}%` }}
                        />
                      </div>
                      <div className="text-right text-[8px] font-black text-gray-300 uppercase tracking-[0.2em]">{fillPercentage}% FILLED</div>
                    </div>
                  );
                  })()}

                  <div className="flex justify-between items-center pt-6 border-t border-gray-50 relative z-10">                  <div className="flex flex-col">
                    <span className="text-[8px] text-gray-300 font-black uppercase tracking-[0.2em] mb-1">Production Stage</span>
                    <span className={`text-[9px] font-black px-3 py-1 rounded-full uppercase tracking-widest border shadow-sm ${project.status === 'Lead' ? 'bg-purple-50 text-purple-600 border-purple-100' : project.status === 'In Progress' ? 'bg-green-50 text-green-600 border-green-100' : 'bg-blue-50 text-blue-600 border-blue-100'}`}>{project.status}</span>
                  </div>
                  <button onClick={() => handleViewDetails(project.id)} className="px-6 py-3 bg-gray-50 text-blue-600 text-[10px] font-black uppercase tracking-[0.2em] rounded-xl hover:bg-blue-600 hover:text-white transition-all duration-300 shadow-sm border border-gray-100 hover:shadow-blue-200">Inspect</button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead className="bg-gray-50/50 text-[10px] font-black text-gray-400 uppercase tracking-[0.3em] border-b border-gray-100">
              <tr>
                <th className="px-10 py-6">Production Identity</th>
                <th className="px-8 py-6">Timeline & Current Phase</th>
                <th className="px-8 py-6">Milestones & Tags</th>
                <th className="px-8 py-6">Crewing</th>
                <th className="px-10 py-6 text-right">Operations</th>              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {sortedProjects.map(project => {
                const { currentPhase, milestones } = getProjectTimelineInsights(project);
                return (
                  <tr key={project.id} className="hover:bg-blue-50/10 transition-colors group">
                    <td className="px-10 py-8">
                      <button onClick={() => handleViewDetails(project.id)} className="font-black text-gray-900 hover:text-blue-600 transition-colors text-lg uppercase tracking-tighter">{project.name}</button>
                      <div className="flex items-center gap-2 text-[10px] text-gray-400 mt-1.5 font-bold uppercase tracking-widest italic"><MapPin size={10} className="text-red-300" /> {project.location || 'REMOTE'}</div>
                    </td>
                    <td className="px-8 py-8">
                      <div className="space-y-3">
                        {currentPhase && (
                          <div className="text-[9px] font-black text-blue-600 uppercase tracking-widest flex items-center gap-2 bg-blue-50 px-2 py-1 rounded-lg w-fit shadow-sm">
                            <div className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />
                            {currentPhase}
                          </div>
                        )}
                        <div className="text-[10px] font-bold text-gray-400 uppercase tracking-tight">
                          {formatDate(project.startDate)} — {formatDate(project.endDate)}
                        </div>
                      </div>
                    </td>
                    <td className="px-8 py-8">
                      <div className="space-y-4">
                        <div className="flex flex-wrap gap-2">
                          {milestones.map((m, idx) => (
                            <div key={idx} className="text-[8px] font-black text-gray-400 uppercase tracking-tighter border border-gray-100 px-2 py-0.5 rounded bg-gray-50">
                              {m.label}: <span className="text-gray-900">{m.date}</span>
                            </div>
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {project.tags.map(tag => <span key={tag} className="bg-white text-gray-400 border border-gray-200 px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-tighter shadow-sm">{tag}</span>)}
                        </div>
                      </div>
                      </td>
                      <td className="px-8 py-8">
                      {(() => {
                        const { openPositions, fillPercentage } = getProjectMetrics(project);
                        return (
                          <div className="w-32 space-y-1.5">
                            <div className="flex justify-between items-center text-[8px] font-black uppercase tracking-widest">
                              <span className="text-gray-400">Filled</span>
                              <span className={openPositions > 0 ? 'text-amber-600' : 'text-green-600'}>{fillPercentage}%</span>
                            </div>
                            <div className="w-full bg-gray-100 h-1.5 rounded-full overflow-hidden border border-gray-50 shadow-inner">
                              <div 
                                className={`h-full transition-all duration-1000 ${fillPercentage === 100 ? 'bg-green-500' : 'bg-blue-600'}`}
                                style={{ width: `${fillPercentage}%` }}
                              />
                            </div>
                            <div className="text-[7px] font-black text-gray-300 uppercase tracking-tighter text-right">{openPositions} OPEN</div>
                          </div>
                        );
                      })()}
                      </td>
                      <td className="px-10 py-8 text-right">                      <div className="flex justify-end gap-3 opacity-0 group-hover:opacity-100 transition-all duration-300">
                        <button onClick={() => handleViewDetails(project.id)} className="p-3 text-blue-600 hover:bg-blue-100 rounded-2xl transition-colors shadow-sm bg-white" title="Open File"><FolderOpen size={20} /></button>
                        <button onClick={() => toggleArchiveProject(project)} className="p-3 text-gray-400 hover:bg-gray-100 rounded-2xl transition-colors shadow-sm bg-white">{project.archived ? <RotateCcw size={20} /> : <Archive size={20} />}</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default ProjectDashboard;
