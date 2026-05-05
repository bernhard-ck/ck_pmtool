import React, { useEffect, useState, useCallback, useRef } from 'react';
import axios from 'axios';
import PhoneInput from 'react-phone-number-input';
import 'react-phone-number-input/style.css';
import { 
  UserPlus, Mail, Phone, UserCheck, X, Search, Tag as TagIcon, 
  Trash2, Edit3, FileText, Truck, IdCard, ChefHat, 
  Plus, LayoutGrid, List as ListIcon, ArrowUpDown, Archive, RotateCcw,
  Cake, Fingerprint, CreditCard, Home, Globe, Share2, MapPin, Check, Briefcase, Building2, Star, DollarSign, ShieldAlert
} from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { API_URL } from '../api';

interface CrewEmail { id?: number; label: string; email: string; }
interface CrewPhone { id?: number; label: string; number: string; }
interface CrewAddress { id?: number; label: string; street: string; city: string; postalCode: string; country: string; isHomebase: boolean; }
interface CrewSocial { id?: number; platform: string; handle: string; url?: string; }
interface CrewWebsite { id?: number; label: string; url: string; }

interface RateCard {
  id?: number;
  title?: string;
  rate8hr?: number;
  rate10hr?: number;
  rate12hr?: number;
  travelDayRate?: number;
  buyoutRate?: number;
  mileageRate?: number;
  validFrom?: string;
  validUntil?: string;
}

interface CrewMember {
  id: number;
  firstName: string;
  middleName?: string;
  lastName: string;
  displayName?: string;
  pronouns?: string;
  birthday?: string;
  type: 'INTERNAL' | 'FREELANCER' | 'PARTNER_STAFF';
  archived: boolean;
  rating: number;
  emails: CrewEmail[];
  phones: CrewPhone[];
  addresses: CrewAddress[];
  socials: CrewSocial[];
  websites: CrewWebsite[];
  note?: string;
  categories: { id: number; name: string }[];
  skills: { id: number; name: string }[];
  passportNumber?: string;
  idNumber?: string;
  licensePlate?: string;
  driversLicense: string[];
  dietary?: string;
  clothingSize?: string;
  documents: any[];
  rateCards: RateCard[];
  createdAt: string;
}

