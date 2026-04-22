import React, { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { 
  Search, Filter, Building2, FileText, 
  DollarSign, Plus, Trash2, Edit3, Save,
  ChevronDown, Loader2, CreditCard, ArrowUpDown
} from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';

interface Invoice {
  id: number;
  projectId: number;
  amount: number;
  status: 'IN_PROGRESS' | 'READY' | 'SENT' | 'PAID' | 'HOLD';
  poNumber?: string;
  description?: string;
  date: string;
}

interface Project {
  id: number;
  name: string;
  status: string;
  client?: { name: string };
  salesBudget?: number;
  invoices: Invoice[];
}


const STATUS_COLORS: Record<string, string> = {
  'IN_PROGRESS': 'bg-blue-50 text-blue-600 border-blue-100',
  'READY': 'bg-purple-50 text-purple-600 border-purple-100',
  'SENT': 'bg-amber-50 text-amber-600 border-amber-100',
  'PAID': 'bg-green-50 text-green-600 border-green-100',
  'HOLD': 'bg-red-50 text-red-600 border-red-100'
};

const STATUS_LABELS: Record<string, string> = {
  'IN_PROGRESS': 'In Progress',
  'READY': 'Ready to Invoice',
  'SENT': 'Invoice Sent',
  'PAID': 'Paid',
  'HOLD': 'On Hold'
};

const SalesOverview: React.FC = () => {
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterProjectStatus, setFilterStatus] = useState('All');
  const [filterInvoiceStatus, setFilterInvoiceStatus] = useState('All');
  const [sortBy, setSortBy] = useState<string>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  
  const [expandedProjectId, setExpandedProjectId] = useState<number | null>(null);
  const [editingBudgetId, setEditingBudgetId] = useState<number | null>(null);
  const [tempBudget, setTempBudget] = useState('');
  const [isAddingInvoice, setIsAddingInvoice] = useState<number | null>(null);
  const [newInvoice, setNewInvoice] = useState({ amount: '', description: '', poNumber: '', status: 'IN_PROGRESS', date: new Date().toISOString().split('T')[0] });

  const fetchSalesData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get('http://localhost:3001/api/projects');
      setProjects(res.data);
    } catch (error) { console.error('Error fetching sales data:', error); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchSalesData(); }, [fetchSalesData]);

  const handleAddInvoice = async (projectId: number) => {
    if (!newInvoice.amount) return;
    try {
      await axios.post(`http://localhost:3001/api/projects/${projectId}/invoices`, newInvoice);
      setIsAddingInvoice(null);
      setNewInvoice({ amount: '', description: '', poNumber: '', status: 'IN_PROGRESS', date: new Date().toISOString().split('T')[0] });
      fetchSalesData();
    } catch (error) { alert('Failed to add invoice'); }
  };

  const handleUpdateInvoiceStatus = async (invoiceId: number, status: string) => {
    try {
      await axios.put(`http://localhost:3001/api/invoices/${invoiceId}`, { status });
      fetchSalesData();
    } catch (error) { alert('Update failed'); }
  };

  const handleDeleteInvoice = async (invoiceId: number) => {
    if (!window.confirm('Delete this invoice record?')) return;
    try {
      await axios.delete(`http://localhost:3001/api/invoices/${invoiceId}`);
      fetchSalesData();
    } catch (error) { alert('Delete failed'); }
  };

  const handleUpdateBudget = async (projectId: number) => {
    try {
      await axios.put(`http://localhost:3001/api/projects/${projectId}`, { salesBudget: tempBudget });
      setEditingBudgetId(null);
      fetchSalesData();
    } catch (error) { alert('Failed to update budget'); }
  };

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortDir('asc');
    }
  };

  const filteredProjects = projects.filter(p => {
    const matchesSearch = (p.name || '').toLowerCase().includes(searchTerm.toLowerCase()) || 
                          (p.client?.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (p.invoices || []).some(inv => (inv.poNumber || '').toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesProjectStatus = filterProjectStatus === 'All' || p.status === filterProjectStatus;
    const matchesInvoiceStatus = filterInvoiceStatus === 'All' || p.invoices.some(inv => inv.status === filterInvoiceStatus);
    
    return matchesSearch && matchesProjectStatus && matchesInvoiceStatus;
  }).sort((a, b) => {
    let valA: any = '';
    let valB: any = '';

    if (sortBy === 'name') { valA = a.name; valB = b.name; }
    else if (sortBy === 'status') { valA = a.status; valB = b.status; }
    else if (sortBy === 'budget') { valA = a.salesBudget || 0; valB = b.salesBudget || 0; }
    else if (sortBy === 'toBeInvoiced') {
      valA = (a.invoices || []).filter(inv => ['IN_PROGRESS', 'READY', 'HOLD'].includes(inv.status)).reduce((acc, inv) => acc + inv.amount, 0);
      valB = (b.invoices || []).filter(inv => ['IN_PROGRESS', 'READY', 'HOLD'].includes(inv.status)).reduce((acc, inv) => acc + inv.amount, 0);
    }
    else if (sortBy === 'invoiced') {
      valA = (a.invoices || []).filter(inv => ['SENT', 'PAID'].includes(inv.status)).reduce((acc, inv) => acc + inv.amount, 0);
      valB = (b.invoices || []).filter(inv => ['SENT', 'PAID'].includes(inv.status)).reduce((acc, inv) => acc + inv.amount, 0);
    }
    else if (sortBy === 'paid') {
      valA = (a.invoices || []).filter(inv => inv.status === 'PAID').reduce((acc, inv) => acc + inv.amount, 0);
      valB = (b.invoices || []).filter(inv => inv.status === 'PAID').reduce((acc, inv) => acc + inv.amount, 0);
    }

    if (valA < valB) return sortDir === 'asc' ? -1 : 1;
    if (valA > valB) return sortDir === 'asc' ? 1 : -1;
    return 0;
  });

  if (!user?.roles?.some(r => ['Admin', 'Accountant'].includes(r))) {
    return <div className="p-20 text-center font-black uppercase text-red-500 tracking-[0.3em]">Access Restricted</div>;
  }

  return (
    <div className="p-6 sm:p-10 space-y-10 max-w-[1600px] mx-auto animate-in fade-in duration-500">
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-8">
        <div>
          <h2 className="text-3xl sm:text-4xl font-black text-gray-900 tracking-tighter uppercase border-l-8 border-blue-600 pl-6 mb-2">Sales & Invoicing</h2>
          <p className="text-sm text-gray-500 font-medium">Manage project billing and track financial statuses.</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-4 w-full xl:w-auto">
          <div className="relative flex-1 sm:min-w-[300px]">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={20} />
            <input 
              className="w-full pl-12 pr-4 py-4 bg-white border border-gray-100 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-blue-500 transition shadow-sm font-bold uppercase tracking-tight"
              placeholder="SEARCH PROJECT, CLIENT OR PO..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          
          <div className="flex items-center gap-3 bg-white p-2 rounded-2xl border border-gray-100 shadow-sm">
            <Filter size={18} className="text-gray-300 ml-2" />
            <select className="bg-transparent border-none text-[10px] font-black uppercase tracking-widest outline-none pr-8" value={filterProjectStatus} onChange={e => setFilterStatus(e.target.value)}>
              <option value="All">All Projects</option>
              <option value="Lead">Leads</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
            </select>
            <div className="w-px h-4 bg-gray-100 mx-2" />
            <select className="bg-transparent border-none text-[10px] font-black uppercase tracking-widest outline-none pr-8" value={filterInvoiceStatus} onChange={e => setFilterInvoiceStatus(e.target.value)}>
              <option value="All">All Invoice Statuses</option>
              {Object.entries(STATUS_LABELS).map(([val, label]) => <option key={val} value={val}>{label}</option>)}
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-40"><Loader2 className="animate-spin mx-auto text-blue-600 mb-4" size={48} /><p className="text-[10px] font-black text-gray-400 uppercase tracking-widest animate-pulse">Loading Financial Data...</p></div>
      ) : filteredProjects.length === 0 ? (
        <div className="text-center py-40 bg-white rounded-[3rem] border-4 border-dashed border-gray-50 text-gray-300"><DollarSign size={64} className="mx-auto mb-6 opacity-20" /><div className="text-xl font-black uppercase tracking-[0.2em]">No Sales Records Found</div></div>
      ) : (
        <div className="bg-white rounded-[3rem] shadow-sm border border-gray-100 overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/50 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] border-b border-gray-100">
                <th className="px-8 py-6 cursor-pointer hover:text-blue-600 transition-colors group" onClick={() => handleSort('name')}>
                  <div className="flex items-center gap-2">Project & Client <ArrowUpDown size={12} className={`transition-all ${sortBy === 'name' ? 'opacity-100 text-blue-600' : 'opacity-0 group-hover:opacity-100 text-gray-300'}`} /></div>
                </th>
                <th className="px-6 py-6 text-center cursor-pointer hover:text-blue-600 transition-colors group" onClick={() => handleSort('status')}>
                  <div className="flex items-center justify-center gap-2">Operational Status <ArrowUpDown size={12} className={`transition-all ${sortBy === 'status' ? 'opacity-100 text-blue-600' : 'opacity-0 group-hover:opacity-100 text-gray-300'}`} /></div>
                </th>
                <th className="px-4 py-6 text-right cursor-pointer hover:text-blue-600 transition-colors group" onClick={() => handleSort('budget')}>
                  <div className="flex items-center justify-end gap-2">Target Budget <ArrowUpDown size={12} className={`transition-all ${sortBy === 'budget' ? 'opacity-100 text-blue-600' : 'opacity-0 group-hover:opacity-100 text-gray-300'}`} /></div>
                </th>
                <th className="px-4 py-6 text-right text-purple-600 cursor-pointer hover:text-purple-800 transition-colors group" onClick={() => handleSort('toBeInvoiced')}>
                  <div className="flex items-center justify-end gap-2">To be Invoiced <ArrowUpDown size={12} className={`transition-all ${sortBy === 'toBeInvoiced' ? 'opacity-100 text-purple-800' : 'opacity-0 group-hover:opacity-100 text-purple-200'}`} /></div>
                </th>
                <th className="px-4 py-6 text-right text-blue-600 cursor-pointer hover:text-blue-800 transition-colors group" onClick={() => handleSort('invoiced')}>
                  <div className="flex items-center justify-end gap-2">Invoiced <ArrowUpDown size={12} className={`transition-all ${sortBy === 'invoiced' ? 'opacity-100 text-blue-800' : 'opacity-0 group-hover:opacity-100 text-blue-200'}`} /></div>
                </th>
                <th className="px-4 py-6 text-right text-green-600 cursor-pointer hover:text-green-800 transition-colors group" onClick={() => handleSort('paid')}>
                  <div className="flex items-center justify-end gap-2">Paid <ArrowUpDown size={12} className={`transition-all ${sortBy === 'paid' ? 'opacity-100 text-green-800' : 'opacity-0 group-hover:opacity-100 text-green-200'}`} /></div>
                </th>
                <th className="px-8 py-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredProjects.map(project => {
                const invoices = project.invoices || [];
                const toBeInvoiced = invoices
                  .filter(inv => ['IN_PROGRESS', 'READY', 'HOLD'].includes(inv.status))
                  .reduce((acc, inv) => acc + inv.amount, 0);
                const totalInvoiced = invoices
                  .filter(inv => ['SENT', 'PAID'].includes(inv.status))
                  .reduce((acc, inv) => acc + inv.amount, 0);
                const totalPaid = invoices
                  .filter(inv => inv.status === 'PAID')
                  .reduce((acc, inv) => acc + inv.amount, 0);

                const isExpanded = expandedProjectId === project.id;
                const isEditingBudget = editingBudgetId === project.id;
                const displayBudget = project.salesBudget || 0;
                
                return (
                  <React.Fragment key={project.id}>
                    <tr className={`group transition-colors hover:bg-blue-50/10 ${isExpanded ? 'bg-blue-50/20' : ''}`}>
                      <td className="px-8 py-6">
                        <div className="flex flex-col gap-1">
                          <div className="font-black text-gray-900 uppercase tracking-tight text-base group-hover:text-blue-600 transition-colors">{project.name}</div>
                          <div className="flex items-center gap-2 text-[10px] font-bold text-gray-400 uppercase tracking-widest"><Building2 size={12} className="text-gray-300" /> {project.client?.name || 'No client linked'}</div>
                        </div>
                      </td>
                      <td className="px-6 py-6 text-center">
                        <span className={`px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest border shadow-sm ${project.status === 'Lead' ? 'bg-purple-100 text-purple-700 border-purple-200' : project.status === 'In Progress' ? 'bg-green-100 text-green-700 border-green-200' : 'bg-blue-100 text-blue-600 border-blue-200'}`}>{project.status}</span>
                      </td>
                      <td className="px-4 py-6 text-right font-black text-gray-900 tabular-nums text-sm">
                        {isEditingBudget ? (
                          <div className="flex items-center justify-end gap-2">
                            <input 
                              autoFocus
                              className="w-24 border border-blue-400 rounded-lg px-2 py-1 text-right text-xs outline-none shadow-inner"
                              value={tempBudget}
                              onChange={(e) => setTempBudget(e.target.value)}
                              onBlur={() => handleUpdateBudget(project.id)}
                              onKeyPress={(e) => e.key === 'Enter' && handleUpdateBudget(project.id)}
                            />
                          </div>
                        ) : (
                          <div 
                            className="cursor-pointer hover:text-blue-600 transition-colors group/budget flex items-center justify-end gap-2"
                            onClick={() => { setEditingBudgetId(project.id); setTempBudget(String(project.salesBudget || '')); }}
                          >
                            €{displayBudget.toLocaleString('de-DE', { minimumFractionDigits: 2 })}
                            <Edit3 size={12} className="opacity-0 group-hover/budget:opacity-100 text-blue-400" />
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-6 text-right">
                        <div className="font-black text-purple-600 text-sm tabular-nums">€{toBeInvoiced.toLocaleString('de-DE', { minimumFractionDigits: 2 })}</div>
                      </td>
                      <td className="px-4 py-6 text-right">
                        <div className="flex flex-col items-end">
                          <div className="font-black text-blue-600 text-sm tabular-nums">€{totalInvoiced.toLocaleString('de-DE', { minimumFractionDigits: 2 })}</div>
                          <div className="text-[8px] font-black text-gray-400 uppercase tracking-widest">{Math.round((totalInvoiced / (displayBudget || 1)) * 100)}% of target</div>
                        </div>
                      </td>
                      <td className="px-4 py-6 text-right">
                        <div className="font-black text-green-600 text-sm tabular-nums">€{totalPaid.toLocaleString('de-DE', { minimumFractionDigits: 2 })}</div>
                      </td>
                      <td className="px-8 py-6 text-right">
                        <button onClick={() => setExpandedProjectId(isExpanded ? null : project.id)} className={`p-3 rounded-2xl transition-all duration-300 ${isExpanded ? 'bg-blue-600 text-white rotate-180 shadow-lg shadow-blue-100' : 'bg-gray-50 text-gray-400 hover:bg-gray-100'}`}><ChevronDown size={20} /></button>
                      </td>
                    </tr>
                    
                    {isExpanded && (
                      <tr>
                        <td colSpan={6} className="px-8 py-10 bg-gray-50/30">
                          <div className="space-y-8 animate-in slide-in-from-top-4 duration-300">
                            <div className="flex justify-between items-center">
                              <h4 className="text-xs font-black text-gray-900 uppercase tracking-[0.3em] flex items-center gap-3"><CreditCard size={16} className="text-blue-600" /> Invoice Tracking</h4>
                              <button onClick={() => setIsAddingInvoice(project.id)} className="bg-white border border-gray-200 text-gray-900 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 hover:bg-gray-50 transition shadow-sm"><Plus size={14} /> Record New Invoice</button>
                            </div>

                            {isAddingInvoice === project.id && (
                              <div className="bg-white p-8 rounded-[2.5rem] border-2 border-blue-100 shadow-xl space-y-6">
                                <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
                                  <div className="space-y-1">
                                    <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Purchase Order</label>
                                    <input className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm uppercase" placeholder="e.g. PO-1234" value={newInvoice.poNumber} onChange={e => setNewInvoice({...newInvoice, poNumber: e.target.value})} />
                                  </div>
                                  <div className="space-y-1">
                                    <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Description</label>
                                    <input className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm" placeholder="e.g. 50% ADVANCE" value={newInvoice.description} onChange={e => setNewInvoice({...newInvoice, description: e.target.value})} />
                                  </div>
                                  <div className="space-y-1">
                                    <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Amount (€)</label>
                                    <input className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm" placeholder="0,00" value={newInvoice.amount} onChange={e => setNewInvoice({...newInvoice, amount: e.target.value})} />
                                  </div>
                                  <div className="space-y-1">
                                    <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Invoice Date</label>
                                    <input type="date" className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm" value={newInvoice.date} onChange={e => setNewInvoice({...newInvoice, date: e.target.value})} />
                                  </div>
                                  <div className="space-y-1">
                                    <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Initial Status</label>
                                    <select className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-bold bg-white uppercase" value={newInvoice.status} onChange={e => setNewInvoice({...newInvoice, status: e.target.value as any})}>
                                      {Object.entries(STATUS_LABELS).map(([val, label]) => <option key={val} value={val}>{label}</option>)}
                                    </select>
                                  </div>
                                </div>
                                <div className="flex justify-end gap-3 pt-2">
                                  <button onClick={() => setIsAddingInvoice(null)} className="px-6 py-3 text-[10px] font-black uppercase text-gray-400 hover:text-gray-600 transition">Cancel</button>
                                  <button onClick={() => handleAddInvoice(project.id)} className="bg-blue-600 text-white px-10 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg hover:bg-blue-700 transition">Create Record</button>
                                </div>
                              </div>
                            )}

                            <div className="grid grid-cols-1 gap-3">
                              {(project.invoices || []).length === 0 ? (
                                <div className="py-12 text-center bg-white/50 rounded-[2rem] border-2 border-dashed border-gray-100 text-gray-300 font-bold uppercase text-[10px] tracking-widest">No invoice history recorded.</div>
                              ) : (
                                project.invoices.map(inv => (
                                  <div key={inv.id} className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm flex flex-col md:flex-row justify-between items-center gap-6 group/inv">
                                    <div className="flex items-center gap-5">
                                      <div className="w-12 h-12 bg-gray-50 rounded-2xl flex items-center justify-center text-gray-400 border border-gray-100"><FileText size={20} /></div>
                                      <div>
                                        <div className="text-sm font-black text-gray-900 uppercase tracking-tight">{inv.description || 'General Invoice'}</div>
                                        <div className="flex items-center gap-3">
                                          <div className="text-[10px] font-bold text-gray-400 uppercase tracking-tighter">{new Date(inv.date).toLocaleDateString()}</div>
                                          {inv.poNumber && <div className="bg-gray-100 px-2 py-0.5 rounded text-[8px] font-black text-gray-500 uppercase tracking-widest">PO: {inv.poNumber}</div>}
                                        </div>
                                      </div>
                                    </div>
                                    
                                    <div className="flex items-center gap-10 flex-1 justify-end">
                                      <div className="text-right">
                                        <span className="text-[9px] font-black text-gray-400 uppercase block mb-1">Invoice Value</span>
                                        <span className="text-lg font-black text-gray-900 tabular-nums">€{inv.amount.toLocaleString('de-DE', { minimumFractionDigits: 2 })}</span>
                                      </div>
                                      
                                      <div className="w-48">
                                        <select 
                                          className={`w-full px-4 py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest border transition-all ${STATUS_COLORS[inv.status]}`}
                                          value={inv.status}
                                          onChange={(e) => handleUpdateInvoiceStatus(inv.id, e.target.value)}
                                        >
                                          {Object.entries(STATUS_LABELS).map(([val, label]) => <option key={val} value={val}>{label}</option>)}
                                        </select>
                                      </div>

                                      <button onClick={() => handleDeleteInvoice(inv.id)} className="p-3 text-gray-200 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all opacity-0 group-hover/inv:opacity-100"><Trash2 size={18} /></button>
                                    </div>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default SalesOverview;
