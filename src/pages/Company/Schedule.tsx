import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { collection, query, where, onSnapshot, orderBy, updateDoc, doc, addDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { Calendar as CalendarIcon, Clock, User, Phone, CheckCircle, XCircle, MoreVertical, Filter, ChevronLeft, ChevronRight, Edit2, Trash2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export default function CompanySchedule() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterDate, setFilterDate] = useState(new Date().toISOString().split('T')[0]);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  useEffect(() => {
    let unsubscribe: () => void;
    if (!profile?.companyId) return;

    setLoading(true);
    const q = query(
      collection(db, 'appointments'), 
      where('companyId', '==', profile.companyId),
      where('date', '==', filterDate),
      orderBy('startTime', 'asc')
    );

    unsubscribe = onSnapshot(q, (snapshot) => {
      setAppointments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    }, (err) => {
      console.error("Schedule error:", err);
      setLoading(false);
    });

    return () => unsubscribe && unsubscribe();
  }, [profile, filterDate]);

  useEffect(() => {
    setOpenMenuId(null);
  }, [filterDate]);

  const updateStatus = async (id: string, newStatus: string, clientId: string, clientName: string) => {
    try {
      await updateDoc(doc(db, 'appointments', id), { status: newStatus });
      setAppointments(prev => prev.map(a => a.id === id ? { ...a, status: newStatus } : a));

      // Send Notification to Client
      const statusTranslations: any = {
        'CONFIRMED': 'Confirmado',
        'CANCELLED': 'Cancelado',
        'COMPLETED': 'Finalizado',
        'NOSHOW': 'Não Comparecimento'
      };

      await addDoc(collection(db, 'notifications'), {
        recipientId: clientId,
        companyId: profile?.companyId,
        title: `Agendamento ${statusTranslations[newStatus] || newStatus}`,
        message: `Seu agendamento em ${profile?.fantasyName || 'nossa unidade'} foi ${statusTranslations[newStatus]?.toLowerCase() || newStatus}.`,
        type: 'APPOINTMENT_CHANGE',
        read: false,
        createdAt: new Date(),
        link: '/planner'
      });
    } catch (err) {
      console.error(err);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'CONFIRMED': return 'bg-green-100 text-green-700';
      case 'CANCELLED': return 'bg-red-100 text-red-700';
      case 'NOSHOW': return 'bg-gray-100 text-gray-700';
      case 'COMPLETED': return 'bg-blue-100 text-blue-700';
      default: return 'bg-orange-100 text-orange-700';
    }
  };

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-gray-900 tracking-tight">Agenda</h1>
          <p className="text-gray-500 font-medium tracking-wide">Visualize e gerencie seus horários.</p>
        </div>
        
        {/* Date Selector */}
        <div className="flex items-center gap-2 bg-white p-2 rounded-2xl border border-gray-100 shadow-sm">
           <button 
             onClick={() => {
                const d = new Date(filterDate);
                d.setDate(d.getDate() - 1);
                setFilterDate(d.toISOString().split('T')[0]);
             }}
             className="p-2 hover:bg-gray-50 rounded-xl text-gray-400 trasition-colors"
           >
             <ChevronLeft className="w-5 h-5" />
           </button>
           <div className="px-4 text-sm font-black text-gray-900 flex items-center gap-2 min-w-[140px] justify-center">
             <CalendarIcon className="w-4 h-4 text-primary" />
             {format(new Date(filterDate + 'T12:00:00'), "dd 'de' MMMM", { locale: ptBR })}
           </div>
           <button 
             onClick={() => {
                const d = new Date(filterDate);
                d.setDate(d.getDate() + 1);
                setFilterDate(d.toISOString().split('T')[0]);
             }}
             className="p-2 hover:bg-gray-50 rounded-xl text-gray-400 transition-colors"
           >
             <ChevronRight className="w-5 h-5" />
           </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-3">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.15em]">FILTRAGEM:</span>
            <div className="flex bg-slate-100 p-0.5 rounded-lg">
              <button className="text-[10px] font-black px-3 py-1.5 bg-white shadow-sm rounded-md text-indigo-600 uppercase tracking-widest">TODOS</button>
              <button className="text-[10px] font-black px-3 py-1.5 text-slate-400 hover:text-slate-600 uppercase tracking-widest transition-colors">PENDENTES</button>
            </div>
          </div>
          <button className="p-2 text-slate-400 hover:bg-white rounded-lg border border-transparent hover:border-slate-200 transition-all">
            <Filter className="w-4 h-4" />
          </button>
        </div>

        <div className="divide-y divide-slate-100 min-h-[400px]">
          {loading ? (
            [1, 2, 3, 4].map(i => <div key={i} className="h-20 bg-slate-50/50 animate-pulse border-b border-slate-100" />)
          ) : appointments.length > 0 ? appointments.map((appointment) => (
            <div key={appointment.id} className="px-5 py-3.5 hover:bg-slate-50/50 transition-colors flex flex-col md:flex-row md:items-center gap-4 group border-l-4 border-l-transparent hover:border-l-indigo-500">
              <div className="flex items-center gap-4 md:w-32 shrink-0">
                <div className="text-xl font-black text-slate-900 tracking-tighter flex flex-col items-center">
                  {appointment.startTime}
                  <span className="text-[9px] text-slate-400 font-black uppercase tracking-[0.1em]">CHECK-IN</span>
                </div>
                <div className="h-8 w-px bg-slate-200 hidden md:block" />
              </div>

              <div className="flex-1 flex flex-col md:flex-row items-start md:items-center gap-2 md:gap-8 min-w-0">
                 <div className="space-y-0.5 min-w-0 flex-1">
                   <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5 truncate uppercase tracking-tight">
                     {appointment.clientName}
                     {appointment.status === 'CONFIRMED' && <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />}
                   </h3>
                   <div className="flex items-center gap-3 text-[10px] text-slate-500 font-bold uppercase tracking-wide">
                      <span className="flex items-center gap-1 text-indigo-600 shrink-0">
                        <Clock className="w-3 h-3" />
                        {appointment.serviceName}
                      </span>
                      <span className="flex items-center gap-1 truncate">
                        <User className="w-3 h-3" />
                        {appointment.employeeName}
                      </span>
                   </div>
                 </div>

                 <div className="flex items-center gap-3 shrink-0 ml-auto md:ml-0">
                    <span className={cn(
                      "px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest border",
                      appointment.status === 'CONFIRMED' ? "bg-emerald-50 text-emerald-700 border-emerald-100" :
                      appointment.status === 'CANCELLED' ? "bg-rose-50 text-rose-700 border-rose-100" :
                      appointment.status === 'NOSHOW' ? "bg-slate-100 text-slate-600 border-slate-200" :
                      appointment.status === 'COMPLETED' ? "bg-indigo-50 text-indigo-700 border-indigo-100" :
                      "bg-amber-50 text-amber-700 border-amber-100"
                    )}>
                      {appointment.status}
                    </span>
                    <div className="flex items-center gap-1">
                      {appointment.status === 'PENDING' && (
                        <button 
                          onClick={() => updateStatus(appointment.id, 'CONFIRMED', appointment.clientId, appointment.clientName)}
                          className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg border border-transparent hover:border-emerald-100 transition-colors"
                          title="Confirmar"
                        >
                          <CheckCircle className="w-4 h-4" />
                        </button>
                      )}
                      <button 
                        onClick={() => updateStatus(appointment.id, 'CANCELLED', appointment.clientId, appointment.clientName)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg border border-transparent hover:border-rose-100 transition-colors"
                        title="Cancelar"
                      >
                        <XCircle className="w-4 h-4" />
                      </button>
                      
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setOpenMenuId(openMenuId === appointment.id ? null : appointment.id)}
                          className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-lg border border-transparent hover:border-slate-200 transition-colors"
                          aria-expanded={openMenuId === appointment.id}
                          aria-haspopup="menu"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                        {openMenuId === appointment.id && (
                          <div className="absolute right-0 top-full mt-1 w-44 bg-white rounded-xl shadow-2xl border border-slate-100 py-1 z-50">
                           <button 
                             type="button"
                             onClick={() => {
                               navigate('/dashboard/manual-booking', { state: { editAppointmentId: appointment.id } });
                               setOpenMenuId(null);
                             }}
                             className="w-full px-4 py-2 text-left text-[10px] font-black uppercase tracking-widest text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 flex items-center gap-2"
                           >
                             <Edit2 className="w-3.5 h-3.5" /> Editar
                           </button>
                           <button 
                             type="button"
                             onClick={() => {
                               if (window.confirm('TEM CERTEZA QUE DESEJA EXCLUIR ESTE AGENDAMENTO?')) {
                                 deleteDoc(doc(db, 'appointments', appointment.id)).then(() => {
                                   setAppointments(prev => prev.filter(a => a.id !== appointment.id));
                                   setOpenMenuId(null);
                                   alert('AGENDAMENTO EXCLUÍDO!');
                                 }).catch(err => {
                                   console.error(err);
                                   alert('ERRO AO EXCLUIR.');
                                 });
                               }
                             }}
                             className="w-full px-4 py-2 text-left text-[10px] font-black uppercase tracking-widest text-rose-600 hover:bg-rose-50 flex items-center gap-2"
                           >
                             <Trash2 className="w-3.5 h-3.5" /> Excluir
                           </button>
                          </div>
                        )}
                      </div>
                    </div>
                 </div>
              </div>
            </div>
          )) : (
            <div className="py-24 text-center flex flex-col items-center opacity-50">
               <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mb-6">
                  <CalendarIcon className="w-10 h-10 text-gray-200" />
               </div>
               <h3 className="text-xl font-black text-gray-400">Nenhum agendamento para hoje.</h3>
               <p className="text-gray-300 font-medium">Seus compromissos aparecerão aqui conforme forem surgindo.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