const AutocompleteInput: React.FC<{
  label: string; placeholder: string; suggestions: string[]; onSelect: (val: string) => void; icon: React.ReactNode;
}> = ({ label, placeholder, suggestions, onSelect, icon }) => {
  const [value, setValue] = useState('');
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
    <div className="space-y-2 relative" ref={wrapperRef}>
      <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] flex items-center gap-2">{icon} {label}</h4>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500" placeholder={placeholder} value={value} onChange={(e) => { setValue(e.target.value); setIsOpen(true); }} onFocus={() => setIsOpen(true)} />
          {isOpen && filtered.length > 0 && (
            <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-xl max-h-40 overflow-y-auto">
              {filtered.map((s, i) => (<button key={i} type="button" className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50" onClick={() => { onSelect(s); setValue(''); setIsOpen(false); }}>{s}</button>))}
            </div>
          )}
        </div>
        <button type="button" onClick={() => { if(value) { onSelect(value); setValue(''); } }} className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"><Plus size={18} /></button>
      </div>
    </div>
  );
};

type CrewTab = 'overview' | 'contact' | 'personnel' | 'professional' | 'corporate' | 'financials';

const parseNum = (val: any) => typeof val === 'string' ? parseFloat(val.replace(',', '.')) || 0 : Number(val || 0);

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

const CrewList: React.FC = () => {
  const { user } = useAuth();
  const hasSensitiveAccess = user?.roles?.some(r => ['admin', 'accountant', 'producer', 'external producer'].includes(r.toLowerCase()));
  const [crew, setCrew] = useState<CrewMember[]>([]);
  const [globalCats, setGlobalCats] = useState<string[]>([]);
  const [globalSkills, setGlobalSkills] = useState<string[]>([]);
  const [allCompanies, setAllCompanies] = useState<any[]>([]);
  const [, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'tile' | 'list'>('tile');
  const [searchTerm, setSearchTerm] = useState('');
  const [companySearchTerm, setCompanySearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('All');
  const [filterCategory, setFilterCategory] = useState<string>('All');
  const [filterSkill, setFilterSkill] = useState<string>('All');
  const [filterLicense, setFilterLicense] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'name' | 'type' | 'date'>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [showArchived, setShowArchived] = useState(false);
  
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(20);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<CrewTab>('overview');
  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedMember, setSelectedMember] = useState<CrewMember | null>(null);

  const initialFormState = {
    firstName: '', middleName: '', lastName: '', displayName: '', pronouns: '', birthday: '', type: 'INTERNAL' as 'INTERNAL' | 'FREELANCER' | 'PARTNER_STAFF',
    emails: [{ label: 'Work', email: '' }],
    phones: [{ label: 'Mobile', number: '' }],
    addresses: [{ label: 'Home', street: '', city: '', postalCode: '', country: 'Belgium', isHomebase: true }],
    socials: [{ platform: 'Instagram', handle: '' }],
    websites: [{ label: 'Portfolio', url: '' }],
    note: '', categories: [] as string[], skills: [] as string[], companies: [] as number[], rating: 0,
    passportNumber: '', idNumber: '', licensePlate: '', driversLicense: [] as string[], dietary: '', clothingSize: '',
    rateCards: [] as RateCard[]
  };

  const [formData, setFormData] = useState(initialFormState);

  const fetchCrew = useCallback(async () => {
    setLoading(true);
    try {
      const [crewRes, catRes, skillRes, compRes] = await Promise.all([
        axios.get(`${API_URL}/api/crew`, { 
          params: { 
            search: searchTerm, 
            type: filterType, 
            category: filterCategory, 
            skill: filterSkill, 
            license: filterLicense,
            archived: showArchived 
          } 
        }),
        axios.get(`${API_URL}/api/settings/categories`),
        axios.get(`${API_URL}/api/settings/skills`),
        axios.get(`${API_URL}/api/companies`)
      ]);
      setCrew(crewRes.data);
      setGlobalCats((catRes.data || []).map((c: any) => c.name));
      setGlobalSkills((skillRes.data || []).map((s: any) => s.name));
      setAllCompanies(compRes.data);
    } catch (error) { console.error(error); } finally { setLoading(false); }
  }, [searchTerm, filterType, filterCategory, filterSkill, filterLicense, showArchived]);

  useEffect(() => { setCurrentPage(1); }, [searchTerm, filterType, filterCategory, filterSkill, filterLicense, showArchived]);
  useEffect(() => { fetchCrew(); }, [fetchCrew]);

  const handleCreateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const createData = {
        ...formData,
        emails: (formData.emails || []).filter(e => e.email),
        phones: (formData.phones || []).filter(p => p.number),
        addresses: (formData.addresses || []).filter(a => a.street || a.city),
        socials: (formData.socials || []).filter(s => s.handle),
        websites: (formData.websites || []).filter(w => w.url),
        rateCards: (formData.rateCards || []).map(rc => ({
          ...rc,
          rate8hr: parseNum(rc.rate8hr),
          rate10hr: parseNum(rc.rate10hr),
          rate12hr: parseNum(rc.rate12hr),
          travelDayRate: parseNum(rc.travelDayRate),
          buyoutRate: parseNum(rc.buyoutRate),
          mileageRate: parseNum(rc.mileageRate),
          validFrom: rc.validFrom || null,
          validUntil: rc.validUntil || null
        }))
      };
      await axios.post(`${API_URL}/api/crew`, createData);
      setIsModalOpen(false);
      setFormData(initialFormState);
      fetchCrew();
    } catch (error) { alert('Error creating member.'); }
  };

  const handleUpdateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMember) return;
    try {
      const updateData = {
        ...formData,
        emails: (formData.emails || []).filter(e => e.email),
        phones: (formData.phones || []).filter(p => p.number),
        addresses: (formData.addresses || []).filter(a => a.street || a.city),
        socials: (formData.socials || []).filter(s => s.handle),
        websites: (formData.websites || []).filter(w => w.url),
        companies: formData.companies,
        rateCards: (formData.rateCards || []).map(rc => ({
          ...rc,
          rate8hr: parseNum(rc.rate8hr),
          rate10hr: parseNum(rc.rate10hr),
          rate12hr: parseNum(rc.rate12hr),
          travelDayRate: parseNum(rc.travelDayRate),
          buyoutRate: parseNum(rc.buyoutRate),
          mileageRate: parseNum(rc.mileageRate),
          validFrom: rc.validFrom || null,
          validUntil: rc.validUntil || null
        }))
      };
      await axios.put(`${API_URL}/api/crew/${selectedMember.id}`, updateData);
      setIsEditMode(false);
      fetchCrew();
      const res = await axios.get(`${API_URL}/api/crew`);
      const updated = (res.data || []).find((m: any) => m.id === selectedMember.id);
      if (updated) openDetails(updated);
    } catch (error) { alert('Update failed.'); }
  };

  const openDetails = (member: CrewMember) => {
    setSelectedMember(member);
    setFormData({
      firstName: member.firstName, middleName: member.middleName || '', lastName: member.lastName, displayName: member.displayName || '', pronouns: member.pronouns || '',
      birthday: member.birthday ? member.birthday.split('T')[0] : '', type: member.type,
      emails: (member.emails || []).length > 0 ? (member.emails || []).map(e => ({ label: e.label, email: e.email })) : [{ label: 'Work', email: '' }],
      phones: (member.phones || []).length > 0 ? (member.phones || []).map(p => ({ label: p.label, number: p.number })) : [{ label: 'Mobile', number: '' }],
      addresses: (member.addresses || []).length > 0 ? (member.addresses || []).map(a => ({ label: a.label, street: a.street, city: a.city, postalCode: a.postalCode, country: a.country, isHomebase: a.isHomebase })) : [{ label: 'Home', street: '', city: '', postalCode: '', country: 'Belgium', isHomebase: true }],
      socials: (member.socials || []).length > 0 ? (member.socials || []).map(s => ({ platform: s.platform, handle: s.handle, url: s.url })) : [{ platform: 'Instagram', handle: '' }],
      websites: (member.websites || []).length > 0 ? (member.websites || []).map(w => ({ label: w.label, url: w.url })) : [{ label: 'Portfolio', url: '' }],
      note: member.note || '', 
      categories: (member.categories || []).map(c => c.name), 
      skills: (member.skills || []).map(s => s.name),
      companies: (member as any).companies?.map((c: any) => c.id) || [],
      rating: member.rating || 0,
      passportNumber: member.passportNumber || '', idNumber: member.idNumber || '', licensePlate: member.licensePlate || '', 
      driversLicense: member.driversLicense || [], 
      dietary: member.dietary || '', clothingSize: member.clothingSize || '',
      rateCards: member.rateCards || []
    });
    setIsDetailsOpen(true);
    setIsEditMode(false);
    setActiveTab('overview');
  };

  const addItem = (field: 'emails' | 'phones' | 'addresses' | 'socials' | 'websites') => {
    const templates: any = { emails: { label: 'Work', email: '' }, phones: { label: 'Mobile', number: '' }, addresses: { label: 'Office', street: '', city: '', postalCode: '', country: 'Belgium', isHomebase: false }, socials: { platform: 'LinkedIn', handle: '' }, websites: { label: 'Company', url: '' } };
    setFormData({ ...formData, [field]: [...((formData[field] as any) || []), templates[field]] });
  };

  const addRateCard = () => {
    const newRC: RateCard = {
      title: '',
      rate8hr: 0, rate10hr: 0, rate12hr: 0,
      travelDayRate: 0, buyoutRate: 0, mileageRate: 0.5,
      validFrom: '', validUntil: ''
    };
    setFormData({ ...formData, rateCards: [...(formData.rateCards || []), newRC] });
  };

  const updateRateCard = (index: number, field: keyof RateCard, value: any) => {
    const newRCs = [...(formData.rateCards || [])];
    newRCs[index] = { ...newRCs[index], [field]: value };
    setFormData({ ...formData, rateCards: newRCs });
  };

  const removeRateCard = (index: number) => {
    setFormData({ ...formData, rateCards: (formData.rateCards || []).filter((_, i) => i !== index) });
  };

  const updateItem = (field: string, index: number, subfield: string, value: any) => {
    const list = [...((formData as any)[field] || [])];
    if (subfield === 'isHomebase' && value === true) list.forEach((a: any) => a.isHomebase = false);
    list[index][subfield] = value;
    setFormData({ ...formData, [field]: list });
  };

  const removeItem = (field: string, index: number) => {
    const list = [...((formData as any)[field] || [])];
    list.splice(index, 1);
    const initialItem = (initialFormState as any)[field][0];
    setFormData({ ...formData, [field]: list.length > 0 ? list : [initialItem] });
  };

  const toggleArchiveMember = async (member: CrewMember) => {
    try {
      await axios.put(`${API_URL}/api/crew/${member.id}`, { archived: !member.archived });
      fetchCrew();
      if (isDetailsOpen) setIsDetailsOpen(false);
    } catch (error) { alert('Failed.'); }
  };

  const handleDeleteMember = async (id: number) => {
    if (!window.confirm('Delete permanently?')) return;
    try {
      await axios.delete(`${API_URL}/api/crew/${id}`);
      setIsDetailsOpen(false);
      fetchCrew();
    } catch (error) { alert('Error.'); }
  };

  const sortedCrew = [...crew].sort((a, b) => {
    let comparison = 0;
    if (sortBy === 'name') comparison = (a.displayName || a.lastName).localeCompare(b.displayName || b.lastName);
    else if (sortBy === 'type') comparison = a.type.localeCompare(b.type);
    else comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    return sortDir === 'asc' ? comparison : -comparison;
  });

  const totalPages = Math.ceil(sortedCrew.length / itemsPerPage);
  const paginatedCrew = sortedCrew.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const toggleSort = (field: 'name' | 'type' | 'date') => {
    if (sortBy === field) setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    else { setSortBy(field); setSortDir('asc'); }
  };

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
        <div><h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">{showArchived ? <Archive size={24} className="text-gray-400" /> : <UserCheck size={24} className="text-blue-600" />} {showArchived ? 'Archived Crew' : 'Crew Database'}</h2><p className="text-sm text-gray-500">Personnel & Global Database</p></div>
        <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto">
          <div className="relative flex-1 min-w-[200px]"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} /><input type="text" placeholder="Search crew..." className="w-full pl-10 pr-4 py-2 bg-white border border-gray-200 rounded-lg shadow-sm text-sm outline-none focus:ring-2 focus:ring-blue-500 transition" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} /></div>
          
          <select className="text-sm bg-white border border-gray-200 rounded-lg px-3 py-2 shadow-sm outline-none font-bold text-gray-700" value={filterType} onChange={(e) => setFilterType(e.target.value)}>
            <option value="All">All Types</option>
            <option value="INTERNAL">Internal</option>
            <option value="FREELANCER">Freelancers</option>
            <option value="PARTNER_STAFF">Partners</option>
          </select>

          <select className="text-sm bg-white border border-gray-200 rounded-lg px-3 py-2 shadow-sm outline-none font-bold text-gray-700" value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
            <option value="All">All Groups</option>
            {(globalCats || []).map(c => <option key={c} value={c}>{c}</option>)}
          </select>

          <select className="text-sm bg-white border border-gray-200 rounded-lg px-3 py-2 shadow-sm outline-none font-bold text-gray-700" value={filterSkill} onChange={(e) => setFilterSkill(e.target.value)}>
            <option value="All">All Skills</option>
            {(globalSkills || []).map(s => <option key={s} value={s}>{s}</option>)}
          </select>

          <select className="text-sm bg-white border border-gray-200 rounded-lg px-3 py-2 shadow-sm outline-none font-bold text-gray-700" value={filterLicense} onChange={(e) => setFilterLicense(e.target.value)}>
            <option value="All">All Licenses</option>
            {['B', 'BE', 'C', 'CE', 'D'].map(l => <option key={l} value={l}>{l}</option>)}
          </select>

          <div className="flex bg-white border border-gray-200 rounded-md p-1 shadow-sm">
            <button onClick={() => setViewMode('tile')} className={`p-1.5 rounded ${viewMode === 'tile' ? 'bg-blue-50 text-blue-600' : 'text-gray-400'}`}><LayoutGrid size={18} /></button>
            <button onClick={() => setViewMode('list')} className={`p-1.5 rounded ${viewMode === 'list' ? 'bg-blue-50 text-blue-600' : 'text-gray-400'}`}><ListIcon size={18} /></button>
          </div>
          
          <button onClick={() => setShowArchived(!showArchived)} className={`px-4 py-2 rounded-md text-sm font-medium transition shadow-sm flex items-center gap-2 ${showArchived ? 'bg-gray-800 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>{showArchived ? <RotateCcw size={16} /> : <Archive size={16} />} {showArchived ? 'View Active' : 'View Archive'}</button>
          {!showArchived && <button onClick={() => { setFormData(initialFormState); setIsModalOpen(true); }} className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-blue-700 transition shadow-md font-bold text-sm"><UserPlus size={18} /> Add Crew</button>}
        </div>
      </div>

      {viewMode === 'tile' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {paginatedCrew.map((member) => (
            <div key={member.id} onClick={() => openDetails(member)} className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 hover:shadow-xl transition-all cursor-pointer group flex flex-col">
              <div className="flex justify-between items-start mb-4">
                <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 font-bold text-lg">{(member.firstName || '')[0]}{(member.lastName || '')[0]}</div>
                <div className="flex flex-col items-end gap-1">
                  <span className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase ${member.type === 'INTERNAL' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}`}>{member.type.replace('_', ' ')}</span>
                  <div className="flex gap-0.5">
                    {[1, 2, 3, 4, 5].map(star => (
                      <Star key={star} size={10} className={star <= (member.rating || 0) ? 'fill-amber-400 text-amber-400' : 'text-gray-200'} />
                    ))}
                  </div>
                </div>
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-1 group-hover:text-blue-600 transition-colors line-clamp-1">{member.displayName || `${member.firstName} ${member.lastName}`}</h3>
              <div className="space-y-1 mb-4 text-[10px] text-gray-400 font-medium italic">{member.pronouns && <span>{member.pronouns}</span>}{(member.addresses || []).find(a => a.isHomebase) && <div className="flex items-center gap-1"><MapPin size={10} className="text-red-300" /> {(member.addresses || []).find(a => a.isHomebase)?.city}</div>}</div>
              
              <div className="space-y-2 mb-6 flex-1 text-xs text-gray-500">
                {(member.emails || [])[0] && <div className="flex items-center gap-2"><Mail size={12} className="text-gray-300" /><span className="truncate">{(member.emails || [])[0].email}</span></div>}
                {(member.phones || [])[0] && <div className="flex items-center gap-2"><Phone size={12} className="text-gray-300" /><span>{(member.phones || [])[0].number}</span></div>}

                <div className="space-y-3 pt-3 mt-3 border-t border-gray-50">
                  {(member.categories || []).length > 0 && (
                    <div className="flex items-start gap-1.5">
                      <TagIcon size={10} className="text-gray-300 mt-0.5 shrink-0" />
                      <div className="flex flex-wrap gap-1">
                        {(member.categories || []).map(c => <span key={c.id} className="bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded-[4px] text-[7px] font-black uppercase tracking-tighter">{c.name}</span>)}
                      </div>
                    </div>
                  )}
                  {(member.skills || []).length > 0 && (
                    <div className="flex items-start gap-1.5">
                      <UserCheck size={10} className="text-blue-300 mt-0.5 shrink-0" />
                      <div className="flex flex-wrap gap-1">
                        {(member.skills || []).map(s => <span key={s.id} className="bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded-[4px] text-[7px] font-black uppercase tracking-tighter">{s.name}</span>)}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-2 pt-3 mt-1">
                  {(member.driversLicense || []).length > 0 && (
                    <div className="flex items-center gap-1.5" title="Drivers License">
                      <IdCard size={12} className="text-blue-400" />
                      <span className="text-[10px] font-bold text-gray-600">{(member.driversLicense || []).join(', ')}</span>
                    </div>
                  )}
                </div>
              </div>

            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead className="bg-gray-50 text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-100">
              <tr>
                <th className="px-6 py-4 cursor-pointer hover:text-blue-600 transition-colors" onClick={() => toggleSort('name')}>
                  <div className="flex items-center gap-2">Name {sortBy === 'name' && <ArrowUpDown size={12} className={sortDir === 'desc' ? 'rotate-180' : ''} />}</div>
                </th>
                <th className="px-6 py-4 cursor-pointer hover:text-blue-600 transition-colors" onClick={() => toggleSort('type')}>
                  <div className="flex items-center gap-2">Type {sortBy === 'type' && <ArrowUpDown size={12} className={sortDir === 'desc' ? 'rotate-180' : ''} />}</div>
                </th>
                <th className="px-6 py-4">Groups & Skills</th>
                <th className="px-6 py-4">Contact</th>
                <th className="px-6 py-4 cursor-pointer hover:text-blue-600 transition-colors text-right" onClick={() => toggleSort('date')}>
                  <div className="flex items-center justify-end gap-2">Added {sortBy === 'date' && <ArrowUpDown size={12} className={sortDir === 'desc' ? 'rotate-180' : ''} />}</div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {paginatedCrew.map((member) => (
                <tr key={member.id} onClick={() => openDetails(member)} className="hover:bg-blue-50/20 transition cursor-pointer">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="font-bold text-gray-900">{member.displayName || `${member.firstName} ${member.lastName}`}</div>
                      <div className="flex gap-0.5">
                        {[1, 2, 3, 4, 5].map(star => (
                          <Star key={star} size={8} className={star <= (member.rating || 0) ? 'fill-amber-400 text-amber-400' : 'text-gray-200'} />
                        ))}
                      </div>
                    </div>
                    <div className="text-[10px] text-gray-400 font-medium italic">{member.pronouns}</div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase ${member.type === 'INTERNAL' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}`}>{member.type.replace('_', ' ')}</span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="space-y-2">
                      {(member.categories || []).length > 0 && (
                        <div className="flex items-center gap-1.5">
                          <TagIcon size={8} className="text-gray-300 shrink-0" />
                          <div className="flex flex-wrap gap-1">
                            {(member.categories || []).map(c => <span key={c.id} className="bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded-[3px] text-[7px] font-black uppercase tracking-tighter">{c.name}</span>)}
                          </div>
                        </div>
                      )}
                      {(member.skills || []).length > 0 && (
                        <div className="flex items-center gap-1.5">
                          <UserCheck size={8} className="text-blue-300 shrink-0" />
                          <div className="flex flex-wrap gap-1">
                            {(member.skills || []).map(s => <span key={s.id} className="bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded-[3px] text-[7px] font-black uppercase tracking-tighter">{s.name}</span>)}
                          </div>
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-[11px] font-medium text-gray-600">{(member.emails || [])[0]?.email}</div>
                    <div className="text-[11px] font-medium text-gray-400">{(member.phones || [])[0]?.number}</div>
                  </td>
                  <td className="px-6 py-4 text-right text-[10px] font-mono font-bold text-gray-400">
                    {new Date(member.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex justify-center items-center gap-4 pt-4">
          <button 
            disabled={currentPage === 1} 
            onClick={() => setCurrentPage(p => p - 1)}
            className="p-2 rounded-lg border border-gray-200 text-gray-400 disabled:opacity-30 hover:bg-white hover:text-blue-600 transition shadow-sm"
          >
            <ArrowUpDown size={18} className="-rotate-90" />
          </button>
          <div className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
            Page {currentPage} of {totalPages}
          </div>
          <button 
            disabled={currentPage === totalPages} 
            onClick={() => setCurrentPage(p => p + 1)}
            className="p-2 rounded-lg border border-gray-200 text-gray-400 disabled:opacity-30 hover:bg-white hover:text-blue-600 transition shadow-sm"
          >
            <ArrowUpDown size={18} className="rotate-90" />
          </button>
        </div>
      )}

      {isDetailsOpen && selectedMember && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl overflow-hidden max-h-[95vh] flex flex-col animate-in zoom-in-95 duration-200">
            <div className="p-8 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
              <div className="flex items-center gap-5">
                <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center text-white font-bold text-2xl shadow-lg">{(formData.firstName || '')[0]}{(formData.lastName || '')[0]}</div>
                <div>
                  {isEditMode ? (
                    <div className="space-y-2">
                      <div className="flex gap-2">
                        <input className="text-2xl font-bold border-b border-blue-400 outline-none bg-transparent" placeholder="First" value={formData.firstName} onChange={e => setFormData({...formData, firstName: e.target.value})} />
                        <input className="text-2xl font-bold border-b border-blue-400 outline-none bg-transparent w-20" placeholder="Mid" value={formData.middleName} onChange={e => setFormData({...formData, middleName: e.target.value})} />
                        <input className="text-2xl font-bold border-b border-blue-400 outline-none bg-transparent" placeholder="Last" value={formData.lastName} onChange={e => setFormData({...formData, lastName: e.target.value})} />
                      </div>
                      <div className="flex gap-4">
                        <input className="text-sm font-medium border-b border-gray-300 outline-none bg-transparent flex-1" placeholder="Display Name" value={formData.displayName} onChange={e => setFormData({...formData, displayName: e.target.value})} />
                        <input className="text-sm font-medium border-b border-gray-300 outline-none bg-transparent w-24" placeholder="Pronouns" value={formData.pronouns} onChange={e => setFormData({...formData, pronouns: e.target.value})} />
                      </div>
                    </div>
                  ) : (
                    <>
                      <h3 className="text-3xl font-black text-gray-900 tracking-tight">{formData.displayName || `${formData.firstName} ${formData.lastName}`} <span className="text-lg font-medium text-gray-300 ml-2">{formData.pronouns}</span></h3>
                      <div className="text-[10px] text-gray-400 font-bold uppercase mt-1">{formData.firstName} {formData.middleName} {formData.lastName}</div>
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3">
                {!isEditMode && <button onClick={() => setIsEditMode(true)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-xl transition"><Edit3 size={20} /></button>}
                <button onClick={() => setIsDetailsOpen(false)} className="p-2 text-gray-400 hover:bg-gray-100 rounded-xl transition"><X size={24} /></button>
              </div>
            </div>

            <div className="flex border-b border-gray-100 bg-white sticky top-0 z-20 overflow-x-auto no-scrollbar px-4">
              {[
                { id: 'overview', label: 'Overview', icon: <FileText size={18} /> },
                { id: 'contact', label: 'Contact', icon: <Mail size={18} /> },
                { id: 'personnel', label: 'Personnel', icon: <IdCard size={18} /> },
                { id: 'professional', label: 'Professional', icon: <UserCheck size={18} /> },
                { id: 'corporate', label: 'Corporate', icon: <Briefcase size={18} /> },
                ...(hasSensitiveAccess ? [
                  { id: 'financials', label: 'Financials', icon: <DollarSign size={18} /> }
                ] : [])
              ].map(tab => (
                <button 
                  key={tab.id} 
                  onClick={() => { setActiveTab(tab.id as CrewTab); setIsEditMode(false); }}
                  className={`flex items-center gap-3 px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] transition-all border-b-4 whitespace-nowrap ${activeTab === tab.id ? 'border-blue-600 text-blue-600 bg-blue-50/20' : 'border-transparent text-gray-400 hover:text-gray-700 hover:bg-gray-50'}`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="p-10 overflow-y-auto flex-1 bg-white">
              {activeTab === 'overview' && (
                <div className="max-w-4xl space-y-12 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                    <div className="space-y-6">
                      <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2"><Fingerprint size={12} /> Basic Profile</h4>
                      <div className="space-y-4 bg-gray-50/50 p-8 rounded-[2.5rem] border border-gray-100 shadow-inner">
                        <div>
                          <label className="text-[9px] font-black text-gray-400 uppercase block mb-1">Contract Type</label>
                          {isEditMode ? (
                            <div className="space-y-4">
                              <select className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-bold uppercase" value={formData.type} onChange={e => setFormData({...formData, type: e.target.value as any})}><option value="INTERNAL">Internal</option><option value="FREELANCER">Freelancer</option><option value="PARTNER_STAFF">Partner Staff</option></select>
                              {hasSensitiveAccess && (
                                <div>
                                  <label className="text-[9px] font-black text-gray-400 uppercase block mb-2">Internal Rating</label>
                                  <div className="flex gap-2">
                                    {[1, 2, 3, 4, 5].map(star => (
                                      <button 
                                        key={star} 
                                        type="button"
                                        onClick={() => setFormData({...formData, rating: star})}
                                        className="transition-transform hover:scale-110"
                                      >
                                        <Star size={24} className={star <= formData.rating ? 'fill-amber-400 text-amber-400' : 'text-gray-200'} />
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="flex items-center gap-4">
                              <span className="text-sm font-black text-blue-600 uppercase tracking-tight bg-blue-50 px-3 py-1 rounded-lg">{formData.type.replace('_', ' ')}</span>
                              {hasSensitiveAccess && (
                                <div className="flex gap-1">
                                  {[1, 2, 3, 4, 5].map(star => (
                                    <Star key={star} size={16} className={star <= formData.rating ? 'fill-amber-400 text-amber-400' : 'text-gray-200'} />
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                        {hasSensitiveAccess && (
                          <div>
                            <label className="text-[9px] font-black text-gray-400 uppercase block mb-1 mt-4">Internal Notes</label>
                            {isEditMode ? (
                              <textarea className="w-full bg-white border border-gray-200 rounded-2xl px-4 py-3 text-sm resize-none h-32" value={formData.note} onChange={e => setFormData({...formData, note: e.target.value})} placeholder="Production notes, internal feedback..." />
                            ) : <p className="text-sm text-gray-600 leading-relaxed font-medium italic">{formData.note || 'No internal notes recorded.'}</p>}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="space-y-6">
                      <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2"><Cake size={12} /> Identification</h4>
                      <div className="space-y-6 bg-gray-50/50 p-8 rounded-[2.5rem] border border-gray-100 shadow-inner">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="text-[9px] font-black text-gray-400 uppercase block mb-1">Birthday</label>
                            {isEditMode ? <input type="date" className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-xs font-bold" value={formData.birthday} onChange={e => setFormData({...formData, birthday: e.target.value})} /> : <span className="text-sm font-bold text-gray-700">{formData.birthday || 'TBD'}</span>}
                          </div>
                          <div>
                            <label className="text-[9px] font-black text-gray-400 uppercase block mb-1">Pronouns</label>
                            {isEditMode ? <input className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-xs font-bold" value={formData.pronouns} onChange={e => setFormData({...formData, pronouns: e.target.value})} /> : <span className="text-sm font-bold text-gray-700">{formData.pronouns || '—'}</span>}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'contact' && (
                <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                    <div className="lg:col-span-7 space-y-10">
                      <div className="space-y-4">
                        <div className="flex justify-between items-center">
                          <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] flex items-center gap-2"><MapPin size={12} /> Locations & Homebase</h4>
                          {isEditMode && <button onClick={() => addItem('addresses')} className="text-[9px] font-black text-blue-600 uppercase hover:underline">+ Add New</button>}
                        </div>
                        <div className="grid grid-cols-1 gap-4">
                          {(formData.addresses || []).map((addr, i) => (
                            <div key={i} className={`p-6 rounded-[2rem] border transition ${addr.isHomebase ? 'bg-blue-50/30 border-blue-200 shadow-inner' : 'bg-white border-gray-100 shadow-sm'}`}>
                              {isEditMode ? (
                                <div className="space-y-4">
                                  <div className="flex justify-between items-center">
                                    <select className="text-[10px] font-black uppercase bg-gray-100 px-3 py-1.5 rounded-xl outline-none" value={addr.label} onChange={e => updateItem('addresses', i, 'label', e.target.value)}><option>Home</option><option>Office</option><option>Billing</option><option>Other</option></select>
                                    <div className="flex items-center gap-4">
                                      <label className="flex items-center gap-2 text-[10px] font-black uppercase cursor-pointer text-blue-600"><input type="checkbox" className="w-4 h-4 rounded" checked={addr.isHomebase} onChange={e => updateItem('addresses', i, 'isHomebase', e.target.checked)} /> Homebase</label>
                                      <button onClick={() => removeItem('addresses', i)} className="text-gray-300 hover:text-red-500 transition-colors"><Trash2 size={16} /></button>
                                    </div>
                                  </div>
                                  <input className="w-full border-b border-gray-200 text-sm py-2 bg-transparent font-bold outline-none focus:border-blue-500" placeholder="Street & Number" value={addr.street} onChange={e => updateItem('addresses', i, 'street', e.target.value)} />
                                  <div className="grid grid-cols-3 gap-4">
                                    <input className="border-b border-gray-200 text-sm py-2 bg-transparent outline-none" placeholder="Zip" value={addr.postalCode} onChange={e => updateItem('addresses', i, 'postalCode', e.target.value)} />
                                    <input className="border-b border-gray-200 text-sm py-2 bg-transparent outline-none" placeholder="City" value={addr.city} onChange={e => updateItem('addresses', i, 'city', e.target.value)} />
                                    <input className="border-b border-gray-200 text-sm py-2 bg-transparent outline-none" placeholder="Country" value={addr.country} onChange={e => updateItem('addresses', i, 'country', e.target.value)} />
                                  </div>
                                </div>
                              ) : (
                                <div className="flex justify-between items-start">
                                  <div>
                                    <div className="flex items-center gap-2 mb-2"><span className="text-[9px] font-black uppercase bg-gray-100 px-2 py-1 rounded text-gray-500 tracking-widest">{addr.label}</span> {addr.isHomebase && <span className="text-[9px] font-black uppercase text-blue-600 flex items-center gap-1.5 shadow-sm bg-white px-2 py-1 rounded-lg"><Home size={10} /> Homebase</span>}</div>
                                    <div className="text-base font-black text-gray-800 tracking-tight">{addr.street || '—'}</div>
                                    <div className="text-sm text-gray-500 font-bold mt-1 uppercase tracking-tight">{addr.postalCode} {addr.city}, {addr.country}</div>
                                  </div>
                                  {addr.street && (
                                    <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${addr.street} ${addr.city}`)}`} target="_blank" rel="noreferrer" className="p-3 bg-white border border-gray-100 rounded-2xl text-blue-600 hover:bg-blue-50 transition shadow-sm"><Globe size={18} /></a>
                                  )}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-8 mt-10 pt-10 border-t border-gray-100">
                        <div className="space-y-4">
                          <div className="flex justify-between items-center">
                            <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] flex items-center gap-2"><Share2 size={12} /> Socials</h4>
                            {isEditMode && <button onClick={() => addItem('socials')} className="text-[9px] font-black text-blue-600 uppercase hover:underline">+ New</button>}
                          </div>
                          <div className="space-y-3">
                            {(formData.socials || []).map((s, i) => (
                              <div key={i} className="flex gap-2">
                                {isEditMode ? (
                                  <div className="flex gap-2 w-full bg-gray-50 p-2 rounded-xl border border-gray-100">
                                    <select className="bg-transparent text-[10px] font-black uppercase outline-none" value={s.platform} onChange={e => updateItem('socials', i, 'platform', e.target.value)}><option>Instagram</option><option>LinkedIn</option><option>IMDb</option><option>Facebook</option><option>TikTok</option><option>Other</option></select>
                                    <input className="flex-1 bg-white border border-gray-100 rounded-lg px-2 py-1 text-xs" placeholder="@handle" value={s.handle} onChange={e => updateItem('socials', i, 'handle', e.target.value)} />
                                    <button onClick={() => removeItem('socials', i)} className="text-gray-300 hover:text-red-500"><X size={14} /></button>
                                  </div>
                                ) : s.handle && <div className="text-sm font-bold flex items-center gap-3 text-blue-600 bg-blue-50/50 p-3 rounded-2xl border border-blue-100/30"><span className="text-[9px] font-black text-gray-400 w-16 uppercase tracking-widest">{s.platform}</span> {s.handle}</div>}
                              </div>
                            ))}
                          </div>
                        </div>
                        <div className="space-y-4">
                          <div className="flex justify-between items-center">
                            <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] flex items-center gap-2"><Globe size={12} /> Web</h4>
                            {isEditMode && <button onClick={() => addItem('websites')} className="text-[9px] font-black text-blue-600 uppercase hover:underline">+ New</button>}
                          </div>
                          <div className="space-y-3">
                            {(formData.websites || []).map((w, i) => (
                              <div key={i} className="flex gap-2">
                                {isEditMode ? (
                                  <div className="flex gap-2 w-full bg-gray-50 p-2 rounded-xl border border-gray-100">
                                    <input className="w-16 bg-transparent text-[10px] font-black uppercase outline-none" value={w.label} onChange={e => updateItem('websites', i, 'label', e.target.value)} />
                                    <input className="flex-1 bg-white border border-gray-100 rounded-lg px-2 py-1 text-xs" placeholder="URL" value={w.url} onChange={e => updateItem('websites', i, 'url', e.target.value)} />
                                    <button onClick={() => removeItem('websites', i)} className="text-gray-300 hover:text-red-500"><X size={14} /></button>
                                  </div>
                                ) : w.url && <div className="text-sm font-bold flex items-center gap-3 text-blue-600 bg-blue-50/50 p-3 rounded-2xl border border-blue-100/30"><span className="text-[9px] font-black text-gray-400 w-16 uppercase tracking-widest">{w.label}</span> <a href={w.url} target="_blank" rel="noreferrer" className="truncate hover:underline">{w.url}</a></div>}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-5 space-y-10">
                      <div className="bg-gray-50/50 p-8 rounded-[2.5rem] border border-gray-100 shadow-inner space-y-8">
                        <h4 className="text-xs font-black uppercase tracking-[0.3em] border-b border-gray-200 pb-4 flex items-center gap-3 text-gray-900"><Mail size={16} className="text-blue-600" /> Electronic Mail</h4>
                        <div className="space-y-6">
                          {(formData.emails || []).map((e, i) => (
                            <div key={i}>
                              <span className="text-[9px] font-black text-gray-400 block uppercase mb-1 tracking-widest">{isEditMode ? <select className="bg-transparent outline-none" value={e.label} onChange={val => updateItem('emails', i, 'label', val.target.value)}><option>Work</option><option>Private</option><option>Other</option></select> : e.label}</span>
                              {isEditMode ? (
                                <div className="flex gap-2 items-center">
                                  <input className="flex-1 border border-gray-200 rounded-xl bg-white px-4 py-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500 transition shadow-sm" value={e.email} onChange={val => updateItem('emails', i, 'email', val.target.value)} />
                                  <button onClick={() => removeItem('emails', i)} className="text-gray-300 hover:text-red-500 p-2"><X size={16} /></button>
                                </div>
                              ) : <div className="text-sm font-black text-gray-800 tracking-tight">{e.email || '—'}</div>}
                            </div>
                          ))}
                          {isEditMode && <button onClick={() => addItem('emails')} className="w-full py-3 border-2 border-dashed border-gray-200 rounded-xl text-[10px] font-black text-blue-600 uppercase hover:bg-white transition">+ Register Email</button>}
                        </div>

                        <div className="pt-8 border-t border-gray-200">
                          <h4 className="text-xs font-black uppercase tracking-[0.3em] border-b border-gray-200 pb-4 mb-8 flex items-center gap-3 text-gray-900"><Phone size={16} className="text-blue-600" /> Voice & Telephony</h4>
                          <div className="space-y-6">
                            {(formData.phones || []).map((p, i) => (
                              <div key={i}>
                                <span className="text-[9px] font-black text-gray-400 block uppercase mb-1 tracking-widest">{isEditMode ? <select className="bg-transparent outline-none" value={p.label} onChange={val => updateItem('phones', i, 'label', val.target.value)}><option>Mobile</option><option>Office</option><option>Home</option></select> : p.label}</span>
                                {isEditMode ? (
                                  <div className="flex gap-2 items-center">
                                    <PhoneInput international defaultCountry="BE" value={p.number} onChange={val => updateItem('phones', i, 'number', val || '')} className="flex-1 text-sm border border-gray-200 rounded-xl bg-white px-4 py-1.5 shadow-sm font-bold" />
                                    <button onClick={() => removeItem('phones', i)} className="text-gray-300 hover:text-red-500 p-2"><X size={16} /></button>
                                  </div>
                                ) : <div className="text-sm font-black text-gray-800 tracking-tight">{p.number || '—'}</div>}
                              </div>
                            ))}
                            {isEditMode && <button onClick={() => addItem('phones')} className="w-full py-3 border-2 border-dashed border-gray-200 rounded-xl text-[10px] font-black text-blue-600 uppercase hover:bg-white transition">+ Register Phone</button>}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'personnel' && (
                <div className="max-w-4xl space-y-12 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                    <div className="space-y-8">
                      <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2"><CreditCard size={12} /> Legal & Travel Identification</h4>
                      {!hasSensitiveAccess ? (
                        <div className="bg-gray-50/50 p-8 rounded-[2.5rem] border border-dashed border-gray-200 flex flex-col items-center justify-center text-center">
                          <ShieldAlert size={24} className="text-gray-300 mb-2" />
                          <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">HR Records Restricted</p>
                        </div>
                      ) : (
                        <div className="space-y-6 bg-gray-50/50 p-8 rounded-[2.5rem] border border-gray-100 shadow-inner">
                          <div className="grid grid-cols-2 gap-6">
                            <div>
                              <label className="text-[9px] font-black text-gray-400 uppercase block mb-1">National ID / Registry</label>
                              {isEditMode ? <input className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-xs font-bold" value={formData.idNumber} onChange={e => setFormData({...formData, idNumber: e.target.value})} /> : <span className="text-sm font-bold text-gray-700">{formData.idNumber || '—'}</span>}
                            </div>
                            <div>
                              <label className="text-[9px] font-black text-gray-400 uppercase block mb-1">Passport Number</label>
                              {isEditMode ? <input className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-xs font-bold" value={formData.passportNumber} onChange={e => setFormData({...formData, passportNumber: e.target.value})} /> : <span className="text-sm font-bold text-gray-700">{formData.passportNumber || '—'}</span>}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="space-y-8">
                      <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2"><Truck size={12} /> Logistics & Vehicle</h4>
                      <div className="space-y-6 bg-gray-50/50 p-8 rounded-[2.5rem] border border-gray-100 shadow-inner">
                        <div>
                          <label className="text-[9px] font-black text-gray-400 uppercase block mb-1">Vehicle License Plate</label>
                          {isEditMode ? <input className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-xs font-bold" value={formData.licensePlate} onChange={e => setFormData({...formData, licensePlate: e.target.value})} /> : <span className="text-sm font-bold text-gray-700">{formData.licensePlate || '—'}</span>}
                        </div>
                      </div>
                    </div>
                    <div className="space-y-8">
                      <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2"><ChefHat size={12} /> Hospitality & Uniform</h4>
                      <div className="space-y-6 bg-gray-50/50 p-8 rounded-[2.5rem] border border-gray-100 shadow-inner">
                        <div className="grid grid-cols-2 gap-6">
                          <div>
                            <label className="text-[9px] font-black text-gray-400 uppercase block mb-1">Dietary Requirements</label>
                            {isEditMode ? <input className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-xs font-bold" value={formData.dietary} onChange={e => setFormData({...formData, dietary: e.target.value})} /> : <span className="text-sm font-bold text-gray-700">{formData.dietary || '—'}</span>}
                          </div>
                          <div>
                            <label className="text-[9px] font-black text-gray-400 uppercase block mb-1">Clothing Size</label>
                            {isEditMode ? (
                              <select className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2 text-xs font-bold uppercase" value={formData.clothingSize} onChange={e => setFormData({...formData, clothingSize: e.target.value})}>
                                <option value="">Select...</option>{['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'].map(s => <option key={s} value={s}>{s}</option>)}
                              </select>
                            ) : <span className="text-sm font-bold text-gray-700 uppercase tracking-widest bg-white px-2 py-1 rounded-lg shadow-sm border border-gray-100">{formData.clothingSize || '—'}</span>}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'professional' && (
                <div className="max-w-4xl space-y-12 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                    <div className="space-y-10">
                      <div className="space-y-6">
                        <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2"><UserCheck size={12} /> Specialized Skills</h4>
                        <div className="bg-gray-50/50 p-8 rounded-[2.5rem] border border-gray-100 shadow-inner space-y-4">
                          {isEditMode && (
                            <AutocompleteInput label="Skills" placeholder="Add skill..." suggestions={globalSkills} icon={<UserCheck size={12} />} onSelect={(val) => { if(!(formData.skills || []).includes(val)) setFormData({...formData, skills: [...(formData.skills || []), val]}) }} />
                          )}
                          <div className="flex flex-wrap gap-2 pt-2">
                            {(formData.skills || []).map(skill => (
                              <span key={skill} className="bg-blue-600 text-white px-4 py-2 rounded-xl text-xs font-black flex items-center gap-3 shadow-lg shadow-blue-100 uppercase tracking-tight">
                                {skill}
                                {isEditMode && <button onClick={() => setFormData({...formData, skills: (formData.skills || []).filter(s => s !== skill)})} className="hover:text-blue-200 transition-colors"><X size={14} /></button>}
                              </span>
                            ))}
                            {(formData.skills || []).length === 0 && <span className="text-gray-300 font-bold uppercase text-[10px] tracking-widest italic py-2">No skills registered.</span>}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-6">
                        <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2"><TagIcon size={12} /> Crew Group</h4>
                        <div className="bg-gray-50/50 p-8 rounded-[2.5rem] border border-gray-100 shadow-inner space-y-4">
                          {isEditMode && (
                            <AutocompleteInput label="Groups" placeholder="Add group..." suggestions={globalCats} icon={<TagIcon size={12} />} onSelect={(val) => { if(!(formData.categories || []).includes(val)) setFormData({...formData, categories: [...(formData.categories || []), val]}) }} />
                          )}
                          <div className="flex flex-wrap gap-2 pt-2">
                            {(formData.categories || []).map(cat => (
                              <span key={cat} className="bg-white border border-gray-200 px-4 py-2 rounded-xl text-xs font-black text-gray-700 flex items-center gap-3 shadow-sm uppercase tracking-tight">
                                {cat}
                                {isEditMode && <button onClick={() => setFormData({...formData, categories: (formData.categories || []).filter(c => c !== cat)})} className="hover:text-red-500 transition-colors"><X size={14} /></button>}
                              </span>
                            ))}
                            {(formData.categories || []).length === 0 && <span className="text-gray-300 font-bold uppercase text-[10px] tracking-widest italic py-2">No groups assigned.</span>}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-6">
                      <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2"><IdCard size={12} /> Transportation Logistics</h4>
                      <div className="bg-gray-50/50 p-8 rounded-[2.5rem] border border-gray-100 shadow-inner">
                        <label className="text-[9px] font-black text-gray-400 uppercase block mb-4 tracking-[0.2em]">Driving Qualifications</label>
                        <div className="flex flex-wrap gap-2">
                          {['B', 'BE', 'C', 'CE', 'D'].map(cat => (
                            isEditMode ? (
                              <button key={cat} onClick={() => setFormData({...formData, driversLicense: (formData.driversLicense || []).includes(cat) ? (formData.driversLicense || []).filter(x => x !== cat) : [...(formData.driversLicense || []), cat]})} className={`w-12 h-12 rounded-xl text-xs font-black border transition-all flex items-center justify-center ${(formData.driversLicense || []).includes(cat) ? 'bg-blue-600 border-blue-600 text-white shadow-lg' : 'bg-white border-gray-200 text-gray-400 hover:border-blue-300'}`}>{cat}</button>
                            ) : (formData.driversLicense || []).includes(cat) && <span key={cat} className="w-12 h-12 bg-white border-2 border-blue-100 text-blue-600 rounded-xl flex items-center justify-center text-sm font-black shadow-sm">{cat}</span>
                          ))}
                          {!isEditMode && (formData.driversLicense || []).length === 0 && <span className="text-gray-300 font-bold uppercase text-[10px] tracking-widest italic py-2">No license data.</span>}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'corporate' && (
                <div className="max-w-4xl space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <div className="flex items-center justify-between bg-blue-50/50 p-8 rounded-[2rem] border border-blue-100/50 shadow-inner">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-blue-600 text-white rounded-2xl shadow-lg"><Briefcase size={20} /></div>
                      <div>
                        <h4 className="font-black text-blue-900 uppercase tracking-widest text-sm">Professional Affiliations</h4>
                        <p className="text-[10px] text-blue-700/60 font-black uppercase tracking-widest mt-1">Companies this member represents or is contracted through.</p>
                      </div>
                    </div>
                  </div>

                  <div className="bg-gray-50/30 p-10 rounded-[3rem] border border-gray-100 shadow-inner space-y-6">
                    {isEditMode ? (
                      <div className="space-y-6">
                        <div className="relative max-w-md mx-auto">
                          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                          <input 
                            className="w-full pl-12 pr-4 py-4 bg-white border border-gray-100 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-blue-500 transition shadow-sm font-bold"
                            placeholder="Search companies to link (min. 3 characters)..."
                            value={companySearchTerm} onChange={e => setCompanySearchTerm(e.target.value)}
                          />
                        </div>

                        {companySearchTerm.length >= 3 ? (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 max-h-[300px] overflow-y-auto p-2 no-scrollbar animate-in fade-in zoom-in-95 duration-200">
                            {(allCompanies || [])
                              .filter(comp => comp.name.toLowerCase().includes(companySearchTerm.toLowerCase()) || (formData.companies || []).includes(comp.id))
                              .map(comp => (
                                <button 
                                  key={comp.id} type="button" onClick={() => setFormData({...formData, companies: (formData.companies || []).includes(comp.id) ? (formData.companies || []).filter(id => id !== comp.id) : [...(formData.companies || []), comp.id]})}
                                  className={`p-4 rounded-2xl border text-xs font-black uppercase text-left transition-all flex items-center justify-between group ${(formData.companies || []).includes(comp.id) ? 'bg-blue-600 border-blue-600 text-white shadow-xl shadow-blue-100 scale-[1.02]' : 'bg-white border-gray-100 text-gray-400 hover:border-blue-400 hover:text-blue-600'}`}
                                >
                                  <span className="truncate">{comp.name}</span>
                                  {(formData.companies || []).includes(comp.id) ? <Check size={14} /> : <Plus size={14} className="opacity-0 group-hover:opacity-100" />}
                                </button>
                              ))}
                          </div>
                        ) : (
                          <div className="py-10 text-center text-gray-300 font-bold uppercase text-[10px] tracking-widest animate-pulse">
                            Type 3 or more characters to search companies...
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-3">
                        {(allCompanies || []).filter(c => (formData.companies || []).includes(c.id)).map(c => (
                          <span key={c.id} className="bg-white text-blue-600 px-5 py-3 rounded-2xl text-xs font-black uppercase border border-blue-100 flex items-center gap-3 shadow-sm hover:shadow-md transition-all">
                            <Building2 size={14} className="text-blue-300" /> {c.name}
                          </span>
                        ))}
                        {(formData.companies || []).length === 0 && (
                          <div className="w-full py-20 text-center bg-white/50 rounded-[2rem] border-2 border-dashed border-gray-200">
                            <Briefcase size={40} className="mx-auto text-gray-200 mb-4 opacity-50" />
                            <p className="text-[10px] font-black text-gray-300 uppercase tracking-[0.2em]">No corporate affiliations recorded for this profile.</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'financials' && hasSensitiveAccess && (
                <div className="max-w-4xl space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <div className="flex items-center justify-between bg-amber-50/50 p-8 rounded-[2rem] border border-amber-100/50 shadow-inner">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-amber-500 text-white rounded-2xl shadow-lg"><DollarSign size={20} /></div>
                      <div>
                        <h4 className="font-black text-amber-900 uppercase tracking-widest text-sm">Financial Rate Cards</h4>
                        <p className="text-[10px] text-amber-700/60 font-black uppercase tracking-widest mt-1">Standardized pricing and mileage costs.</p>
                      </div>
                    </div>
                    {isEditMode && <button onClick={addRateCard} className="bg-amber-500 text-white px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-amber-600 transition shadow-lg shadow-amber-100 flex items-center gap-2"><Plus size={14} /> Add Rate Card</button>}
                  </div>

                  <div className="space-y-6">
                    {(formData.rateCards || []).length === 0 ? (
                      <div className="py-20 text-center bg-gray-50 rounded-[2.5rem] border border-dashed border-gray-200">
                        <DollarSign size={48} className="mx-auto mb-4 text-gray-200" />
                        <h3 className="text-sm font-black text-gray-300 uppercase tracking-widest">No Rate Cards Defined</h3>
                      </div>
                    ) : (
                      (formData.rateCards || []).map((rc, i) => (
                        <div key={i} className="bg-white border border-gray-100 rounded-[2rem] p-8 shadow-sm hover:shadow-md transition-all relative group/card">
                          {isEditMode && <button onClick={() => removeRateCard(i)} className="absolute top-6 right-6 p-2 text-gray-300 hover:text-red-500 transition-colors"><Trash2 size={16} /></button>}
                          
                          <div className="mb-6">
                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2">Rate Card Title</label>
                            {isEditMode ? (
                              <input 
                                className="w-full max-w-md bg-gray-50 border border-gray-100 rounded-xl px-4 py-2 text-sm font-bold uppercase tracking-tight"
                                placeholder="E.G. COMMERCIAL RATE 2026"
                                value={rc.title || ''}
                                onChange={e => updateRateCard(i, 'title', e.target.value)}
                              />
                            ) : (
                              <div className="text-lg font-black text-gray-900 uppercase tracking-tight">{rc.title || 'Untitled Rate Card'}</div>
                            )}
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                            <div className="space-y-4">
                              <h5 className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2 border-b border-gray-50 pb-2">Daily Rates</h5>
                              <div className="space-y-3">
                                {[
                                  { label: '8hr Rate', field: 'rate8hr' },
                                  { label: '10hr Rate', field: 'rate10hr' },
                                  { label: '12hr Rate', field: 'rate12hr' }
                                ].map(row => (
                                  <div key={row.field} className="flex justify-between items-center">
                                    <label className="text-[10px] font-bold text-gray-500 uppercase">{row.label}</label>
                                    {isEditMode ? (
                                      <EuropeanNumberInput 
                                        className="w-24 bg-gray-50 border border-gray-100 rounded-lg px-2 py-1 text-right text-xs font-bold" 
                                        value={(rc as any)[row.field]} 
                                        onChange={val => updateRateCard(i, row.field as any, val)} 
                                      />
                                    ) : <span className="text-sm font-black text-gray-900">€{((rc as any)[row.field] || 0).toLocaleString('de-DE', { minimumFractionDigits: 2 })}</span>}
                                  </div>
                                ))}
                              </div>
                            </div>

                            <div className="space-y-4">
                              <h5 className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2 border-b border-gray-50 pb-2">Additional Costs</h5>
                              <div className="space-y-3">
                                {[
                                  { label: 'Travel Day', field: 'travelDayRate' },
                                  { label: 'Buyout', field: 'buyoutRate' },
                                  { label: 'Mileage / km', field: 'mileageRate' }
                                ].map(row => (
                                  <div key={row.field} className="flex justify-between items-center">
                                    <label className="text-[10px] font-bold text-gray-500 uppercase">{row.label}</label>
                                    {isEditMode ? (
                                      <EuropeanNumberInput 
                                        className="w-24 bg-gray-50 border border-gray-100 rounded-lg px-2 py-1 text-right text-xs font-bold" 
                                        value={(rc as any)[row.field]} 
                                        onChange={val => updateRateCard(i, row.field as any, val)} 
                                      />
                                    ) : <span className="text-sm font-black text-gray-900">€{((rc as any)[row.field] || 0).toLocaleString('de-DE', { minimumFractionDigits: 2 })}</span>}
                                  </div>
                                ))}
                              </div>
                            </div>

                            <div className="space-y-4">
                              <h5 className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2 border-b border-gray-50 pb-2">Validity Period</h5>
                              <div className="space-y-3">
                                {[
                                  { label: 'Valid From', field: 'validFrom' },
                                  { label: 'Valid Until', field: 'validUntil' }
                                ].map(row => (
                                  <div key={row.field} className="flex flex-col gap-1">
                                    <label className="text-[9px] font-black text-gray-400 uppercase">{row.label}</label>
                                    {isEditMode ? (
                                      <input type="date" className="w-full bg-gray-50 border border-gray-100 rounded-lg px-3 py-1.5 text-xs font-bold" value={(rc as any)[row.field]?.split('T')[0] || ''} onChange={e => updateRateCard(i, row.field as any, e.target.value)} />
                                    ) : <span className="text-xs font-bold text-gray-600">{(rc as any)[row.field] ? new Date((rc as any)[row.field]).toLocaleDateString() : 'INDÉFINI'}</span>}
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="p-8 border-t bg-gray-50 flex justify-between items-center gap-3">
              <div className="flex gap-3">
                {!isEditMode && selectedMember && (
                  <>
                    <button onClick={() => handleDeleteMember(selectedMember.id)} className="px-6 py-3 bg-red-50 text-red-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-600 hover:text-white transition-all flex items-center gap-2 shadow-sm"><Trash2 size={14} /> Delete Profile</button>
                    <button onClick={() => toggleArchiveMember(selectedMember)} className="px-6 py-3 bg-gray-100 text-gray-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-gray-900 hover:text-white transition-all flex items-center gap-2 shadow-sm">
                      {selectedMember.archived ? <><RotateCcw size={14} /> Restore Profile</> : <><Archive size={14} /> Archive Profile</>}
                    </button>
                  </>
                )}
              </div>
              <div className="flex gap-3">
                {isEditMode ? <><button onClick={() => setIsEditMode(false)} className="px-6 py-2 text-sm font-bold text-gray-400 uppercase">Cancel</button><button onClick={handleUpdateMember} className="px-10 py-3 bg-blue-600 text-white rounded-xl text-sm font-black uppercase shadow-lg shadow-blue-100">Save Changes</button></> : <button onClick={() => setIsDetailsOpen(false)} className="px-10 py-3 bg-gray-900 text-white rounded-xl text-sm font-black uppercase">Close</button>}
              </div>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8">
            <h3 className="text-2xl font-black text-gray-900 mb-6 tracking-tight uppercase border-l-4 border-blue-600 pl-4">Add New Crew</h3>
            <form onSubmit={handleCreateMember} className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <input required placeholder="First" className="border rounded-xl px-4 py-3 text-sm w-full" value={formData.firstName} onChange={e => setFormData({...formData, firstName: e.target.value})} />
                <input placeholder="Middle" className="border rounded-xl px-4 py-3 text-sm w-full" value={formData.middleName} onChange={e => setFormData({...formData, middleName: e.target.value})} />
                <input required placeholder="Last" className="border rounded-xl px-4 py-3 text-sm w-full" value={formData.lastName} onChange={e => setFormData({...formData, lastName: e.target.value})} />
              </div>
              <input placeholder="Pronouns (e.g. He/Him)" className="border rounded-xl px-4 py-3 text-sm w-full" value={formData.pronouns} onChange={e => setFormData({...formData, pronouns: e.target.value})} />
              <select className="border rounded-xl px-4 py-3 text-sm w-full bg-white" value={formData.type} onChange={e => setFormData({...formData, type: e.target.value as any})}><option value="INTERNAL">Internal</option><option value="FREELANCER">Freelancer</option><option value="PARTNER_STAFF">Partner Staff</option></select>
              <div className="flex gap-3 pt-4"><button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 text-gray-400 font-bold text-xs uppercase">Cancel</button><button type="submit" className="flex-1 bg-blue-600 text-white py-4 rounded-2xl font-black text-xs uppercase shadow-lg shadow-blue-100">Initialize Profile</button></div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CrewList;
