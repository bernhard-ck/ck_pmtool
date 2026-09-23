import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_URL } from '../../api';
import { Check, Package, Truck, QrCode, History, Search, Loader2, ChevronDown, ChevronRight, Plus, Edit3, Trash2, MapPin, Printer } from 'lucide-react';
import BarcodeScanner from './BarcodeScanner';
import ChecklistModal from './ChecklistModal';
import AssetFormModal from './AssetFormModal';
import LocationsModal from './LocationsModal';
import PrintTagsModal from './PrintTagsModal';
import LogisticsModal from './LogisticsModal';
import AssetHistoryModal from './AssetHistoryModal';

const AssetsList: React.FC = () => {
  const [assets, setAssets] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc'|'desc' }>({ key: 'name', direction: 'asc' });
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 50;

  const categories = Array.from(new Set(assets.map(a => a.category).filter(Boolean))).sort();

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc';
    setSortConfig({ key, direction });
  };

  // Auto-expand parents if they match via children
  useEffect(() => {
    setCurrentPage(1);
    if (searchTerm || filterCategory !== 'All' || filterStatus !== 'All') {
      const newExpanded: Record<number, boolean> = { ...expandedRowKeys };
      let changed = false;
      
      const checkMatch = (a: any) => {
        const matchesSearch = a.name.toLowerCase().includes(searchTerm.toLowerCase()) || (a.barcode && a.barcode.toLowerCase().includes(searchTerm.toLowerCase()));
        const matchesCategory = filterCategory === 'All' || a.category === filterCategory;
        const matchesStatus = filterStatus === 'All' || a.status === filterStatus;
        return matchesSearch && matchesCategory && matchesStatus;
      };

      assets.forEach(parent => {
        if (parent.children && parent.children.some(checkMatch)) {
          if (!newExpanded[parent.id]) {
            newExpanded[parent.id] = true;
            changed = true;
          }
        }
      });
      if (changed) setExpandedRowKeys(newExpanded);
    }
  }, [searchTerm, filterCategory, filterStatus, assets]);

  const getSortedAndFilteredAssets = (items: any[]) => {
    let filtered = items.filter(a => {
      const checkMatch = (item: any) => {
        const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) || (item.barcode && item.barcode.toLowerCase().includes(searchTerm.toLowerCase()));
        const matchesCategory = filterCategory === 'All' || item.category === filterCategory;
        const matchesStatus = filterStatus === 'All' || item.status === filterStatus;
        return matchesSearch && matchesCategory && matchesStatus;
      };
      
      return checkMatch(a) || (a.children && a.children.some(checkMatch));
    });

    if (!sortConfig) return filtered;
    filtered.sort((a, b) => {
      let valA = a[sortConfig.key] || '';
      let valB = b[sortConfig.key] || '';
      if (sortConfig.key === 'project') {
        valA = a.project?.name || '';
        valB = b.project?.name || '';
      }
      
      if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
      if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });

    return filtered;
  };
  
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [modalState, setModalState] = useState<{ isOpen: boolean; asset: any; action: 'checkout'|'checkin' }>({ isOpen: false, asset: null, action: 'checkout' });
  const [formModalState, setFormModalState] = useState<{ isOpen: boolean; asset?: any }>({ isOpen: false });
  const [isLocationsModalOpen, setIsLocationsModalOpen] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [historyModalAssetId, setHistoryModalAssetId] = useState<number | null>(null);
  const [isLogisticsModalOpen, setIsLogisticsModalOpen] = useState(false);
  const [selectedAssetIds, setSelectedAssetIds] = useState<number[]>([]);

  // For tree expansion
  const [expandedRowKeys, setExpandedRowKeys] = useState<Record<number, boolean>>({});

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [assetsRes, projectsRes, usersRes] = await Promise.all([
        axios.get(`${API_URL}/api/assets`),
        axios.get(`${API_URL}/api/projects`),
        axios.get(`${API_URL}/api/users`)
      ]);
      setAssets(assetsRes.data);
      setProjects(projectsRes.data);
      setUsers(usersRes.data);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleScan = async (barcode: string) => {
    setIsScannerOpen(false);
    try {
      const res = await axios.get(`${API_URL}/api/assets/barcode/${barcode}`);
      const asset = res.data;
      if (asset.status === 'AVAILABLE') {
        setModalState({ isOpen: true, asset, action: 'checkout' });
      } else {
        setModalState({ isOpen: true, asset, action: 'checkin' });
      }
    } catch (error) {
      alert("Asset not found for barcode: " + barcode);
    }
  };

  const handleConfirmAction = async (payload: any) => {
    try {
      if (modalState.action === 'checkout') {
        await axios.post(`${API_URL}/api/assets/${modalState.asset.id}/checkout`, payload);
      } else {
        await axios.post(`${API_URL}/api/assets/${modalState.asset.id}/checkin`, payload);
      }
      setModalState({ isOpen: false, asset: null, action: 'checkout' });
      fetchData();
    } catch (error) {
      console.error(error);
      alert("Failed to perform action");
    }
  };

  const handleResolveNote = async (logId: number) => {
    try {
      await axios.patch(`${API_URL}/api/assets/logs/${logId}/note`);
      fetchData();
    } catch (error) {
      console.error(error);
      alert("Failed to resolve note");
    }
  };

  const handleDeleteAsset = async (id: number) => {
    if (!window.confirm("Are you sure you want to delete this asset?")) return;
    try {
      await axios.delete(`${API_URL}/api/assets/${id}`);
      fetchData();
    } catch (error) {
      console.error(error);
      alert("Failed to delete asset");
    }
  };

  const handleStatusChange = async (id: number, newStatus: string) => {
    try {
      await axios.post(`${API_URL}/api/assets/${id}/status`, { status: newStatus });
      fetchData();
    } catch (error) {
      console.error(error);
      alert("Failed to change status");
    }
  };

  const toggleRow = (id: number) => {
    setExpandedRowKeys(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleConsume = async (asset: any) => {
    const qtyStr = window.prompt(`How many ${asset.name} are you consuming?`, "1");
    if (!qtyStr) return;
    const qty = parseInt(qtyStr);
    if (isNaN(qty) || qty <= 0) return alert("Invalid quantity");
    try {
      await axios.post(`${API_URL}/api/assets/${asset.id}/consume`, { quantity: qty });
      fetchData();
    } catch (error) {
      console.error(error);
      alert("Failed to consume item");
    }
  };

  const renderStatus = (asset: any) => {
    const statuses = ['AVAILABLE', 'IN_USE', 'BROKEN', 'MISSING', 'IN_REPAIR', 'TO_BE_REPLACED'];
    let badgeClass = "bg-emerald-50 text-emerald-700 border-emerald-200";
    if (asset.status === 'IN_USE') badgeClass = "bg-amber-50 text-amber-700 border-amber-200";
    if (['BROKEN', 'MISSING', 'IN_REPAIR', 'TO_BE_REPLACED'].includes(asset.status)) badgeClass = "bg-red-50 text-red-700 border-red-200";

    return (
      <div className="relative group inline-block">
        <select
          value={asset.status}
          onChange={(e) => handleStatusChange(asset.id, e.target.value)}
          className={`appearance-none inline-flex items-center gap-1.5 py-1 pl-2.5 pr-6 rounded-md text-xs font-bold border cursor-pointer focus:outline-none ${badgeClass}`}
        >
          {statuses.map(s => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
        </select>
        <ChevronDown size={12} className={`absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none ${badgeClass.split(' ')[1]}`} />
      </div>
    );
  };

  const toggleSelect = (id: number) => {
    setSelectedAssetIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const renderRow = (asset: any, depth: number = 0) => {
    const hasChildren = asset.children && asset.children.length > 0;
    const isExpanded = expandedRowKeys[asset.id];
    const isSelected = selectedAssetIds.includes(asset.id);
    
    return (
      <React.Fragment key={asset.id}>
        <tr className={`border-b border-gray-100 hover:bg-gray-50/50 ${depth > 0 ? 'bg-gray-50/30' : 'bg-white'} ${isSelected ? 'bg-blue-50/30' : ''}`}>
          <td className="p-4" style={{ paddingLeft: `${depth * 2 + 1}rem` }}>
            <div className="flex items-center gap-3">
              <input 
                type="checkbox" 
                checked={isSelected}
                onChange={() => toggleSelect(asset.id)}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 w-4 h-4 mr-2"
              />
              {hasChildren ? (
                <button onClick={() => toggleRow(asset.id)} className="text-gray-400 hover:text-gray-600">
                  {isExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                </button>
              ) : (
                <div className="w-[18px]"></div>
              )}
              <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-blue-50 text-blue-600 shrink-0">
                <Package size={16} />
              </div>
              <div>
                <p className="text-sm font-bold text-gray-900">
                  {asset.name} 
                  {asset.quantity > 1 && <span className="ml-1.5 text-xs text-gray-500 font-bold bg-gray-100 px-1.5 py-0.5 rounded">x{asset.quantity}</span>}
                </p>
                <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wider">{asset.category || 'Uncategorized'}</p>
                {(() => {
                  if (!asset.logs) return null;
                  const genericPrefixes = ['Checked in', 'Checked out', 'Marked ', 'Consumed ', 'Status changed to '];
                  const validLog = asset.logs.find((l: any) => l.notes && !genericPrefixes.some(p => l.notes.startsWith(p)));
                  if (!validLog) return null;
                  return (
                    <div className="flex items-center gap-1 mt-1">
                      <p className="text-[10px] text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded italic line-clamp-1 max-w-[180px]" title={validLog.notes}>"{validLog.notes}"</p>
                      <button 
                        onClick={(e) => { e.stopPropagation(); handleResolveNote(validLog.id); }} 
                        className="text-amber-500 hover:text-green-600 bg-amber-50 hover:bg-green-50 p-0.5 rounded transition-colors"
                        title="Resolve Note"
                      >
                        <Check size={12} />
                      </button>
                    </div>
                  );
                })()}
              </div>
            </div>
          </td>
          <td className="p-4 font-mono text-xs text-gray-500">{asset.barcode || '-'}</td>
          <td className="p-4">{renderStatus(asset)}</td>
          <td className="p-4">
            {asset.project ? (
              <span className="text-sm font-semibold text-gray-800">{asset.project.name}</span>
            ) : (
              <span className="text-sm text-gray-400">-</span>
            )}
          </td>
          <td className="p-4 text-right">
            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => setFormModalState({ isOpen: true, asset })}
                className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                title="Edit Asset"
              >
                <Edit3 size={16} />
              </button>
              <button
                onClick={() => setHistoryModalAssetId(asset.id)}
                className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                title="View History"
              >
                <History size={16} />
              </button>
              <button
                onClick={() => handleDeleteAsset(asset.id)}
                className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                title="Delete Asset"
              >
                <Trash2 size={16} />
              </button>
              <div className="w-px h-4 bg-gray-200 mx-1"></div>
              {asset.isConsumable ? (
                <button
                  onClick={() => handleConsume(asset)}
                  className="text-xs font-bold px-3 py-1.5 rounded-lg border transition-colors bg-white border-purple-200 text-purple-600 hover:bg-purple-50"
                >
                  Consume
                </button>
              ) : (
                <button
                  onClick={() => setModalState({ isOpen: true, asset, action: asset.status === 'AVAILABLE' ? 'checkout' : 'checkin' })}
                  className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition-colors ${
                    asset.status === 'AVAILABLE' 
                      ? 'bg-white border-blue-200 text-blue-600 hover:bg-blue-50' 
                      : 'bg-white border-amber-200 text-amber-600 hover:bg-amber-50'
                  }`}
                >
                  {asset.status === 'AVAILABLE' ? 'Check Out' : 'Check In'}
                </button>
              )}
            </div>
          </td>
        </tr>
        {hasChildren && isExpanded && (
          asset.children.map((child: any) => renderRow(child, depth + 1))
        )}
      </React.Fragment>
    );
  };

  const sortedAndFiltered = getSortedAndFilteredAssets(assets);
  const totalAssets = sortedAndFiltered.length;
  const paginatedAssets = sortedAndFiltered.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  return (
    <div className="max-w-[1600px] mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900 uppercase tracking-tight">Inventory & Assets</h1>
          <p className="text-sm font-medium text-gray-500 mt-1">Manage equipment, check-outs, and cases.</p>
        </div>
        <div className="flex gap-2">
          {selectedAssetIds.length > 0 && (
            <button 
              onClick={() => setIsPrintModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-xl font-bold hover:bg-gray-800 transition-colors shadow-sm"
            >
              <Printer size={18} />
              Print Tags ({selectedAssetIds.length})
            </button>
          )}
          <button 
            onClick={() => setIsLogisticsModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-50 transition-colors shadow-sm"
          >
            <Truck size={18} />
            Logistics
          </button>
          <button 
            onClick={() => setIsLocationsModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-50 transition-colors shadow-sm"
          >
            <MapPin size={18} />
            Locations
          </button>
          <button 
            onClick={() => setFormModalState({ isOpen: true })}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-50 transition-colors shadow-sm"
          >
            <Plus size={18} />
            Add Asset
          </button>
          <button 
            onClick={() => setIsScannerOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition-colors shadow-sm shadow-blue-200"
          >
            <QrCode size={18} />
            Scan Barcode
          </button>
        </div>
      </div>

        <div className="flex flex-col gap-4 mt-6">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white p-4 rounded-[2rem] shadow-sm border border-gray-100">
            <div className="relative w-full md:w-80 flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
              <input 
                className="w-full pl-12 pr-4 py-3 bg-gray-50 border border-gray-100 rounded-xl text-sm font-medium outline-none focus:ring-2 focus:ring-blue-500 transition"
                placeholder="Search assets..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
              />
            </div>
            
            <div className="flex items-center gap-2">
              <select 
                value={filterCategory} 
                onChange={e => setFilterCategory(e.target.value)}
                className="bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold text-gray-700 outline-none focus:border-blue-500"
              >
                <option value="All">All Categories</option>
                {categories.map((c: any) => <option key={c} value={c}>{c}</option>)}
              </select>

              <select 
                value={filterStatus} 
                onChange={e => setFilterStatus(e.target.value)}
                className="bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold text-gray-700 outline-none focus:border-blue-500"
              >
                <option value="All">All Statuses</option>
                <option value="AVAILABLE">Available</option>
                <option value="IN_USE">In Use</option>
                <option value="BROKEN">Broken</option>
                <option value="MISSING">Missing</option>
                <option value="IN_REPAIR">In Repair</option>
              </select>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 overflow-hidden">

        {isLoading ? (
          <div className="p-12 flex justify-center"><Loader2 className="animate-spin text-blue-600" size={32} /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              
            <thead className="bg-gray-50/50 border-b border-gray-100">
              <tr>
                <th className="px-4 py-3 text-left text-[10px] font-black uppercase tracking-widest text-gray-400 cursor-pointer hover:text-gray-600" onClick={() => handleSort('name')}>Asset Name</th>
                <th className="px-4 py-3 text-left text-[10px] font-black uppercase tracking-widest text-gray-400 cursor-pointer hover:text-gray-600" onClick={() => handleSort('barcode')}>Barcode</th>
                <th className="px-4 py-3 text-left text-[10px] font-black uppercase tracking-widest text-gray-400 cursor-pointer hover:text-gray-600" onClick={() => handleSort('status')}>Status</th>
                <th className="px-4 py-3 text-left text-[10px] font-black uppercase tracking-widest text-gray-400 cursor-pointer hover:text-gray-600" onClick={() => handleSort('project')}>Project</th>
                <th className="px-4 py-3 text-right text-[10px] font-black uppercase tracking-widest text-gray-400">Actions</th>
              </tr>
            </thead>

              <tbody>
              {paginatedAssets.map((asset: any) => renderRow(asset))}
            </tbody>
            </table>
          </div>
        )}
        
        <div className="flex items-center justify-between border-t border-gray-100 bg-white px-4 py-3 sm:px-6 mt-auto">
          <div className="flex flex-1 justify-between sm:hidden">
            <button onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))} disabled={currentPage === 1} className="relative inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Previous</button>
            <button onClick={() => setCurrentPage(prev => prev + 1)} disabled={currentPage * ITEMS_PER_PAGE >= totalAssets} className="relative ml-3 inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Next</button>
          </div>
          <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-gray-700">
                Showing <span className="font-medium">{(currentPage - 1) * ITEMS_PER_PAGE + 1}</span> to <span className="font-medium">{Math.min(currentPage * ITEMS_PER_PAGE, totalAssets)}</span> of <span className="font-medium">{totalAssets}</span> results
              </p>
            </div>
            <div>
              <nav className="isolate inline-flex -space-x-px rounded-md shadow-sm" aria-label="Pagination">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="relative inline-flex items-center rounded-l-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50"
                >
                  <span className="sr-only">Previous</span>
                  &larr;
                </button>
                <span className="relative inline-flex items-center px-4 py-2 text-sm font-semibold text-gray-900 ring-1 ring-inset ring-gray-300 focus:outline-offset-0">
                  Page {currentPage} of {Math.max(1, Math.ceil(totalAssets / ITEMS_PER_PAGE))}
                </span>
                <button
                  onClick={() => setCurrentPage(prev => prev + 1)}
                  disabled={currentPage * ITEMS_PER_PAGE >= totalAssets}
                  className="relative inline-flex items-center rounded-r-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50"
                >
                  <span className="sr-only">Next</span>
                  &rarr;
                </button>
              </nav>
            </div>
          </div>
        </div>
      </div>

      {isScannerOpen && (
        <BarcodeScanner 
          onScan={handleScan}
          onClose={() => setIsScannerOpen(false)}
        />
      )}

      {modalState.isOpen && (
        <ChecklistModal
          asset={modalState.asset}
          action={modalState.action}
          projects={projects} users={users}
          onConfirm={handleConfirmAction}
          onCancel={() => setModalState({ isOpen: false, asset: null, action: 'checkout' })}
        />
      )}

      {formModalState.isOpen && (
        <AssetFormModal
          asset={formModalState.asset}
          onClose={() => setFormModalState({ isOpen: false })}
          onSaved={() => {
            setFormModalState({ isOpen: false });
            fetchData();
          }}
        />
      )}

      {isLocationsModalOpen && (
        <LocationsModal onClose={() => setIsLocationsModalOpen(false)} />
      )}

      {isPrintModalOpen && (
        <PrintTagsModal 
          assets={assets.flatMap(a => [a, ...(a.children || [])]).filter(a => selectedAssetIds.includes(a.id))}
          onClose={() => setIsPrintModalOpen(false)}
        />
      )}
      
      {historyModalAssetId && (
        <AssetHistoryModal 
          assetId={historyModalAssetId}
          onClose={() => setHistoryModalAssetId(null)}
        />
      )}

      {isLogisticsModalOpen && (
        <LogisticsModal
          assets={assets}
          projects={projects}
          users={users}
          onClose={() => setIsLogisticsModalOpen(false)}
        />
      )}
    </div>
  );
};

export default AssetsList;
