import React, { useEffect, useState, useCallback, useRef } from 'react';
import axios from 'axios';
import PhoneInput from 'react-phone-number-input';
import 'react-phone-number-input/style.css';
import { 
  UserPlus, Mail, Phone, UserCheck, X, Search, Tag as TagIcon, 
  Trash2, Edit3, Save, FileText, Truck, IdCard, ChefHat, Shirt, 
  Plus, LayoutGrid, List as ListIcon, Filter, ArrowUpDown, Archive, RotateCcw,
  Cake, Fingerprint, CreditCard, Home, Globe, Share2, MapPin, Check
} from 'lucide-react';

interface CrewEmail { id?: number; label: string; email: string; }
interface CrewPhone { id?: number; label: string; number: string; }
interface CrewAddress { id?: number; label: string; street: string; city: string; postalCode: string; country: string; isHomebase: boolean; }
interface CrewSocial { id?: number; platform: string; handle: string; url?: string; }
interface CrewWebsite { id?: number; label: string; url: string; }

interface CrewMember {
  id: number;
  firstName: string;
  middleName?: string;
  lastName: string;
  displayName?: string;
  pronouns?: string;
  birthday?: string;
  type: 'EMPLOYEE' | 'FREELANCER' | 'PARTNER_STAFF';
  archived: boolean;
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
  createdAt: string;
}

const AutocompleteInput: React.FC<{
  label: string; placeholder: string; suggestions: string[]; onSelect: (val: string) => void; icon: React.ReactNode;
}> = ({ label, placeholder, suggestions, onSelect, icon }) => {
  const [value, setValue] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const filtered = suggestions.filter(s => s.toLowerCase().includes(value.toLowerCase()) && value.length > 0);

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
              {filtered.map((s, i) => (<button key={i} className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50" onClick={() => { onSelect(s); setValue(''); setIsOpen(false); }}>{s}</button>))}
            </div>
          )}
        </div>
        <button onClick={() => { if(value) { onSelect(value); setValue(''); } }} className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"><Plus size={18} /></button>
      </div>
    </div>
  );
};

