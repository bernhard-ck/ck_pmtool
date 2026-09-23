import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_URL } from '../../api';
import { Loader2, Search, Check, ChevronDown } from 'lucide-react';

interface SearchableSelectProps {
  options: { id: number | string; name: string }[];
  value: number | string;
  onChange: (val: number | string) => void;
  placeholder: string;
}

const SearchableSelect: React.FC<SearchableSelectProps> = ({ options, value, onChange, placeholder }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  
  const filtered = options.filter(o => o.name.toLowerCase().includes(search.toLowerCase()));
  const selectedName = options.find(o => String(o.id) === String(value))?.name;

  return (
    <div className="relative">
      <div 
        className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500 bg-white cursor-pointer flex justify-between items-center"
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className={selectedName ? "text-gray-900" : "text-gray-500"}>{selectedName || placeholder}</span>
        <ChevronDown size={16} className="text-gray-400" />
      </div>

      {isOpen && (
        <div className="absolute z-10 top-full mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-xl max-h-60 flex flex-col">
          <div className="p-2 border-b border-gray-100 sticky top-0 bg-white">
            <div className="relative">
              <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
              <input 
                autoFocus
                type="text" 
                className="w-full pl-8 pr-2 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded focus:outline-none focus:border-blue-500"
                placeholder="Search..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="overflow-y-auto p-1 flex-1">
            <button
              type="button"
              className={`w-full text-left px-3 py-2 text-sm rounded ${!value ? 'bg-blue-50 text-blue-700' : 'hover:bg-gray-50 text-gray-700'}`}
              onClick={() => { onChange(''); setIsOpen(false); setSearch(''); }}
            >
              {placeholder}
            </button>
            {filtered.map(opt => (
              <button
                key={opt.id}
                type="button"
                className={`w-full text-left px-3 py-2 text-sm rounded flex justify-between items-center ${String(opt.id) === String(value) ? 'bg-blue-50 text-blue-700' : 'hover:bg-gray-50 text-gray-700'}`}
                onClick={() => { onChange(opt.id); setIsOpen(false); setSearch(''); }}
              >
                {opt.name}
                {String(opt.id) === String(value) && <Check size={14} />}
              </button>
            ))}
            {filtered.length === 0 && <div className="p-3 text-xs text-center text-gray-400">No results found</div>}
          </div>
        </div>
      )}
    </div>
  );
};

interface AssetFormModalProps {
  asset?: any;
  onClose: () => void;
  onSaved: () => void;
}

