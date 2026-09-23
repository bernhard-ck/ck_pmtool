import React, { useState, useEffect } from 'react';
import Barcode from 'react-barcode';
import QRCode from 'react-qr-code';
import { Printer, Minus, Plus } from 'lucide-react';

interface PrintTagsModalProps {
  assets: any[];
  onClose: () => void;
}

const labelSizes = [
  { id: 'a4', name: 'A4 Sheet (Grid)', width: '', height: '', cols: 3 },
  { id: 'dymo-57-32', name: 'Dymo 57x32mm (11354)', width: '57mm', height: '32mm', cols: 1 },
  { id: 'dymo-89-28', name: 'Dymo 89x28mm (99010)', width: '89mm', height: '28mm', cols: 1 },
  { id: 'dymo-54-25', name: 'Dymo 54x25mm (11352)', width: '54mm', height: '25mm', cols: 1 },
];

const PrintTagsModal: React.FC<PrintTagsModalProps> = ({ assets, onClose }) => {
  const [selectedSize, setSelectedSize] = useState(labelSizes[0].id);
  const [copies, setCopies] = useState<Record<number, number>>({});

  useEffect(() => {
    const initialCopies: Record<number, number> = {};
    assets.forEach(a => {
      initialCopies[a.id] = a.quantity || 1;
    });
    setCopies(initialCopies);
  }, [assets]);

  const updateCopies = (id: number, delta: number) => {
    setCopies(prev => ({
      ...prev,
      [id]: Math.max(0, (prev[id] || 0) + delta)
    }));
  };

  const handlePrint = () => {
    window.print();
  };

  const sizeConfig = labelSizes.find(s => s.id === selectedSize) || labelSizes[0];

  const tagsToPrint = assets.flatMap(asset => 
    Array.from({ length: copies[asset.id] || 0 }).map((_, i) => ({ ...asset, _printKey: `${asset.id}-${i}` }))
  );

  return (
    <>
      <style>
        {`
          @media print {
            body * {
              visibility: hidden;
            }
            #printable-area, #printable-area * {
              visibility: visible;
            }
            #printable-area {
              position: absolute;
              left: 0;
              top: 0;
              width: 100%;
              margin: 0;
              padding: 0;
              background: white;
            }
            
            ${sizeConfig.id !== 'a4' ? `
              @page {
                size: ${sizeConfig.width} ${sizeConfig.height};
                margin: 0;
              }
              .label-tag {
                width: ${sizeConfig.width};
                height: ${sizeConfig.height};
                page-break-after: always;
                border: none !important;
                margin: 0 !important;
                box-sizing: border-box;
                display: flex;
                flex-direction: column;
                justify-content: center;
              }
            ` : ''}
          }
        `}
      </style>

      <div className="fixed inset-0 z-[100] flex flex-col bg-white overflow-hidden print:static print:h-auto print:overflow-visible">
        
        {/* Non-Printable Header & Controls */}
        <div className="p-4 border-b border-gray-200 bg-gray-50 flex flex-col md:flex-row justify-between items-start md:items-center print:hidden shadow-sm shrink-0 gap-4">
          <div>
            <h2 className="font-black text-gray-900 uppercase tracking-tight text-xl">Print Asset Tags</h2>
            <p className="text-xs text-gray-500 font-medium">Selected {assets.length} items. Total tags: {tagsToPrint.length}</p>
          </div>
          
          <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto">
            <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-lg border border-gray-200 shadow-sm w-full md:w-auto">
              <label className="text-xs font-bold text-gray-500 uppercase">Label Size:</label>
              <select 
                value={selectedSize}
                onChange={e => setSelectedSize(e.target.value)}
                className="text-sm font-bold text-gray-900 focus:outline-none bg-transparent"
              >
                {labelSizes.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>

            <div className="flex gap-2 w-full md:w-auto">
              <button onClick={onClose} className="flex-1 md:flex-none px-4 py-2 font-semibold text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-50">
                Cancel
              </button>
              <button onClick={handlePrint} className="flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2 font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 shadow-sm">
                <Printer size={18} />
                Print {tagsToPrint.length} Tags
              </button>
            </div>
          </div>
        </div>

        {/* Sidebar + Preview Layout */}
        <div className="flex flex-1 overflow-hidden print:overflow-visible">
          
          {/* Controls Sidebar */}
          <div className="w-80 bg-white border-r border-gray-200 overflow-y-auto p-4 print:hidden flex-shrink-0">
            <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-4">Set Quantities</h3>
            <div className="space-y-3">
              {assets.map(asset => (
                <div key={asset.id} className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex flex-col gap-2">
                  <div className="flex justify-between items-start">
                    <span className="text-sm font-bold text-gray-900 leading-tight">{asset.name}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-gray-500 font-mono">{asset.barcode || 'NO BARCODE'}</span>
                    <div className="flex items-center gap-2 bg-white rounded-lg border border-gray-200 p-1">
                      <button onClick={() => updateCopies(asset.id, -1)} className="p-1 text-gray-400 hover:text-red-500 rounded"><Minus size={14}/></button>
                      <span className="text-xs font-bold w-4 text-center">{copies[asset.id] || 0}</span>
                      <button onClick={() => updateCopies(asset.id, 1)} className="p-1 text-gray-400 hover:text-green-500 rounded"><Plus size={14}/></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Printable Area Preview */}
          <div className="flex-1 overflow-y-auto bg-gray-100 p-8 print:p-0 print:bg-white" id="printable-area">
            <div className={`mx-auto ${sizeConfig.id === 'a4' ? 'max-w-4xl bg-white p-8 shadow-sm rounded-xl print:shadow-none' : 'print:bg-white print:m-0 print:p-0'}`}>
              <div className={sizeConfig.id === 'a4' ? 'grid grid-cols-2 md:grid-cols-3 gap-6 print:grid-cols-3' : 'flex flex-col'}>
                {tagsToPrint.map((tag) => (
                  <div 
                    key={tag._printKey} 
                    className={`label-tag bg-white flex flex-col items-center justify-between text-center overflow-hidden
                      ${sizeConfig.id === 'a4' 
                        ? 'border-2 border-dashed border-gray-300 rounded-xl p-4 print:border-solid print:border-gray-800 break-inside-avoid' 
                        : 'border border-gray-200 shadow-sm mx-auto mb-4 p-2'}`}
                    style={sizeConfig.id !== 'a4' ? { width: sizeConfig.width, height: sizeConfig.height } : {}}
                  >
                    <div className="w-full flex-shrink-0">
                      <h4 className={`font-black text-gray-900 leading-tight uppercase line-clamp-1 ${sizeConfig.id === 'a4' ? 'text-sm' : 'text-[9px]'} overflow-hidden`}>{tag.name}</h4>
                    </div>
                    
                    <div className="flex flex-col items-center gap-0.5 w-full flex-1 justify-center min-h-0">
                      {tag.barcode ? (
                        <div className="flex flex-col items-center justify-center">
                          {sizeConfig.id === 'a4' && (
                            <div className="mb-1">
                              <QRCode value={tag.barcode} size={50} level="M" />
                            </div>
                          )}
                          <div className={`origin-center ${sizeConfig.id === 'a4' ? 'scale-100' : 'scale-50'}`}>
                            <Barcode value={tag.barcode} format="CODE128" width={1.5} height={25} displayValue={true} fontSize={12} background="transparent" margin={0} />
                          </div>
                        </div>
                      ) : (
                        <div className="text-[8px] text-gray-400 font-bold uppercase py-2">No Barcode</div>
                      )}
                    </div>

                    <div className="w-full flex justify-between items-end border-t border-gray-100 pt-1 mt-auto flex-shrink-0">
                      <span className={`font-black uppercase text-gray-400 ${sizeConfig.id === 'a4' ? 'text-[8px]' : 'text-[6px]'}`}>CK Productions</span>
                      {tag.isCase && <span className={`font-black uppercase bg-blue-100 text-blue-800 rounded ${sizeConfig.id === 'a4' ? 'text-[8px] px-1.5 py-0.5' : 'text-[6px] px-1 py-px'}`}>CASE</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default PrintTagsModal;
