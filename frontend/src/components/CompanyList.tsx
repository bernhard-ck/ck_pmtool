import React, { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { 
  Building2, Mail, Phone, Globe, X, Search, Plus, LayoutGrid, 
  List as ListIcon, Trash2, Edit3, Archive, RotateCcw, Save, 
  MapPin, Share2, Users, Briefcase, Contact2, ShieldCheck, ArrowUpDown, FileText, Check, Star
} from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';

interface CompanyContact {
  id?: number;
  name: string;
  role?: string;
  email?: string;
  phone?: string;
}

interface Company {
  id: number;
  name: string;
  type: 'CLIENT' | 'SUPPLIER' | 'BOTH';
  addressStreet?: string;
  addressCity?: string;
  addressZip?: string;
  addressCountry?: string;
  phone?: string;
  email?: string;
  website?: string;
  instagram?: string;
  linkedin?: string;
  taxId?: string;
  taxIdRegion: string;
  archived: boolean;
  rating: number;
  contacts: CompanyContact[];
  crewMembers: { id: number; firstName: string; lastName: string; displayName?: string }[];
  createdAt: string;
}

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

const CompanyList: React.FC = () => {
  const { user } = useAuth();
  const hasSensitiveAccess = user?.roles?.some(r => ['Admin', 'Accountant', 'Producer', 'External Producer'].includes(r));
  const [companies, setCompanies] = useState<Company[]>([]);
  const [allCrew, setAllCrew] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'tile' | 'list'>('tile');
  const [searchTerm, setSearchTerm] = useState('');
  const [crewSearchTerm, setCrewSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('All');
  const [showArchived, setShowArchived] = useState(false);
  
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(20);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);

  const initialFormState = {
    name: '', type: 'BOTH' as const,
    addressStreet: '', addressCity: '', addressZip: '', addressCountry: 'Belgium',
    phone: '', email: '', website: '', instagram: '', linkedin: '',
    taxId: '', taxIdRegion: 'EU', notes: '', rating: 0,
    contacts: [{ name: '', role: '', email: '', phone: '' }],
    crewMembers: [] as number[]
  };

  const [formData, setFormData] = useState(initialFormState);

  const fetchCompanies = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get('http://localhost:3001/api/companies', {
        params: { search: searchTerm, type: filterType, archived: showArchived }
      });
      setCompanies(response.data);
    } catch (error) { console.error(error); } finally { setLoading(false); }
  }, [searchTerm, filterType, showArchived]);

  useEffect(() => {
    const fetchInit = async () => {
      try {
        const crewRes = await axios.get('http://localhost:3001/api/crew');
        setAllCrew(crewRes.data);
      } catch (error) { console.error(error); }
    };
    fetchInit();
    fetchCompanies();
  }, [fetchCompanies]);

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await axios.post('http://localhost:3001/api/companies', {
        ...formData,
        contacts: formData.contacts.filter(c => c.name)
      });
      setIsModalOpen(false);
      setFormData(initialFormState);
      fetchCompanies();
    } catch (error) { alert('Error creating company.'); }
  };

  const handleUpdateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCompany) return;
    try {
      await axios.put(`http://localhost:3001/api/companies/${selectedCompany.id}`, {
        ...formData,
        contacts: formData.contacts.filter(c => c.name)
      });
      setIsEditMode(false);
      fetchCompanies();
      const res = await axios.get(`http://localhost:3001/api/companies/${selectedCompany.id}`);
      setSelectedCompany(res.data);
    } catch (error) { alert('Update failed.'); }
  };

  const openDetails = (company: Company) => {
    setSelectedCompany(company);
    setFormData({
      name: company.name, type: company.type,
      addressStreet: company.addressStreet || '', addressCity: company.addressCity || '', 
      addressZip: company.addressZip || '', addressCountry: company.addressCountry || 'Belgium',
      phone: company.phone || '', email: company.email || '', website: company.website || '',
      instagram: company.instagram || '', linkedin: company.linkedin || '',
      taxId: company.taxId || '', taxIdRegion: company.taxIdRegion || 'EU',
      notes: (company as any).notes || '',
      rating: company.rating || 0,
      contacts: company.contacts.length > 0 ? company.contacts.map(c => ({ name: c.name, role: c.role || '', email: c.email || '', phone: c.phone || '' })) : [{ name: '', role: '', email: '', phone: '' }],
      crewMembers: company.crewMembers.map(m => m.id)
    });
    setIsDetailsOpen(true);
    setIsEditMode(false);
  };

  const toggleArchive = async (company: Company) => {
    try {
      await axios.put(`http://localhost:3001/api/companies/${company.id}`, { archived: !company.archived });
      fetchCompanies();
      if (isDetailsOpen) setIsDetailsOpen(false);
    } catch (error) { alert('Failed.'); }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Delete company permanently?')) return;
    try {
      await axios.delete(`http://localhost:3001/api/companies/${id}`);
      setIsDetailsOpen(false);
      fetchCompanies();
    } catch (error) { alert('Error.'); }
  };

  const addContactRow = () => setFormData({ ...formData, contacts: [...formData.contacts, { name: '', role: '', email: '', phone: '' }] });
  const updateContactRow = (index: number, field: keyof CompanyContact, value: string) => {
    const newContacts = [...formData.contacts];
    (newContacts[index] as any)[field] = value;
    setFormData({ ...formData, contacts: newContacts });
  };
  const removeContactRow = (index: number) => {
    const newContacts = [...formData.contacts];
    newContacts.splice(index, 1);
    setFormData({ ...formData, contacts: newContacts.length > 0 ? newContacts : [{ name: '', role: '', email: '', phone: '' }] });
  };

  const toggleCrewMember = (id: number) => {
    const current = [...formData.crewMembers];
    if (current.includes(id)) {
      setFormData({ ...formData, crewMembers: current.filter(cid => cid !== id) });
    } else {
      setFormData({ ...formData, crewMembers: [...current, id] });
    }
  };

  const filteredCompanies = companies; // Backend handles filtering
  const totalPages = Math.ceil(filteredCompanies.length / itemsPerPage);
  const paginatedCompanies = filteredCompanies.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
            {showArchived ? <Archive size={24} className="text-gray-400" /> : <Building2 size={24} className="text-blue-600" />}
            {showArchived ? 'Archived Companies' : 'Company Database'}
          </h2>
          <p className="text-sm text-gray-500">Clients & Suppliers Directory</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input 
              type="text" placeholder="Search companies..." 
              className="w-full pl-10 pr-4 py-2 bg-white border border-gray-200 rounded-lg shadow-sm text-sm outline-none focus:ring-2 focus:ring-blue-500 transition" 
              value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} 
            />
          </div>
          
          <select className="text-sm bg-white border border-gray-200 rounded-lg px-3 py-2 shadow-sm outline-none font-bold text-gray-700" value={filterType} onChange={(e) => setFilterType(e.target.value)}>
            <option value="All">All Types</option>
            <option value="CLIENT">Clients</option>
            <option value="SUPPLIER">Suppliers</option>
            <option value="BOTH">Both</option>
          </select>

          <div className="flex bg-white border border-gray-200 rounded-md p-1 shadow-sm">
            <button onClick={() => setViewMode('tile')} className={`p-1.5 rounded ${viewMode === 'tile' ? 'bg-blue-50 text-blue-600' : 'text-gray-400'}`}><LayoutGrid size={18} /></button>
            <button onClick={() => setViewMode('list')} className={`p-1.5 rounded ${viewMode === 'list' ? 'bg-blue-50 text-blue-600' : 'text-gray-400'}`}><ListIcon size={18} /></button>
          </div>
          
          <button onClick={() => setShowArchived(!showArchived)} className={`px-4 py-2 rounded-md text-sm font-medium transition shadow-sm flex items-center gap-2 ${showArchived ? 'bg-gray-800 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
            {showArchived ? <RotateCcw size={16} /> : <Archive size={16} />}
            {showArchived ? 'View Active' : 'View Archive'}
          </button>
          {!showArchived && <button onClick={() => { setFormData(initialFormState); setIsModalOpen(true); }} className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-blue-700 transition shadow-md font-bold text-sm"><Plus size={18} /> Add Company</button>}
        </div>
      </div>

      {loading ? (
        <div className="text-center py-20 animate-pulse text-gray-400 font-bold uppercase tracking-widest text-xs">Syncing Corporate Cloud...</div>
      ) : viewMode === 'tile' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {paginatedCompanies.map((company) => (
            <div key={company.id} onClick={() => openDetails(company)} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 hover:shadow-xl transition-all cursor-pointer group flex flex-col">
              <div className="flex justify-between items-start mb-4">
                <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 font-bold text-lg"><Building2 size={24} /></div>
                <div className="flex flex-col items-end gap-1">
                  <span className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase ${company.type === 'CLIENT' ? 'bg-green-100 text-green-700' : company.type === 'SUPPLIER' ? 'bg-orange-100 text-orange-700' : 'bg-blue-100 text-blue-700'}`}>{company.type}</span>
                  {hasSensitiveAccess && (
                    <div className="flex gap-0.5">
                      {[1, 2, 3, 4, 5].map(star => (
                        <Star key={star} size={10} className={star <= (company.rating || 0) ? 'fill-amber-400 text-amber-400' : 'text-gray-200'} />
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-1 group-hover:text-blue-600 transition-colors line-clamp-1">{company.name}</h3>
              <div className="flex items-center gap-1.5 text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-4">
                <MapPin size={10} className="text-red-300" /> {company.addressCity || 'REMOTE'}
              </div>
              
              <div className="space-y-2 mb-6 flex-1 text-xs text-gray-500">
                {company.email && <div className="flex items-center gap-2"><Mail size={12} className="text-gray-300" /><span className="truncate">{company.email}</span></div>}
                {company.phone && <div className="flex items-center gap-2"><Phone size={12} className="text-gray-300" /><span>{company.phone}</span></div>}
                {company.website && <div className="flex items-center gap-2"><Globe size={12} className="text-gray-300" /><span className="truncate">{company.website.replace(/^https?:\/\//, '')}</span></div>}
              </div>

              <div className="flex justify-between items-center pt-4 border-t border-gray-50">
                <div className="flex items-center gap-1.5 text-[10px] font-black text-gray-400 uppercase">
                  <Users size={12} className="text-gray-300" /> {company.crewMembers.length} linked crew
                </div>
                <div className="text-[10px] font-black text-blue-600 uppercase tracking-widest bg-blue-50 px-2 py-0.5 rounded-lg">Inspect</div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead className="bg-gray-50 text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-100">
              <tr>
                <th className="px-6 py-4">Company Name</th>
                <th className="px-6 py-4">Type</th>
                <th className="px-6 py-4">Location</th>
                <th className="px-6 py-4">Tax ID</th>
                <th className="px-6 py-4">Contact</th>
                <th className="px-6 py-4 text-right">Added</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {paginatedCompanies.map((company) => (
                <tr key={company.id} onClick={() => openDetails(company)} className="hover:bg-blue-50/20 transition cursor-pointer">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="font-bold text-gray-800">{company.name}</div>
                      {hasSensitiveAccess && (
                        <div className="flex gap-0.5">
                          {[1, 2, 3, 4, 5].map(star => (
                            <Star key={star} size={8} className={star <= (company.rating || 0) ? 'fill-amber-400 text-amber-400' : 'text-gray-200'} />
                          ))}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase ${company.type === 'CLIENT' ? 'bg-green-100 text-green-700' : company.type === 'SUPPLIER' ? 'bg-orange-100 text-orange-700' : 'bg-blue-100 text-blue-700'}`}>{company.type}</span>
                  </td>
                  <td className="px-6 py-4 text-xs font-medium text-gray-500">{company.addressCity}, {company.addressCountry}</td>
                  <td className="px-6 py-4 text-[10px] font-mono font-bold text-gray-400">{company.taxId} <span className="opacity-50 text-[8px] bg-gray-100 px-1 rounded">({company.taxIdRegion})</span></td>
                  <td className="px-6 py-4 text-xs text-gray-600">{company.email || company.phone}</td>
                  <td className="px-6 py-4 text-right text-[10px] font-mono font-bold text-gray-400">{new Date(company.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex justify-center items-center gap-4 pt-4">
          <button disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)} className="p-2 rounded-lg border border-gray-200 text-gray-400 disabled:opacity-30 hover:bg-white hover:text-blue-600 transition shadow-sm"><ArrowUpDown size={18} className="-rotate-90" /></button>
          <div className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Page {currentPage} of {totalPages}</div>
          <button disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => p + 1)} className="p-2 rounded-lg border border-gray-200 text-gray-400 disabled:opacity-30 hover:bg-white hover:text-blue-600 transition shadow-sm"><ArrowUpDown size={18} className="rotate-90" /></button>
        </div>
      )}

      {/* Details & Edit Modal */}
      {isDetailsOpen && selectedCompany && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl overflow-hidden max-h-[95vh] flex flex-col animate-in zoom-in-95 duration-200">
            <div className="p-8 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
              <div className="flex items-center gap-5">
                <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center text-white font-bold shadow-lg"><Building2 size={32} /></div>
                <div>
                  {isEditMode ? (
                    <input className="text-3xl font-black border-b-2 border-blue-400 outline-none bg-transparent w-full uppercase tracking-tight" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
                  ) : (
                    <h3 className="text-3xl font-black text-gray-900 tracking-tight uppercase">{selectedCompany.name}</h3>
                  )}
                  <div className="flex items-center gap-3 mt-1">
                    {isEditMode ? (
                      <div className="flex items-center gap-6">
                        <select className="text-[10px] font-black uppercase bg-gray-100 px-2 py-1 rounded" value={formData.type} onChange={e => setFormData({...formData, type: e.target.value as any})}><option value="CLIENT">Client</option><option value="SUPPLIER">Supplier</option><option value="BOTH">Both (Partner)</option></select>
                        {hasSensitiveAccess && (
                          <div className="flex gap-1">
                            {[1, 2, 3, 4, 5].map(star => (
                              <button 
                                key={star} 
                                type="button"
                                onClick={() => setFormData({...formData, rating: star})}
                                className="transition-transform hover:scale-110"
                              >
                                <Star size={18} className={star <= formData.rating ? 'fill-amber-400 text-amber-400' : 'text-gray-200'} />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center gap-4">
                        <span className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase ${selectedCompany.type === 'CLIENT' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}`}>{selectedCompany.type}</span>
                        {hasSensitiveAccess && (
                          <div className="flex gap-0.5">
                            {[1, 2, 3, 4, 5].map(star => (
                              <Star key={star} size={14} className={star <= (selectedCompany.rating || 0) ? 'fill-amber-400 text-amber-400' : 'text-gray-200'} />
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {!isEditMode && <button onClick={() => setIsEditMode(true)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-xl transition"><Edit3 size={20} /></button>}
                <button onClick={() => setIsDetailsOpen(false)} className="p-2 text-gray-400 hover:bg-gray-100 rounded-xl transition"><X size={24} /></button>
              </div>
            </div>

            <div className="p-8 overflow-y-auto flex-1 space-y-12">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                <div className="lg:col-span-8 space-y-10">
                  {/* Contacts Section */}
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] flex items-center gap-2"><Contact2 size={12} /> Key Personnel & Responsibilities</h4>
                      {isEditMode && <button onClick={addContactRow} className="text-[9px] font-black text-blue-600 uppercase hover:underline">+ New Contact</button>}
                    </div>
                    <div className="grid grid-cols-1 gap-4">
                      {formData.contacts.map((contact, i) => (
                        <div key={i} className="p-4 bg-gray-50 rounded-2xl border border-gray-100 shadow-inner group">
                          {isEditMode ? (
                            <div className="space-y-3">
                              <div className="flex justify-between items-center">
                                <input className="font-bold text-sm bg-transparent border-b border-gray-200 outline-none w-1/2" placeholder="Full Name" value={contact.name} onChange={e => updateContactRow(i, 'name', e.target.value)} />
                                <button onClick={() => removeContactRow(i)} className="text-gray-300 hover:text-red-500"><X size={14} /></button>
                              </div>
                              <div className="grid grid-cols-3 gap-3">
                                <input className="text-xs bg-transparent border-b border-gray-200 outline-none" placeholder="Responsibility / Role" value={contact.role} onChange={e => updateContactRow(i, 'role', e.target.value)} />
                                <input className="text-xs bg-transparent border-b border-gray-200 outline-none" placeholder="Email" value={contact.email} onChange={e => updateContactRow(i, 'email', e.target.value)} />
                                <input className="text-xs bg-transparent border-b border-gray-200 outline-none" placeholder="Phone" value={contact.phone} onChange={e => updateContactRow(i, 'phone', e.target.value)} />
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                              <div className="flex items-center gap-4">
                                <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-blue-600 font-bold border border-gray-200">{contact.name[0]}</div>
                                <div>
                                  <div className="text-sm font-black uppercase text-gray-900">{contact.name}</div>
                                  <div className="text-[9px] font-black text-blue-600 uppercase tracking-widest">{contact.role || 'General Contact'}</div>
                                </div>
                              </div>
                              <div className="flex items-center gap-6 text-[11px] text-gray-500 font-medium">
                                {contact.email && <div className="flex items-center gap-2"><Mail size={12} /> {contact.email}</div>}
                                {contact.phone && <div className="flex items-center gap-2"><Phone size={12} /> {contact.phone}</div>}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Notes Section */}
                  {hasSensitiveAccess && (
                    <div className="space-y-4">
                      <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] flex items-center gap-2"><FileText size={12} /> Corporate Notes & Intelligence</h4>
                      {isEditMode ? (
                        <textarea
                          className="w-full border border-gray-100 bg-gray-50 rounded-[2rem] p-6 text-sm resize-none outline-none focus:ring-2 focus:ring-blue-500 transition shadow-inner font-medium leading-relaxed"
                          rows={6} placeholder="Enter detailed company notes, performance history, or special agreements..."
                          value={formData.notes} onChange={e => setFormData({...formData, notes: e.target.value})}
                        />
                      ) : (
                        <div className="bg-gray-50/50 p-8 rounded-[2rem] border border-gray-100 text-sm text-gray-600 leading-relaxed whitespace-pre-wrap font-medium shadow-inner italic">
                          {selectedCompany.notes || 'No internal notes recorded for this entity.'}
                        </div>
                      )}
                    </div>
                  )}
                  {/* Crew Grouping Section */}
                  <div className="space-y-4">
                    <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] flex items-center gap-2"><Users size={12} /> Linked Crew Members (Grouping)</h4>
                    <div className="p-6 bg-white border border-gray-100 rounded-3xl shadow-sm space-y-4">
                      {isEditMode ? (
                        <div className="space-y-4">
                          <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300" size={14} />
                            <input 
                              className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-100 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 transition shadow-inner font-bold"
                              placeholder="Search crew database to link (min. 3 characters)..."
                              value={crewSearchTerm} onChange={e => setCrewSearchTerm(e.target.value)}
                            />
                          </div>
                          
                          {crewSearchTerm.length >= 3 ? (
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-48 overflow-y-auto p-1 no-scrollbar animate-in fade-in zoom-in-95 duration-200">
                              {allCrew
                                .filter(c => {
                                  const name = (c.displayName || `${c.firstName} ${c.lastName}`).toLowerCase();
                                  return name.includes(crewSearchTerm.toLowerCase()) || formData.crewMembers.includes(c.id);
                                })
                                .map(c => (
                                  <button 
                                    key={c.id} type="button" onClick={() => toggleCrewMember(c.id)}
                                    className={`p-2.5 rounded-xl border text-[10px] font-black uppercase text-left transition-all flex items-center justify-between ${formData.crewMembers.includes(c.id) ? 'bg-blue-600 border-blue-600 text-white shadow-md' : 'bg-gray-50 border-gray-100 text-gray-400 hover:bg-white'}`}
                                  >
                                    <span className="truncate">{c.displayName || `${c.firstName} ${c.lastName}`}</span>
                                    {formData.crewMembers.includes(c.id) && <Check size={10} />}
                                  </button>
                                ))}
                            </div>
                          ) : (
                            <div className="py-6 text-center text-gray-300 font-bold uppercase text-[9px] tracking-widest animate-pulse">
                              Type 3 or more characters to search crew...
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {selectedCompany.crewMembers.map(m => (
                            <span key={m.id} className="bg-blue-50 text-blue-600 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase border border-blue-100 flex items-center gap-2 shadow-sm">
                              <Users size={10} /> {m.displayName || `${m.firstName} ${m.lastName}`}
                            </span>
                          ))}
                          {selectedCompany.crewMembers.length === 0 && <span className="text-gray-300 italic text-xs">No crew members linked yet.</span>}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-4 space-y-8">
                  <div className="bg-gray-50 p-6 rounded-3xl border border-gray-100 space-y-6">
                    <h4 className="text-xs font-black uppercase tracking-widest border-b pb-3">Corporate Data</h4>
                    <div className="space-y-4">
                      <div>
                        <span className="text-[9px] font-black text-gray-400 block uppercase">Tax Identification</span>
                        {isEditMode ? (
                          <div className="flex gap-2">
                            <input className="flex-1 border-b border-gray-300 bg-transparent text-sm py-1 font-bold outline-none" value={formData.taxId} onChange={e => setFormData({...formData, taxId: e.target.value})} />
                            <select className="bg-gray-100 rounded px-2 text-[10px] font-black uppercase" value={formData.taxIdRegion} onChange={e => setFormData({...formData, taxIdRegion: e.target.value})}><option>EU</option><option>US</option><option>TH</option><option>BR</option><option>Other</option></select>
                          </div>
                        ) : <div className="text-sm font-bold text-gray-700">{selectedCompany.taxId || '—'} <span className="text-xs text-gray-300 ml-1">({selectedCompany.taxIdRegion})</span></div>}
                      </div>
                      <div>
                        <span className="text-[9px] font-black text-gray-400 block uppercase">Address</span>
                        {isEditMode ? (
                          <div className="space-y-2 pt-2">
                            <input className="w-full text-xs border-b bg-transparent" placeholder="Street" value={formData.addressStreet} onChange={e => setFormData({...formData, addressStreet: e.target.value})} />
                            <div className="flex gap-2">
                              <input className="w-1/3 text-xs border-b bg-transparent" placeholder="Zip" value={formData.addressZip} onChange={e => setFormData({...formData, addressZip: e.target.value})} />
                              <input className="flex-1 text-xs border-b bg-transparent" placeholder="City" value={formData.addressCity} onChange={e => setFormData({...formData, addressCity: e.target.value})} />
                            </div>
                            <input className="w-full text-xs border-b bg-transparent" placeholder="Country" value={formData.addressCountry} onChange={e => setFormData({...formData, addressCountry: e.target.value})} />
                          </div>
                        ) : (
                          <div className="text-xs font-medium text-gray-700 leading-relaxed">
                            {selectedCompany.addressStreet}<br />
                            {selectedCompany.addressZip} {selectedCompany.addressCity}<br />
                            {selectedCompany.addressCountry}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="bg-gray-50 p-6 rounded-3xl border border-gray-100 space-y-4">
                    <h4 className="text-xs font-black uppercase tracking-widest border-b pb-3">Online Presence</h4>
                    <div className="space-y-4">
                      <div>
                        <span className="text-[9px] font-black text-gray-400 block uppercase">Website</span>
                        {isEditMode ? <input className="w-full border-b border-gray-300 bg-transparent text-sm py-1 font-bold outline-none" value={formData.website} onChange={e => setFormData({...formData, website: e.target.value})} /> : <a href={selectedCompany.website} target="_blank" rel="noreferrer" className="text-sm font-bold text-blue-600 hover:underline truncate block">{selectedCompany.website || '—'}</a>}
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="flex-1">
                          <span className="text-[9px] font-black text-gray-400 block uppercase">Instagram</span>
                          {isEditMode ? <input className="w-full border-b border-gray-300 bg-transparent text-xs py-1" value={formData.instagram} onChange={e => setFormData({...formData, instagram: e.target.value})} /> : <div className="text-xs font-bold">{selectedCompany.instagram || '—'}</div>}
                        </div>
                        <div className="flex-1">
                          <span className="text-[9px] font-black text-gray-400 block uppercase">LinkedIn</span>
                          {isEditMode ? <input className="w-full border-b border-gray-300 bg-transparent text-xs py-1" value={formData.linkedin} onChange={e => setFormData({...formData, linkedin: e.target.value})} /> : <div className="text-xs font-bold">{selectedCompany.linkedin || '—'}</div>}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-8 border-t bg-gray-50 flex justify-between items-center">
              <div className="flex gap-2">
                <button onClick={() => toggleArchive(selectedCompany)} className="p-3 text-gray-400 hover:text-blue-600 transition"><Archive size={20} /></button>
                <button onClick={() => handleDelete(selectedCompany.id)} className="p-3 text-gray-400 hover:text-red-500 transition"><Trash2 size={20} /></button>
              </div>
              <div className="flex gap-3">
                {isEditMode ? (
                  <>
                    <button onClick={() => setIsEditMode(false)} className="px-6 py-2 text-sm font-bold text-gray-400 uppercase">Cancel</button>
                    <button onClick={handleUpdateCompany} className="px-10 py-3 bg-blue-600 text-white rounded-xl text-sm font-black uppercase shadow-lg">Save Profile</button>
                  </>
                ) : <button onClick={() => setIsDetailsOpen(false)} className="px-10 py-3 bg-gray-900 text-white rounded-xl text-sm font-black uppercase">Close</button>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8 animate-in zoom-in-95 duration-300">
            <h3 className="text-2xl font-black text-gray-900 mb-6 tracking-tight uppercase border-l-4 border-blue-600 pl-4">Add Company</h3>
            <form onSubmit={handleCreateCompany} className="space-y-4">
              <input required placeholder="Company Name" className="border rounded-xl px-4 py-3 text-sm w-full" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
              <select className="border rounded-xl px-4 py-3 text-sm w-full bg-white" value={formData.type} onChange={e => setFormData({...formData, type: e.target.value as any})}><option value="CLIENT">Client</option><option value="SUPPLIER">Supplier</option><option value="BOTH">Both (Partner)</option></select>
              <input placeholder="City" className="border rounded-xl px-4 py-3 text-sm w-full" value={formData.addressCity} onChange={e => setFormData({...formData, addressCity: e.target.value})} />
              <div className="flex gap-3 pt-4"><button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 text-gray-400 font-bold text-xs uppercase">Cancel</button><button type="submit" className="flex-1 bg-blue-600 text-white py-4 rounded-2xl font-black text-xs uppercase shadow-lg shadow-blue-100">Create Profile</button></div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CompanyList;