const AssetFormModal: React.FC<AssetFormModalProps> = ({ asset, onClose, onSaved }) => {
  const [formData, setFormData] = useState({
    name: asset?.name || '',
    category: asset?.category || '',
    barcode: asset?.barcode || '',
    locationId: asset?.locationId || '',
    parentId: asset?.parentId || '',
    isCase: asset?.isCase || false,
    isConsumable: asset?.isConsumable || false,
    quantity: asset?.quantity || 1,
    weight: asset?.weight || '',
    dimLength: asset?.dimLength || '',
    dimWidth: asset?.dimWidth || '',
    dimHeight: asset?.dimHeight || '',
  });

  const [locations, setLocations] = useState<any[]>([]);
  const [parentAssets, setParentAssets] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [locRes, assetsRes] = await Promise.all([
          axios.get(`${API_URL}/api/locations`),
          axios.get(`${API_URL}/api/assets`)
        ]);
        setLocations(locRes.data);
        
        // Exclude the current asset from being its own parent. ONLY SHOW isCase === true
        const availableParents = assetsRes.data.filter((a: any) => 
          (!asset || a.id !== asset.id) && a.isCase
        );
        setParentAssets(availableParents);
      } catch (error) {
        console.error("Failed to fetch form dependencies", error);
      } finally {
        setIsFetching(false);
      }
    };
    fetchData();
  }, [asset]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    const payload = {
      ...formData,
      barcode: formData.barcode.trim() || null,
      category: formData.category.trim() || null,
      locationId: formData.locationId ? parseInt(formData.locationId as string) : null,
      parentId: formData.parentId ? parseInt(formData.parentId as string) : null,
      isCase: formData.isCase,
      isConsumable: formData.isConsumable,
      quantity: formData.quantity,
      weight: formData.weight ? parseFloat(formData.weight as string) : null,
      dimLength: formData.dimLength ? parseFloat(formData.dimLength as string) : null,
      dimWidth: formData.dimWidth ? parseFloat(formData.dimWidth as string) : null,
      dimHeight: formData.dimHeight ? parseFloat(formData.dimHeight as string) : null,
    };

    try {
      if (asset) {
        await axios.put(`${API_URL}/api/assets/${asset.id}`, payload);
      } else {
        await axios.post(`${API_URL}/api/assets`, payload);
      }
      onSaved();
    } catch (error: any) {
      console.error(error);
      alert(error.response?.data?.error || "Failed to save asset");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg flex flex-col my-auto overflow-visible relative">
        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 rounded-t-xl">
          <h3 className="font-bold text-gray-800">
            {asset ? 'Edit Asset' : 'Add New Asset'}
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 font-bold">&times;</button>
        </div>
        
        {isFetching ? (
          <div className="p-12 flex justify-center"><Loader2 className="animate-spin text-blue-600" size={32} /></div>
        ) : (
          <form onSubmit={handleSubmit} className="p-4 space-y-4">
            <div className="flex items-center gap-6 mb-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isCase}
                  onChange={(e) => setFormData({ ...formData, isCase: e.target.checked })}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                />
                <span className="text-sm font-semibold text-gray-800">This is a Parent Case</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isConsumable}
                  onChange={(e) => setFormData({ ...formData, isConsumable: e.target.checked })}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                />
                <span className="text-sm font-semibold text-gray-800">This is a Consumable</span>
              </label>
            </div>

            <div className="grid grid-cols-4 gap-4">
              <div className="col-span-3">
                <label className="block text-sm font-semibold text-gray-700 mb-1">Asset Name *</label>
                <input
                  required
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  placeholder="e.g. Red Komodo Body"
                />
              </div>
              <div className="col-span-1">
                <label className="block text-sm font-semibold text-gray-700 mb-1">Quantity</label>
                <input
                  type="number"
                  min="1"
                  value={formData.quantity}
                  onChange={(e) => setFormData({ ...formData, quantity: parseInt(e.target.value) || 1 })}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Category</label>
              <input
                type="text"
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                placeholder="e.g. Camera, Lighting, Audio"
              />
            </div>

            <div className="grid grid-cols-4 gap-4">
              <div className="col-span-1">
                <label className="block text-sm font-semibold text-gray-700 mb-1">Weight (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  value={formData.weight}
                  onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  placeholder="0.0"
                />
              </div>
              <div className="col-span-3">
                <label className="block text-sm font-semibold text-gray-700 mb-1">Dimensions (cm) <span className="text-gray-400 font-normal text-xs ml-2">Length × Width × Height</span></label>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    step="0.1"
                    value={formData.dimLength}
                    onChange={(e) => setFormData({ ...formData, dimLength: e.target.value })}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    placeholder="L"
                  />
                  <input
                    type="number"
                    step="0.1"
                    value={formData.dimWidth}
                    onChange={(e) => setFormData({ ...formData, dimWidth: e.target.value })}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    placeholder="W"
                  />
                  <input
                    type="number"
                    step="0.1"
                    value={formData.dimHeight}
                    onChange={(e) => setFormData({ ...formData, dimHeight: e.target.value })}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    placeholder="H"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Barcode / Serial Number</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={formData.barcode}
                  onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                  className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  placeholder="Scan or type barcode"
                />
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, barcode: `CK-${Math.random().toString(36).substring(2, 8).toUpperCase()}` })}
                  className="px-3 py-2 bg-gray-100 text-gray-600 rounded-lg text-sm font-semibold hover:bg-gray-200"
                >
                  Generate
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="relative">
                <label className="block text-sm font-semibold text-gray-700 mb-1">Parent Case</label>
                <SearchableSelect
                  options={parentAssets}
                  value={formData.parentId}
                  onChange={(val) => setFormData({ ...formData, parentId: val })}
                  placeholder="None (Standalone)"
                />
              </div>

              <div className="relative">
                <label className="block text-sm font-semibold text-gray-700 mb-1">Location</label>
                <SearchableSelect
                  options={locations}
                  value={formData.locationId}
                  onChange={(val) => setFormData({ ...formData, locationId: val })}
                  placeholder="-- Unassigned --"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-gray-100 mt-4">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50 rounded-lg"
                disabled={isLoading}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg flex items-center gap-2"
              >
                {isLoading ? <Loader2 size={16} className="animate-spin" /> : null}
                {asset ? 'Save Changes' : 'Create Asset'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default AssetFormModal;