const CrewList: React.FC = () => {
  const [crew, setCrew] = useState<CrewMember[]>([]);
  const [globalCats, setGlobalCats] = useState<string[]>([]);
  const [globalSkills, setGlobalSkills] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'tile' | 'list'>('tile');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('All');
  const [filterCategory, setFilterCategory] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'name' | 'type' | 'date'>('name');
  const [showArchived, setShowArchived] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedMember, setSelectedMember] = useState<CrewMember | null>(null);

  const initialFormState = {
    firstName: '', middleName: '', lastName: '', displayName: '', pronouns: '', birthday: '', type: 'FREELANCER' as const,
    emails: [{ label: 'Work', email: '' }],
    phones: [{ label: 'Mobile', number: '' }],
    addresses: [{ label: 'Home', street: '', city: '', postalCode: '', country: 'Belgium', isHomebase: true }],
    socials: [{ platform: 'Instagram', handle: '' }],
    websites: [{ label: 'Portfolio', url: '' }],
    note: '', categories: [] as string[], skills: [] as string[],
    passportNumber: '', idNumber: '', licensePlate: '', driversLicense: [] as string[], dietary: '', clothingSize: ''
  };

  const [formData, setFormData] = useState(initialFormState);

  const fetchCrew = useCallback(async () => {
    setLoading(true);
    try {
      const [crewRes, catRes, skillRes] = await Promise.all([
        axios.get('http://localhost:3001/api/crew', { params: { search: searchTerm, type: filterType, category: filterCategory, archived: showArchived } }),
        axios.get('http://localhost:3001/api/settings/categories'),
        axios.get('http://localhost:3001/api/settings/skills')
      ]);
      setCrew(crewRes.data);
      setGlobalCats(catRes.data.map((c: any) => c.name));
      setGlobalSkills(skillRes.data.map((s: any) => s.name));
    } catch (error) { console.error(error); } finally { setLoading(false); }
  }, [searchTerm, filterType, filterCategory, showArchived]);

  useEffect(() => { fetchCrew(); }, [fetchCrew]);

  const handleCreateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await axios.post('http://localhost:3001/api/crew', {
        ...formData,
        emails: formData.emails.filter(e => e.email),
        phones: formData.phones.filter(p => p.number),
        addresses: formData.addresses.filter(a => a.street || a.city),
        socials: formData.socials.filter(s => s.handle),
        websites: formData.websites.filter(w => w.url)
      });
      setIsModalOpen(false);
      setFormData(initialFormState);
      fetchCrew();
    } catch (error) { alert('Error creating member.'); }
  };

  const handleUpdateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMember) return;
    try {
      await axios.put(`http://localhost:3001/api/crew/${selectedMember.id}`, {
        ...formData,
        emails: formData.emails.filter(e => e.email),
        phones: formData.phones.filter(p => p.number),
        addresses: formData.addresses.filter(a => a.street || a.city),
        socials: formData.socials.filter(s => s.handle),
        websites: formData.websites.filter(w => w.url)
      });
      setIsEditMode(false);
      fetchCrew();
      const res = await axios.get('http://localhost:3001/api/crew');
      const updated = res.data.find((m: any) => m.id === selectedMember.id);
      if (updated) openDetails(updated);
    } catch (error) { alert('Update failed.'); }
  };

  const openDetails = (member: CrewMember) => {
    setSelectedMember(member);
    setFormData({
      firstName: member.firstName, middleName: member.middleName || '', lastName: member.lastName, displayName: member.displayName || '', pronouns: member.pronouns || '',
      birthday: member.birthday ? member.birthday.split('T')[0] : '', type: member.type,
      emails: member.emails.length > 0 ? member.emails.map(e => ({ label: e.label, email: e.email })) : [{ label: 'Work', email: '' }],
      phones: member.phones.length > 0 ? member.phones.map(p => ({ label: p.label, number: p.number })) : [{ label: 'Mobile', number: '' }],
      addresses: member.addresses.length > 0 ? member.addresses.map(a => ({ label: a.label, street: a.street, city: a.city, postalCode: a.postalCode, country: a.country, isHomebase: a.isHomebase })) : [{ label: 'Home', street: '', city: '', postalCode: '', country: 'Belgium', isHomebase: true }],
      socials: member.socials.length > 0 ? member.socials.map(s => ({ platform: s.platform, handle: s.handle, url: s.url })) : [{ platform: 'Instagram', handle: '' }],
      websites: member.websites.length > 0 ? member.websites.map(w => ({ label: w.label, url: w.url })) : [{ label: 'Portfolio', url: '' }],
      note: member.note || '', categories: member.categories.map(c => c.name), skills: member.skills.map(s => s.name),
      passportNumber: member.passportNumber || '', idNumber: member.idNumber || '', licensePlate: member.licensePlate || '', driversLicense: member.driversLicense || [], dietary: member.dietary || '', clothingSize: member.clothingSize || ''
    });
    setIsDetailsOpen(true);
    setIsEditMode(false);
  };

  const addItem = (field: 'emails' | 'phones' | 'addresses' | 'socials' | 'websites') => {
    const templates: any = { emails: { label: 'Work', email: '' }, phones: { label: 'Mobile', number: '' }, addresses: { label: 'Office', street: '', city: '', postalCode: '', country: 'Belgium', isHomebase: false }, socials: { platform: 'LinkedIn', handle: '' }, websites: { label: 'Company', url: '' } };
    setFormData({ ...formData, [field]: [...(formData[field] as any), templates[field]] });
  };

  const updateItem = (field: string, index: number, subfield: string, value: any) => {
    const list = [...(formData as any)[field]];
    if (subfield === 'isHomebase' && value === true) list.forEach((a: any) => a.isHomebase = false);
    list[index][subfield] = value;
    setFormData({ ...formData, [field]: list });
  };

  const removeItem = (field: string, index: number) => {
    const list = [...(formData as any)[field]];
    list.splice(index, 1);
    const initialItem = (initialFormState as any)[field][0];
    setFormData({ ...formData, [field]: list.length > 0 ? list : [initialItem] });
  };

  const toggleArchiveMember = async (member: CrewMember) => {
    try {
      await axios.put(`http://localhost:3001/api/crew/${member.id}`, { archived: !member.archived });
      fetchCrew();
      if (isDetailsOpen) setIsDetailsOpen(false);
    } catch (error) { alert('Failed.'); }
  };

  const handleDeleteMember = async (id: number) => {
    if (!window.confirm('Delete permanently?')) return;
    try {
      await axios.delete(`http://localhost:3001/api/crew/${id}`);
      setIsDetailsOpen(false);
      fetchCrew();
    } catch (error) { alert('Error.'); }
  };

  const sortedCrew = [...crew].sort((a, b) => {
    if (sortBy === 'name') return (a.displayName || a.lastName).localeCompare(b.displayName || b.lastName);
    if (sortBy === 'type') return a.type.localeCompare(b.type);
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
        <div><h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">{showArchived ? <Archive size={24} className="text-gray-400" /> : <UserCheck size={24} className="text-blue-600" />} {showArchived ? 'Archived Crew' : 'Crew Database'}</h2><p className="text-sm text-gray-500">Personnel & Global Database</p></div>
        <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto">
          <div className="relative flex-1 min-w-[200px]"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} /><input type="text" placeholder="Search crew..." className="w-full pl-10 pr-4 py-2 bg-white border border-gray-200 rounded-lg shadow-sm text-sm outline-none focus:ring-2 focus:ring-blue-500 transition" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} /></div>
          <div className="flex bg-white border border-gray-200 rounded-md p-1 shadow-sm"><button onClick={() => setViewMode('tile')} className={`p-1.5 rounded ${viewMode === 'tile' ? 'bg-blue-50 text-blue-600' : 'text-gray-400'}`}><LayoutGrid size={18} /></button><button onClick={() => setViewMode('list')} className={`p-1.5 rounded ${viewMode === 'list' ? 'bg-blue-50 text-blue-600' : 'text-gray-400'}`}><ListIcon size={18} /></button></div>
          <button onClick={() => setShowArchived(!showArchived)} className={`px-4 py-2 rounded-md text-sm font-medium transition shadow-sm flex items-center gap-2 ${showArchived ? 'bg-gray-800 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>{showArchived ? <RotateCcw size={16} /> : <Archive size={16} />} {showArchived ? 'View Active' : 'View Archive'}</button>
          {!showArchived && <button onClick={() => { setFormData(initialFormState); setIsModalOpen(true); }} className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-blue-700 transition shadow-md font-bold text-sm"><UserPlus size={18} /> Add Crew</button>}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {sortedCrew.map((member) => (
          <div key={member.id} onClick={() => openDetails(member)} className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 hover:shadow-xl transition-all cursor-pointer group flex flex-col">
            <div className="flex justify-between items-start mb-4">
              <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 font-bold text-lg">{member.firstName[0]}{member.lastName[0]}</div>
              <span className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase ${member.type === 'EMPLOYEE' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}`}>{member.type.replace('_', ' ')}</span>
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-1 group-hover:text-blue-600 transition-colors line-clamp-1">{member.displayName || `${member.firstName} ${member.lastName}`}</h3>
            <div className="space-y-1 mb-4 text-[10px] text-gray-400 font-medium italic">{member.pronouns && <span>{member.pronouns}</span>}{member.addresses.find(a => a.isHomebase) && <div className="flex items-center gap-1"><MapPin size={10} className="text-red-300" /> {member.addresses.find(a => a.isHomebase)?.city}</div>}</div>
            
            <div className="space-y-2 mb-6 flex-1 text-xs text-gray-500">
              {member.emails[0] && <div className="flex items-center gap-2"><Mail size={12} className="text-gray-300" /><span className="truncate">{member.emails[0].email}</span></div>}
              {member.phones[0] && <div className="flex items-center gap-2"><Phone size={12} className="text-gray-300" /><span>{member.phones[0].number}</span></div>}
              
              <div className="flex flex-wrap gap-x-4 gap-y-2 pt-3 mt-3 border-t border-gray-50">
                {member.driversLicense.length > 0 && (
                  <div className="flex items-center gap-1.5" title="Drivers License">
                    <IdCard size={12} className="text-blue-400" />
                    <span className="text-[10px] font-bold text-gray-600">{member.driversLicense.join(', ')}</span>
                  </div>
                )}
                {member.dietary && (
                  <div className="flex items-center gap-1.5" title="Dietary Restrictions">
                    <ChefHat size={12} className="text-orange-400" />
                    <span className="text-[10px] font-bold text-gray-600 truncate max-w-[80px]">{member.dietary}</span>
                  </div>
                )}
                {member.clothingSize && (
                  <div className="flex items-center gap-1.5" title="Clothing Size">
                    <Shirt size={12} className="text-green-400" />
                    <span className="text-[10px] font-bold text-gray-600">{member.clothingSize}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {isDetailsOpen && selectedMember && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl overflow-hidden max-h-[95vh] flex flex-col animate-in zoom-in-95 duration-200">
            <div className="p-8 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
              <div className="flex items-center gap-5">
                <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center text-white font-bold text-2xl shadow-lg">{formData.firstName[0]}{formData.lastName[0]}</div>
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

            <div className="p-8 overflow-y-auto flex-1 space-y-12">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                <div className="lg:col-span-8 space-y-10">
                  {/* Addresses */}
                  <div className="space-y-4">
                    <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] flex items-center gap-2"><MapPin size={12} /> Locations & Addresses</h4>
                    <div className="grid grid-cols-1 gap-4">
                      {formData.addresses.map((addr, i) => (
                        <div key={i} className={`p-4 rounded-2xl border transition ${addr.isHomebase ? 'bg-blue-50/30 border-blue-200' : 'bg-white border-gray-100'}`}>
                          {isEditMode ? (
                            <div className="space-y-3">
                              <div className="flex justify-between items-center">
                                <select className="text-[10px] font-black uppercase bg-gray-100 px-2 py-1 rounded" value={addr.label} onChange={e => updateItem('addresses', i, 'label', e.target.value)}><option>Home</option><option>Office</option><option>Billing</option></select>
                                <div className="flex items-center gap-4">
                                  <label className="flex items-center gap-2 text-[10px] font-black uppercase cursor-pointer text-blue-600"><input type="checkbox" checked={addr.isHomebase} onChange={e => updateItem('addresses', i, 'isHomebase', e.target.checked)} /> Homebase</label>
                                  <button onClick={() => removeItem('addresses', i)} className="text-gray-300 hover:text-red-500"><Trash2 size={14} /></button>
                                </div>
                              </div>
                              <input className="w-full border-b text-sm py-1 bg-transparent" placeholder="Street & Number" value={addr.street} onChange={e => updateItem('addresses', i, 'street', e.target.value)} />
                              <div className="grid grid-cols-3 gap-3">
                                <input className="border-b text-sm py-1 bg-transparent" placeholder="Postal Code" value={addr.postalCode} onChange={e => updateItem('addresses', i, 'postalCode', e.target.value)} />
                                <input className="border-b text-sm py-1 bg-transparent" placeholder="City" value={addr.city} onChange={e => updateItem('addresses', i, 'city', e.target.value)} />
                                <input className="border-b text-sm py-1 bg-transparent" placeholder="Country" value={addr.country} onChange={e => updateItem('addresses', i, 'country', e.target.value)} />
                              </div>
                            </div>
                          ) : (
                            <div className="flex justify-between items-start">
                              <div>
                                <div className="flex items-center gap-2 mb-1"><span className="text-[9px] font-black uppercase bg-gray-100 px-1.5 py-0.5 rounded text-gray-500">{addr.label}</span> {addr.isHomebase && <span className="text-[9px] font-black uppercase text-blue-600 flex items-center gap-1"><Home size={10} /> Homebase</span>}</div>
                                <div className="text-sm font-bold text-gray-800">{addr.street}</div>
                                <div className="text-sm text-gray-500 font-medium">{addr.postalCode} {addr.city}, {addr.country}</div>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                      {isEditMode && <button onClick={() => addItem('addresses')} className="text-xs text-blue-600 font-bold border-2 border-dashed border-blue-100 rounded-xl py-3 hover:bg-blue-50 transition">+ Add Address</button>}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-10">
                    <div className="space-y-4">
                      <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] flex items-center gap-2"><Share2 size={12} /> Social Media</h4>
                      <div className="space-y-2">
                        {formData.socials.map((s, i) => (
                          isEditMode ? (
                            <div key={i} className="flex gap-2"><select className="border rounded-lg text-xs p-1" value={s.platform} onChange={e => updateItem('socials', i, 'platform', e.target.value)}><option>Instagram</option><option>LinkedIn</option><option>IMDb</option><option>Facebook</option><option>TikTok</option><option>X</option><option>Other</option></select><input className="flex-1 border-b text-sm" placeholder="@handle" value={s.handle} onChange={e => updateItem('socials', i, 'handle', e.target.value)} /><button onClick={() => removeItem('socials', i)}><X size={14} /></button></div>
                          ) : s.handle && <div key={i} className="text-sm font-medium flex items-center gap-2 text-blue-600"><span className="text-[9px] font-black text-gray-400 w-16 uppercase">{s.platform}</span> {s.handle}</div>
                        ))}
                        {isEditMode && <button onClick={() => addItem('socials')} className="text-[10px] text-blue-600 font-black">+ Add Social</button>}
                      </div>
                    </div>
                    <div className="space-y-4">
                      <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] flex items-center gap-2"><Globe size={12} /> Websites</h4>
                      <div className="space-y-2">
                        {formData.websites.map((w, i) => (
                          isEditMode ? (
                            <div key={i} className="flex gap-2"><input className="w-16 border rounded text-xs p-1" value={w.label} onChange={e => updateItem('websites', i, 'label', e.target.value)} /><input className="flex-1 border-b text-sm" placeholder="url" value={w.url} onChange={e => updateItem('websites', i, 'url', e.target.value)} /><button onClick={() => removeItem('websites', i)}><X size={14} /></button></div>
                          ) : w.url && <div key={i} className="text-sm font-medium flex items-center gap-2 text-blue-600"><span className="text-[9px] font-black text-gray-400 w-16 uppercase">{w.label}</span> <a href={w.url} target="_blank" rel="noreferrer" className="hover:underline">{w.url}</a></div>
                        ))}
                        {isEditMode && <button onClick={() => addItem('websites')} className="text-[10px] text-blue-600 font-black">+ Add Website</button>}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-4 space-y-8">
                  <div className="bg-gray-50 p-6 rounded-3xl border border-gray-100 space-y-6">
                    <h4 className="text-xs font-black uppercase tracking-widest border-b pb-3">Contact Details</h4>
                    <div className="space-y-4">
                      {formData.emails.map((e, i) => (
                        <div key={i}>
                          <span className="text-[9px] font-black text-gray-400 block uppercase">{isEditMode ? <select className="bg-transparent outline-none" value={e.label} onChange={val => updateItem('emails', i, 'label', val.target.value)}><option>Work</option><option>Private</option><option>Other</option></select> : e.label}</span>
                          {isEditMode ? (
                            <div className="flex gap-2 items-center">
                              <input className="flex-1 border-b border-gray-300 bg-transparent text-sm py-1 outline-none focus:border-blue-500" value={e.email} onChange={val => updateItem('emails', i, 'email', val.target.value)} />
                              <button onClick={() => removeItem('emails', i)} className="text-gray-300 hover:text-red-500"><X size={14} /></button>
                            </div>
                          ) : <div className="text-sm font-bold text-gray-700">{e.email || '—'}</div>}
                        </div>
                      ))}
                      {isEditMode && <button onClick={() => addItem('emails')} className="text-[10px] text-blue-600 font-black">+ Add Email</button>}

                      <div className="pt-4 border-t border-gray-100">
                        {formData.phones.map((p, i) => (
                          <div key={i} className="mb-4 last:mb-0">
                            <span className="text-[9px] font-black text-gray-400 block uppercase">{isEditMode ? <select className="bg-transparent outline-none" value={p.label} onChange={val => updateItem('phones', i, 'label', val.target.value)}><option>Mobile</option><option>Office</option><option>Home</option></select> : p.label}</span>
                            {isEditMode ? (
                              <div className="flex gap-2 items-center">
                                <PhoneInput international defaultCountry="BE" value={p.number} onChange={val => updateItem('phones', i, 'number', val || '')} className="flex-1 text-sm border-b border-gray-300 bg-transparent py-1" />
                                <button onClick={() => removeItem('phones', i)} className="text-gray-300 hover:text-red-500"><X size={14} /></button>
                              </div>
                            ) : <div className="text-sm font-bold text-gray-700">{p.number || '—'}</div>}
                          </div>
                        ))}
                        {isEditMode && <button onClick={() => addItem('phones')} className="text-[10px] text-blue-600 font-black">+ Add Phone</button>}
                      </div>
                    </div>
                  </div>

                  <div className="bg-gray-50 p-6 rounded-3xl border border-gray-100 space-y-6">
                    <h4 className="text-xs font-black uppercase tracking-widest border-b pb-3">Personnel Data</h4>
                    <div className="space-y-4">
                      <div>
                        <span className="text-[9px] font-black text-gray-400 block uppercase">Birthday</span>
                        {isEditMode ? <input type="date" className="w-full border-b border-gray-300 bg-transparent text-sm py-1 font-bold outline-none" value={formData.birthday} onChange={e => setFormData({...formData, birthday: e.target.value})} /> : <span className="text-sm font-bold text-gray-700">{formData.birthday || '—'}</span>}
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <span className="text-[9px] font-black text-gray-400 block uppercase">ID Card</span>
                          {isEditMode ? <input className="w-full border-b border-gray-300 bg-transparent text-sm py-1 font-bold outline-none" value={formData.idNumber} onChange={e => setFormData({...formData, idNumber: e.target.value})} /> : <span className="text-sm font-bold text-gray-700">{formData.idNumber || '—'}</span>}
                        </div>
                        <div>
                          <span className="text-[9px] font-black text-gray-400 block uppercase">Passport</span>
                          {isEditMode ? <input className="w-full border-b border-gray-300 bg-transparent text-sm py-1 font-bold outline-none" value={formData.passportNumber} onChange={e => setFormData({...formData, passportNumber: e.target.value})} /> : <span className="text-sm font-bold text-gray-700">{formData.passportNumber || '—'}</span>}
                        </div>
                      </div>
                      <div>
                        <span className="text-[9px] font-black text-gray-400 block uppercase">Vehicle License Plate</span>
                        {isEditMode ? <input className="w-full border-b border-gray-300 bg-transparent text-sm py-1 font-bold outline-none" value={formData.licensePlate} onChange={e => setFormData({...formData, licensePlate: e.target.value})} /> : <span className="text-sm font-bold text-gray-700">{formData.licensePlate || '—'}</span>}
                      </div>
                      
                      <div className="pt-2">
                        <span className="text-[9px] font-black text-gray-400 block uppercase mb-2">Drivers License</span>
                        <div className="flex flex-wrap gap-1">
                          {['B', 'BE', 'C', 'CE', 'D'].map(cat => (
                            isEditMode ? (
                              <button key={cat} onClick={() => setFormData({...formData, driversLicense: formData.driversLicense.includes(cat) ? formData.driversLicense.filter(x => x !== cat) : [...formData.driversLicense, cat]})} className={`px-2 py-1 rounded text-[10px] font-bold border transition ${formData.driversLicense.includes(cat) ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-gray-200 text-gray-400'}`}>{cat}</button>
                            ) : formData.driversLicense.includes(cat) && <span key={cat} className="bg-white border border-gray-200 px-2 py-1 rounded text-[10px] font-black text-gray-700">{cat}</span>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <span className="text-[9px] font-black text-gray-400 block uppercase">Dietary</span>
                          {isEditMode ? <input className="w-full border-b border-gray-300 bg-transparent text-sm py-1 font-bold outline-none" value={formData.dietary} onChange={e => setFormData({...formData, dietary: e.target.value})} /> : <span className="text-sm font-bold text-gray-700">{formData.dietary || '—'}</span>}
                        </div>
                        <div>
                          <span className="text-[9px] font-black text-gray-400 block uppercase">Size</span>
                          {isEditMode ? (
                            <select className="w-full border-b border-gray-300 bg-transparent text-sm py-1 font-bold outline-none" value={formData.clothingSize} onChange={e => setFormData({...formData, clothingSize: e.target.value})}>
                              <option value="">Select...</option>{['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'].map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                          ) : <span className="text-sm font-bold text-gray-700">{formData.clothingSize || '—'}</span>}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-8 border-t bg-gray-50 flex justify-end gap-3">
              {isEditMode ? <><button onClick={() => setIsEditMode(false)} className="px-6 py-2 text-sm font-bold text-gray-400 uppercase">Cancel</button><button onClick={handleUpdateMember} className="px-10 py-3 bg-blue-600 text-white rounded-xl text-sm font-black uppercase shadow-lg shadow-blue-100">Save Changes</button></> : <button onClick={() => setIsDetailsOpen(false)} className="px-10 py-3 bg-gray-900 text-white rounded-xl text-sm font-black uppercase">Close</button>}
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
              <select className="border rounded-xl px-4 py-3 text-sm w-full bg-white" value={formData.type} onChange={e => setFormData({...formData, type: e.target.value as any})}><option value="EMPLOYEE">Employee</option><option value="FREELANCER">Freelancer</option><option value="PARTNER_STAFF">Partner Staff</option></select>
              <div className="flex gap-3 pt-4"><button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 text-gray-400 font-bold text-xs uppercase">Cancel</button><button type="submit" className="flex-1 bg-blue-600 text-white py-4 rounded-2xl font-black text-xs uppercase shadow-lg shadow-blue-100">Initialize Profile</button></div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CrewList;
