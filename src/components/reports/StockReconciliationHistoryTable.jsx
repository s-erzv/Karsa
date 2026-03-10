import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

const StockReconciliationHistoryTable = ({ reconciliations, products }) => {
  return (
    <div className="overflow-x-auto w-full">
      <div className="min-w-max">
        <Table>
          <TableHeader className="bg-slate-50/50 h-14">
            <TableRow className="border-0">
              <TableHead className="pl-10 text-[10px] font-bold uppercase tracking-widest text-slate-400 sticky left-0 z-20 bg-slate-50/50 backdrop-blur-md">Timestamp</TableHead>
              {products.map(product => (
                <TableHead key={product.id} className="text-center text-[10px] font-bold uppercase tracking-widest text-slate-400 px-6 whitespace-nowrap">{product.name}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {reconciliations.length > 0 ? (
              reconciliations.map(rec => (
                <TableRow key={rec.id} className="h-16 border-b border-slate-50 hover:bg-slate-50/30 transition-colors">
                  <TableCell className="pl-10 text-xs font-bold text-slate-600 sticky left-0 z-20 bg-white/90 backdrop-blur-md shadow-[4px_0_12px_-4px_rgba(0,0,0,0.05)] whitespace-nowrap">
                    {new Date(rec.reconciliation_date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </TableCell>
                  {products.map(product => {
                    const item = rec.items.find(i => i.product_id === product.id);
                    if (!item) return <TableCell key={product.id} className="text-center text-slate-300">-</TableCell>;
                    
                    const cellClass = item.difference > 0 ? 'text-emerald-500 bg-emerald-50/50' : item.difference < 0 ? 'text-rose-500 bg-rose-50/50' : 'text-slate-400';
                    const displayValue = item.physical_count;
                    
                    return (
                      <TableCell key={product.id} className="text-center p-2">
                        <div className={`mx-auto w-12 h-8 flex items-center justify-center rounded-lg font-black text-sm ${cellClass}`}>
                          {displayValue}
                        </div>
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={products.length + 1} className="h-32 text-center text-slate-400 font-medium italic">
                  No audit trail records found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};

export default StockReconciliationHistoryTable;