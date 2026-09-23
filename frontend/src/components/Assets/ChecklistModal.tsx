import React, { useState, useEffect } from 'react';

interface ChecklistModalProps {
  asset: any;
  action: 'checkout' | 'checkin';
  projects?: any[];
  users?: any[];
  onConfirm: (payload: any) => void;
  onCancel: () => void;
}

const ChecklistModal: React.FC<ChecklistModalProps> = ({ asset, action, projects = [], users = [], onConfirm, onCancel }) => {
  const [selectedProject, setSelectedProject] = useState<number | ''>('');
  const [selectedUser, setSelectedUser] = useState<number | ''>('');
  const [notes, setNotes] = useState('');
  
  const isBulk = asset.quantity > 1;
  const maxQty = asset.quantity;
  
  const [checkoutQty, setCheckoutQty] = useState(maxQty);
  
  const [returnedQty, setReturnedQty] = useState(maxQty);
  const [missingQty, setMissingQty] = useState(0);
  const [brokenQty, setBrokenQty] = useState(0);
  const [consumedQty, setConsumedQty] = useState(0);

  const [verifiedChildren, setVerifiedChildren] = useState<Record<number, boolean>>({});
  const [childQuantities, setChildQuantities] = useState<Record<number, { returnedQty: number, missingQty: number, brokenQty: number, consumedQty: number }>>({});

  const [flatChildren, setFlatChildren] = useState<any[]>([]);
  
  useEffect(() => {
    if (asset.children) {
      const flat: any[] = [];
      const seen = new Set();
      const extract = (list: any[], depth: number) => {
        list.forEach(a => {
          if (seen.has(a.id)) return;
          seen.add(a.id);
          flat.push({ ...a, _depth: depth });
          if (a.children) extract(a.children, depth + 1);
        });
      };
      extract(asset.children, 0);
      setFlatChildren(flat);
    }
  }, [asset]);

  useEffect(() => {
    if (asset.children) {
      const initQ: any = {};
      const seen = new Set();
      const extractQ = (list: any[]) => {
        list.forEach(c => {
          if (seen.has(c.id)) return;
          seen.add(c.id);
          initQ[c.id] = { returnedQty: c.quantity, missingQty: 0, brokenQty: 0, consumedQty: 0 };
          if (c.children) extractQ(c.children);
        });
      };
      extractQ(asset.children);
      setChildQuantities(initQ);
    }
  }, [asset]);

  const toggleChild = (id: number) => {
    setVerifiedChildren(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const updateChildQty = (id: number, field: string, val: number) => {
    setChildQuantities(prev => ({
      ...prev,
      [id]: { ...prev[id], [field]: val }
    }));
  };

  const hasChildren = asset.children && asset.children.length > 0;
  
  const allVerified = !hasChildren || flatChildren.every((c: any) => {
    if (action === 'checkin' && c.quantity > 1) {
      const q = childQuantities[c.id];
      if (!q) return false;
      return (q.returnedQty + q.missingQty + q.brokenQty + q.consumedQty) === c.quantity;
    }
    return !!verifiedChildren[c.id];
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    console.log("Submit triggered", { action, payload: {} });
    
    if (action === 'checkout' && !selectedProject && !selectedUser) {
      alert("Please assign to either a Project or a User.");
      return;
    }
    
    if (action === 'checkin' && isBulk) {
      const total = returnedQty + missingQty + brokenQty + consumedQty;
      if (total !== maxQty) {
        alert(`The sum of returned, missing, broken, and consumed must equal ${maxQty}. Current sum is ${total}.`);
        return;
      }
    }

    const payload: any = { notes };

    if (action === 'checkout') {
      if (selectedProject) payload.projectId = parseInt(selectedProject as string);
      if (selectedUser) payload.assigneeId = parseInt(selectedUser as string);
      if (isBulk) payload.quantity = checkoutQty;
      // For checkout, just send childIds of verified items
      payload.childIds = Object.keys(verifiedChildren).filter(k => verifiedChildren[parseInt(k)]).map(k => parseInt(k));
    } else {
      if (isBulk) {
        payload.returnedQty = returnedQty;
        payload.missingQty = missingQty;
        payload.brokenQty = brokenQty;
        payload.consumedQty = consumedQty;
      }
      
      const childrenUpdates: any[] = [];
      flatChildren.forEach((c: any) => {
        if (c.quantity > 1) {
          const q = childQuantities[c.id];
          if (q) {
            childrenUpdates.push({ id: c.id, ...q });
          }
        } else {
          if (verifiedChildren[c.id]) {
            childrenUpdates.push({ id: c.id, returnedQty: -1 }); // simple return
          }
        }
      });
      payload.childrenUpdates = childrenUpdates;
    }

    onConfirm(payload);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 shrink-0">
          <h3 className="font-bold text-gray-800">
            {action === 'checkout' ? 'Check Out Asset' : 'Check In Asset'}
          </h3>
          <button onClick={onCancel} className="text-gray-400 hover:text-gray-600 font-bold">&times;</button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-4 space-y-4 overflow-y-auto">
          <div className="bg-blue-50 p-3 rounded-lg border border-blue-100 flex justify-between items-center">
            <div>
              <p className="font-semibold text-blue-900">{asset.name}</p>
              <p className="text-xs text-blue-700">Barcode: {asset.barcode || 'N/A'}</p>
            </div>
            {isBulk && (
               <div className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-bold">
                 Qty: {maxQty}
               </div>
            )}
          </div>

          {action === 'checkout' && (
            <div className="grid grid-cols-2 gap-4 bg-gray-50 p-3 rounded-lg border border-gray-200">
              {projects && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Assign to Project</label>
                  <select
                    value={selectedProject}
                    onChange={(e) => { setSelectedProject(e.target.value ? parseInt(e.target.value) : ''); setSelectedUser(''); }}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    <option value="">-- None --</option>
                    {projects.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
              )}
              {users && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Assign to User</label>
                  <select
                    value={selectedUser}
                    onChange={(e) => { setSelectedUser(e.target.value ? parseInt(e.target.value) : ''); setSelectedProject(''); }}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    <option value="">-- None --</option>
                    {users.map(u => (
                      <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {action === 'checkout' && isBulk && (
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Checkout Quantity (Max {maxQty})</label>
              <input
                type="number"
                min={1}
                max={maxQty}
                value={checkoutQty}
                onChange={(e) => setCheckoutQty(parseInt(e.target.value) || 1)}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          )}

          {action === 'checkin' && isBulk && (
            <div className="space-y-3 bg-gray-50 p-3 rounded-lg border border-gray-200">
              <p className="text-sm font-semibold text-gray-700">Return Quantities (Total must be {maxQty})</p>
              <div className="grid grid-cols-4 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-green-700 mb-1">Returned</label>
                  <input type="number" min={0} value={returnedQty} onChange={e => setReturnedQty(parseInt(e.target.value) || 0)} className="w-full rounded border px-2 py-1 text-sm border-gray-300 focus:border-green-500 focus:outline-none" />
                </div>
                {asset.isConsumable ? (
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-purple-700 mb-1">Consumed</label>
                    <input type="number" min={0} value={consumedQty} onChange={e => setConsumedQty(parseInt(e.target.value) || 0)} className="w-full rounded border px-2 py-1 text-sm border-gray-300 focus:border-purple-500 focus:outline-none" />
                  </div>
                ) : <div/>}
                <div>
                  <label className="block text-[10px] font-bold uppercase text-red-700 mb-1">Missing</label>
                  <input type="number" min={0} value={missingQty} onChange={e => setMissingQty(parseInt(e.target.value) || 0)} className="w-full rounded border px-2 py-1 text-sm border-gray-300 focus:border-red-500 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-orange-700 mb-1">Broken</label>
                  <input type="number" min={0} value={brokenQty} onChange={e => setBrokenQty(parseInt(e.target.value) || 0)} className="w-full rounded border px-2 py-1 text-sm border-gray-300 focus:border-orange-500 focus:outline-none" />
                </div>
              </div>
            </div>
          )}

          {hasChildren && (
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Verify Contents ({flatChildren.length} items)</label>
              <div className="border border-gray-200 rounded-lg overflow-hidden flex flex-col gap-px bg-gray-100">
                {flatChildren.map((child: any) => {
                  const cIsBulk = child.quantity > 1;
                  const cQ = childQuantities[child.id];
                  
                  if (action === 'checkin' && cIsBulk && cQ) {
                    const cTotal = cQ.returnedQty + cQ.missingQty + cQ.brokenQty + cQ.consumedQty;
                    const isValid = cTotal === child.quantity;
                    return (
                      <div key={child.id} className="bg-white p-3 hover:bg-gray-50 flex flex-col gap-2 border-b border-gray-100" style={{ paddingLeft: `${0.75 + (child._depth || 0) * 1.5}rem` }}>
                        <div className="flex justify-between items-center">
                          <span className="text-sm font-bold text-gray-900">{child.name}</span>
                          <span className="text-xs font-bold bg-gray-100 px-2 py-0.5 rounded text-gray-600">Qty: {child.quantity}</span>
                        </div>
                        <div className="grid grid-cols-4 gap-2">
                          <div>
                            <label className="block text-[9px] font-bold uppercase text-green-700 mb-1">Ret</label>
                            <input type="number" min={0} value={cQ.returnedQty} onChange={e => updateChildQty(child.id, 'returnedQty', parseInt(e.target.value)||0)} className="w-full rounded border px-2 py-1 text-xs border-gray-300" />
                          </div>
                          {child.isConsumable ? (
                            <div>
                              <label className="block text-[9px] font-bold uppercase text-purple-700 mb-1">Cons</label>
                              <input type="number" min={0} value={cQ.consumedQty} onChange={e => updateChildQty(child.id, 'consumedQty', parseInt(e.target.value)||0)} className="w-full rounded border px-2 py-1 text-xs border-gray-300" />
                            </div>
                          ) : <div/>}
                          <div>
                            <label className="block text-[9px] font-bold uppercase text-red-700 mb-1">Miss</label>
                            <input type="number" min={0} value={cQ.missingQty} onChange={e => updateChildQty(child.id, 'missingQty', parseInt(e.target.value)||0)} className="w-full rounded border px-2 py-1 text-xs border-gray-300" />
                          </div>
                          <div>
                            <label className="block text-[9px] font-bold uppercase text-orange-700 mb-1">Brk</label>
                            <input type="number" min={0} value={cQ.brokenQty} onChange={e => updateChildQty(child.id, 'brokenQty', parseInt(e.target.value)||0)} className="w-full rounded border px-2 py-1 text-xs border-gray-300" />
                          </div>
                        </div>
                        {!isValid && <p className="text-[10px] text-red-500 font-bold">Sum must be {child.quantity}</p>}
                      </div>
                    );
                  }
                  
                  return (
                    <label key={child.id} className="flex items-center p-3 bg-white hover:bg-gray-50 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!!verifiedChildren[child.id]}
                        onChange={() => toggleChild(child.id)}
                        className="rounded border-gray-300 text-blue-600 shadow-sm focus:ring focus:ring-blue-200"
                      />
                      <div className="ml-3 flex justify-between w-full pr-2">
                        <span className="text-sm font-medium text-gray-900">{child.name}</span>
                        {child.barcode && <span className="text-xs text-gray-400 font-mono">{child.barcode}</span>}
                      </div>
                    </label>
                  );
                })}
              </div>
              {!allVerified && <p className="text-xs text-amber-600 mt-1 font-medium">Please verify all items to ensure the case is complete.</p>}
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Notes (Optional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any damages, missing cables..."
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-gray-100 shrink-0 mt-4">
            <button type="button" onClick={onCancel} className="px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50 rounded-lg">Cancel</button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                handleSubmit(e as any);
              }}
              disabled={hasChildren && !allVerified}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-50"
            >
              Confirm {action === 'checkout' ? 'Check Out' : 'Check In'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ChecklistModal;
