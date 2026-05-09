import { useState, useEffect } from 'react';
import { 
  collection, 
  getDocs, 
  query, 
  orderBy, 
  limit as firestoreLimit 
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { 
  Activity, 
  User, 
  Calendar, 
  Database,
  Search,
  Filter
} from 'lucide-react';
import { AuditLog } from '../../types';

export default function AdminAuditLogs() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadLogs() {
      try {
        const q = query(
          collection(db, 'audit_logs'), 
          orderBy('createdAt', 'desc'), 
          firestoreLimit(50)
        );
        const snap = await getDocs(q);
        setLogs(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as AuditLog)));
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadLogs();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black text-gray-900 tracking-tight">Logs e Auditoria</h1>
        <p className="text-gray-500 font-medium">Histórico completo de ações realizadas no sistema.</p>
      </div>

      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="p-4 bg-gray-50/50 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input 
                type="text" 
                placeholder="Filtrar por ação ou admin..."
                className="pl-10 pr-4 py-2 bg-white border border-gray-100 rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <button className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-100 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-50">
              <Filter className="w-3.5 h-3.5" />
              Filtros
            </button>
          </div>
          <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{logs.length} logs recentes</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-[10px] font-black text-gray-400 uppercase tracking-widest bg-gray-50/30 border-b border-gray-100">
                <th className="px-8 py-4">Data/Hora</th>
                <th className="px-8 py-4">Admin</th>
                <th className="px-8 py-4">Ação</th>
                <th className="px-8 py-4">Entidade</th>
                <th className="px-8 py-4">Detalhes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {logs.map((log) => (
                <tr key={log.id} className="text-sm border-b border-gray-100 last:border-0 hover:bg-gray-50/30 transition-colors">
                  <td className="px-8 py-5 whitespace-nowrap">
                    <div className="flex items-center gap-2 text-gray-500 font-medium">
                      <Calendar className="w-3.5 h-3.5" />
                      {log.createdAt?.toDate ? log.createdAt.toDate().toLocaleString('pt-BR') : 'Agora'}
                    </div>
                  </td>
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center">
                        <User className="w-3 h-3 text-gray-400" />
                      </div>
                      <span className="font-bold text-gray-700">{log.adminEmail || 'Semaforo'}</span>
                    </div>
                  </td>
                  <td className="px-8 py-5 text-xs font-black">
                    <span className="px-2 py-1 bg-amber-50 text-amber-600 rounded-lg tracking-tighter">
                      {log.action}
                    </span>
                  </td>
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-2 text-gray-500 text-xs font-bold uppercase tracking-widest">
                      <Database className="w-3.5 h-3.5" />
                      {log.entityType}
                    </div>
                  </td>
                  <td className="px-8 py-5 text-gray-600 font-medium">
                    {log.details}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
