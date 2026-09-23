import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_URL } from '../../api';
import { Loader2, History, Check } from 'lucide-react';

interface AssetHistoryModalProps {
  assetId: number;
  onClose: () => void;
}

const AssetHistoryModal: React.FC<AssetHistoryModalProps> = ({ assetId, onClose }) => {
  const [asset, setAsset] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchAsset = async () => {
      try {
        const res = await axios.get(`${API_URL}/api/assets/${assetId}`);
        setAsset(res.data);
      } catch (error) {
        console.error(error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchAsset();
  }, [assetId]);

  const handleResolveNote = async (logId: number) => {
    try {
      await axios.patch(`${API_URL}/api/assets/logs/${logId}/note`);
      setAsset((prev: any) => ({
        ...prev,
        logs: prev.logs.map((l: any) => l.id === logId ? { ...l, notes: null } : l)
      }));
    } catch (error) {
      console.error(error);
      alert("Failed to resolve note");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl flex flex-col max-h-[90vh] overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 shrink-0">
          <h3 className="font-bold text-gray-800 flex items-center gap-2">
            <History size={18} className="text-gray-500" />
            Asset History
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 font-bold">&times;</button>
        </div>
        
        <div className="p-4 overflow-y-auto flex-1 bg-white">
          {isLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="animate-spin text-blue-600" size={32} /></div>
          ) : asset ? (
            <div className="space-y-4">
              <div className="bg-blue-50 p-4 rounded-xl border border-blue-100 flex justify-between items-center">
                <div>
                  <h4 className="font-black text-blue-900 text-lg">{asset.name}</h4>
                  <p className="text-xs font-bold text-blue-700 mt-1 uppercase tracking-wider">{asset.category || 'Uncategorized'}</p>
                </div>
                {asset.barcode && (
                  <div className="bg-white px-3 py-1.5 rounded border border-blue-200 font-mono text-sm text-blue-800 font-bold">
                    {asset.barcode}
                  </div>
                )}
              </div>

              <div>
                <h4 className="font-bold text-gray-800 mb-3 text-sm flex items-center gap-2">
                  Activity Log
                </h4>
                
                {asset.logs && asset.logs.length > 0 ? (
                  <div className="space-y-3 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-slate-300 before:to-transparent">
                    {asset.logs.map((log: any) => (
                      <div key={log.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                        <div className="flex items-center justify-center w-10 h-10 rounded-full border border-white bg-slate-300 group-[.is-active]:bg-blue-500 text-white group-[.is-active]:text-white shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2">
                          <History size={16} />
                        </div>
                        <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-bold text-gray-900 text-sm">{log.action.replace(/_/g, ' ')}</span>
                            <span className="text-xs font-bold text-gray-400">
                              {new Date(log.createdAt).toLocaleDateString()} {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <p className="text-xs text-gray-500 mb-2">by {log.user.firstName} {log.user.lastName}</p>
                          {log.notes && (
                            <div className="bg-amber-50 p-2.5 rounded-lg border border-amber-100 relative group/note">
                              <p className="text-sm text-amber-800 italic pr-6">"{log.notes}"</p>
                              <button 
                                onClick={() => handleResolveNote(log.id)}
                                className="absolute top-2 right-2 text-amber-400 hover:text-green-600 bg-white hover:bg-green-50 rounded shadow-sm opacity-0 group-hover/note:opacity-100 transition-all p-1"
                                title="Resolve Note"
                              >
                                <Check size={14} />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-400 text-sm font-medium border-2 border-dashed border-gray-100 rounded-xl">
                    No activity logs found for this asset.
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-red-500">Asset not found</div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AssetHistoryModal;
