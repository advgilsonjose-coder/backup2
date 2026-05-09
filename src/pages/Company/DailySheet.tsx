import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { collection, query, where, getDocs, onSnapshot, orderBy, Timestamp, updateDoc, doc, deleteDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { Appointment, AppointmentStatus, Unit, Employee } from '../../types';
import { 
  Calendar as CalendarIcon, 
  Search, 
  MessageSquare, 
  CheckCircle2, 
  Clock, 
  User, 
  ChevronLeft, 
  ChevronRight, 
  Filter, 
  Printer, 
  MapPin, 
  Loader2,
  MoreVertical,
  XCircle,
  AlertTriangle,
  RotateCcw,
  Check,
  Edit,
  Trash2
} from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '../../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

export default function CompanyDailySheet() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [filters, setFilters] = useState({
    unitId: 'all',
    employeeId: 'all',
    status: 'all'
  });
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null);

  useEffect(() => {
    let unsubscribe: () => void;
    if (!profile?.companyId) return;

    setLoading(true);
    async function setupData() {
      try {
        // Load Units & Employees once (storing them as they change less frequently)
        const [uSnap, eSnap] = await Promise.all([
          getDocs(query(collection(db, 'units'), where('companyId', '==', profile.companyId))),
          getDocs(query(collection(db, 'employees'), where('companyId', '==', profile.companyId)))
        ]);
        setUnits(uSnap.docs.map(d => ({ id: d.id, ...d.data() } as Unit)));
        setEmployees(eSnap.docs.map(d => ({ id: d.id, ...d.data() } as Employee)));

        // Real-time for appointments on selected date
        const q = query(
          collection(db, 'appointments'),
          where('companyId', '==', profile.companyId),
          where('date', '==', selectedDate),
          orderBy('startTime', 'asc')
        );

        unsubscribe = onSnapshot(q, (snapshot) => {
          setAppointments(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Appointment)));
          setLoading(false);
        }, (err) => {
          console.error("DailySheet snapshot error:", err);
          setLoading(false);
        });
      } catch (err) {
        console.error("DailySheet load error:", err);
        setLoading(false);
      }
    }

    setupData();
    return () => unsubscribe && unsubscribe();
  }, [profile?.companyId, selectedDate]);

  useEffect(() => {
    setOpenRowMenuId(null);
  }, [selectedDate]);

  const getStatusColor = (status: AppointmentStatus) => {
    switch (status) {
      case AppointmentStatus.CONFIRMED: return 'bg-green-50 text-green-600 border-green-100';
      case AppointmentStatus.PENDING: return 'bg-amber-50 text-amber-600 border-amber-100';
      case AppointmentStatus.CANCELLED: return 'bg-red-50 text-red-600 border-red-100';
      case AppointmentStatus.COMPLETED: return 'bg-indigo-50 text-indigo-600 border-indigo-100';
      case AppointmentStatus.NOSHOW: return 'bg-slate-50 text-slate-400 border-slate-100';
      case AppointmentStatus.RESCHEDULED: return 'bg-blue-50 text-blue-600 border-blue-100';
      default: return 'bg-gray-50 text-gray-400 border-gray-100';
    }
  };

  const getStatusText = (status: AppointmentStatus) => {
    switch (status) {
      case AppointmentStatus.CONFIRMED: return 'Confirmado';
      case AppointmentStatus.PENDING: return 'Pendente';
      case AppointmentStatus.CANCELLED: return 'Cancelado';
      case AppointmentStatus.COMPLETED: return 'Concluído';
      case AppointmentStatus.NOSHOW: return 'Não Compareceu';
      case AppointmentStatus.RESCHEDULED: return 'Reagendado';
      default: return status;
    }
  };

  const sendWhatsAppReminder = (app: Appointment) => {
    const message = `Olá, tudo bem?

Passando para lembrar do seu agendamento marcado para amanhã às ${app.startTime} com o profissional ${app.employeeName}.

Aguardamos sua presença. Qualquer dúvida, estamos à disposição!`;
    
    const phone = app.clientPhone.replace(/\D/g, '');
    window.open(`https://wa.me/55${phone}?text=${encodeURIComponent(message)}`, '_blank');
  };

  const updateStatus = async (appointmentId: string, newStatus: AppointmentStatus) => {
    try {
      await updateDoc(doc(db, 'appointments', appointmentId), { 
        status: newStatus,
        updatedAt: Timestamp.now(),
        ...(newStatus === AppointmentStatus.COMPLETED && { checkedIn: true, checkInTime: Timestamp.now() })
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleCheckIn = async (appointmentId: string) => {
    try {
      await updateDoc(doc(db, 'appointments', appointmentId), { 
        status: AppointmentStatus.CONFIRMED,
        checkedIn: true, 
        checkInTime: Timestamp.now()
      });
    } catch (err) {
      console.error(err);
    }
  };

  const filteredAppointments = appointments.filter(app => {
    if (filters.unitId !== 'all' && app.unitId !== filters.unitId) return false;
    if (filters.employeeId !== 'all' && app.employeeId !== filters.employeeId) return false;
    if (filters.status !== 'all' && app.status !== filters.status) return false;
    return true;
  });

  const handleDelete = async (id: string) => {
    if (!window.confirm('Deseja realmente excluir este agendamento permanentemente?')) return;
    try {
      await deleteDoc(doc(db, 'appointments', id));
      setAppointments(prev => prev.filter(a => a.id !== id));
      alert('Agendamento excluído com sucesso.');
    } catch (err) {
      console.error(err);
      alert('Erro ao excluir agendamento.');
    }
  };

  return (
    <div className="space-y-6 pb-20 print:p-0 print:pb-0">
      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          nav, header, aside, .no-print, button, .filters-area { display: none !important; }
          .print-only { display: block !important; }
          body { background: white !important; }
          .daily-sheet-card { border: none !important; box-shadow: none !important; margin: 0 !important; width: 100% !important; max-width: 100% !important; }
          table { width: 100% !important; border: 1px solid #eee !important; font-size: 10pt !important; }
          th { background: #f8fafc !important; color: black !important; -webkit-print-color-adjust: exact; }
          tr { page-break-inside: avoid !important; }
        }
        .print-only { display: none; }
      `}} />

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 print:mb-8">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight uppercase">PLANILHA DIÁRIA</h1>
          <p className="text-sm font-bold text-slate-500 uppercase tracking-widest print:text-black">
            DATA: {format(new Date(selectedDate + 'T00:00:00'), "dd/MM/yyyy", { locale: ptBR })}
          </p>
        </div>
        
        <div className="flex items-center gap-3 bg-white p-2 rounded-2xl shadow-sm border border-slate-100 no-print">
           <button 
            onClick={() => {
              const d = new Date(selectedDate);
              d.setDate(d.getDate() - 1);
              setSelectedDate(d.toISOString().split('T')[0]);
            }}
            className="p-3 hover:bg-slate-50 rounded-xl transition-colors text-slate-400"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-3 px-4 py-2 bg-indigo-50 rounded-xl text-indigo-600 border border-indigo-100">
            <CalendarIcon className="w-4 h-4" />
            <span className="text-xs font-black uppercase tracking-widest whitespace-nowrap">
              {format(new Date(selectedDate + 'T00:00:00'), "dd 'de' MMMM", { locale: ptBR })}
            </span>
          </div>
          <button 
            onClick={() => {
              const d = new Date(selectedDate);
              d.setDate(d.getDate() + 1);
              setSelectedDate(d.toISOString().split('T')[0]);
            }}
            className="p-3 hover:bg-slate-50 rounded-xl transition-colors text-slate-400"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 no-print">
        <div className="space-y-1.5">
          <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">UNIDADE</label>
          <div className="relative">
             <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
             <select 
              className="w-full pl-10 pr-4 py-3 bg-white border border-slate-100 rounded-xl text-[10px] font-black uppercase outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-600 transition-all appearance-none"
              value={filters.unitId}
              onChange={(e) => setFilters({...filters, unitId: e.target.value})}
            >
              <option value="all">TODAS AS UNIDADES</option>
              {units.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </div>
        </div>
        <div className="space-y-1.5">
          <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">PROFISSIONAL</label>
          <div className="relative">
             <User className="absolute left-4 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
             <select 
              className="w-full pl-10 pr-4 py-3 bg-white border border-slate-100 rounded-xl text-[10px] font-black uppercase outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-600 transition-all appearance-none"
              value={filters.employeeId}
              onChange={(e) => setFilters({...filters, employeeId: e.target.value})}
            >
              <option value="all">TODOS OS PROFISSIONAIS</option>
              {employees.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </div>
        </div>
        <div className="space-y-1.5">
          <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">STATUS</label>
          <div className="relative">
             <Filter className="absolute left-4 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
             <select 
              className="w-full pl-10 pr-4 py-3 bg-white border border-slate-100 rounded-xl text-[10px] font-black uppercase outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-600 transition-all appearance-none"
              value={filters.status}
              onChange={(e) => setFilters({...filters, status: e.target.value})}
            >
              <option value="all">TODOS OS STATUS</option>
              <option value="PENDING">PENDENTES</option>
              <option value="CONFIRMED">CONFIRMADOS</option>
              <option value="COMPLETED">CONCLUÍDOS</option>
              <option value="CANCELLED">CANCELADOS</option>
            </select>
          </div>
        </div>
        <div className="flex items-end">
           <button 
            onClick={() => window.print()}
            className="w-full h-11 flex items-center justify-center gap-2 bg-slate-900 text-white rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-black transition-all shadow-lg"
          >
            <Printer className="w-4 h-4" />
            IMPRIMIR PLANILHA
          </button>
        </div>
      </div>

      <div className="bg-white rounded-[32px] overflow-hidden border border-slate-100 shadow-xl shadow-slate-200/50">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1000px]">
            <thead className="bg-slate-50/50 border-b border-slate-200">
              <tr className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">
                <th className="px-6 py-4">Horário</th>
                <th className="px-6 py-4">Cliente</th>
                <th className="px-6 py-4">Serviço</th>
                <th className="px-6 py-4">Profissional</th>
                <th className="px-6 py-4">Unidade</th>
                <th className="px-6 py-4 text-center">Status</th>
                <th className="px-6 py-4 text-right no-print">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-20 text-center">
                    <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mx-auto mb-3" />
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Sincronizando dados...</span>
                  </td>
                </tr>
              ) : filteredAppointments.length > 0 ? (
                filteredAppointments.map((app) => (
                  <tr key={app.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-indigo-500" />
                        <span className="text-xs font-black text-slate-900 tracking-tighter">{app.startTime}</span>
                      </div>
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex flex-col">
                        <span className="text-xs font-black text-slate-900 uppercase tracking-tight">{app.clientName}</span>
                        <span className="text-[9px] font-bold text-slate-400">{app.clientPhone}</span>
                      </div>
                    </td>
                    <td className="px-6 py-5 text-xs font-bold text-slate-600 uppercase tracking-tight">{app.serviceName}</td>
                    <td className="px-6 py-5 text-xs font-black text-indigo-600 uppercase tracking-tighter">{app.employeeName}</td>
                    <td className="px-6 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                      {units.find(u => u.id === app.unitId)?.name || 'MATRIZ'}
                    </td>
                    <td className="px-6 py-5 text-center">
                      <span className={cn(
                        "px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border",
                        getStatusColor(app.status)
                      )}>
                        {getStatusText(app.status)}
                      </span>
                    </td>
                    <td className="px-6 py-5 text-right no-print">
                       <div className="flex items-center justify-end gap-2">
                        {!app.checkedIn && app.status !== AppointmentStatus.CANCELLED && (
                          <button 
                            onClick={() => handleCheckIn(app.id)}
                            className="p-2 bg-indigo-50 text-indigo-600 rounded-lg hover:bg-indigo-600 hover:text-white transition-all border border-indigo-100 group shadow-sm"
                            title="Check-in Digital"
                          >
                            <User className="w-4 h-4" />
                          </button>
                        )}
                        
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setOpenRowMenuId(openRowMenuId === app.id ? null : app.id)}
                            className="p-2 hover:bg-slate-100 rounded-lg transition-colors text-slate-400"
                            aria-expanded={openRowMenuId === app.id}
                            aria-haspopup="menu"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                          
                          {openRowMenuId === app.id && (
                          <div className="absolute right-0 top-full mt-1 w-48 bg-white rounded-2xl shadow-2xl border border-slate-100 py-2 z-50">
                            <button type="button" onClick={() => { updateStatus(app.id, AppointmentStatus.CONFIRMED); setOpenRowMenuId(null); }} className="w-full px-4 py-2 text-left text-[10px] font-black uppercase tracking-widest text-slate-600 hover:bg-green-50 hover:text-green-600 flex items-center gap-2">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Confirmar
                            </button>
                            <button type="button" onClick={() => { updateStatus(app.id, AppointmentStatus.COMPLETED); setOpenRowMenuId(null); }} className="w-full px-4 py-2 text-left text-[10px] font-black uppercase tracking-widest text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 flex items-center gap-2">
                              <Check className="w-3.5 h-3.5" /> Concluir
                            </button>
                            <button type="button" onClick={() => { updateStatus(app.id, AppointmentStatus.NOSHOW); setOpenRowMenuId(null); }} className="w-full px-4 py-2 text-left text-[10px] font-black uppercase tracking-widest text-slate-600 hover:bg-amber-50 hover:text-amber-600 flex items-center gap-2">
                              <AlertTriangle className="w-3.5 h-3.5" /> Não Compareceu
                            </button>
                            <button type="button" onClick={() => { updateStatus(app.id, AppointmentStatus.CANCELLED); setOpenRowMenuId(null); }} className="w-full px-4 py-2 text-left text-[10px] font-black uppercase tracking-widest text-slate-600 hover:bg-red-50 hover:text-red-600 flex items-center gap-2">
                              <XCircle className="w-3.5 h-3.5" /> Cancelar
                            </button>
                            <button 
                              type="button"
                              onClick={() => {
                                navigate('/dashboard/manual-booking', { state: { editAppointmentId: app.id, reschedule: true } });
                                setOpenRowMenuId(null);
                              }}
                              className="w-full px-4 py-2 text-left text-[10px] font-black uppercase tracking-widest text-slate-600 hover:bg-blue-50 hover:text-blue-600 flex items-center gap-2"
                            >
                              <RotateCcw className="w-3.5 h-3.5" /> Reagendar
                            </button>
                            <div className="h-px bg-slate-100 my-1 mx-2" />
                            <button 
                              type="button"
                              onClick={() => {
                                navigate('/dashboard/manual-booking', { state: { editAppointmentId: app.id, status: app.status } });
                                setOpenRowMenuId(null);
                              }}
                              className="w-full px-4 py-2 text-left text-[10px] font-black uppercase tracking-widest text-slate-600 hover:bg-slate-50 flex items-center gap-2"
                            >
                              <Edit className="w-3.5 h-3.5" /> Editar
                            </button>
                            <button 
                              type="button"
                              onClick={() => { handleDelete(app.id); setOpenRowMenuId(null); }}
                              className="w-full px-4 py-2 text-left text-[10px] font-black uppercase tracking-widest text-red-600 hover:bg-red-50 flex items-center gap-2"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Excluir
                            </button>
                          </div>
                          )}
                        </div>

                        <button 
                          onClick={() => sendWhatsAppReminder(app)}
                          className="p-2 bg-green-50 text-green-600 rounded-lg hover:bg-green-600 hover:text-white transition-all border border-green-100 shadow-sm"
                          title="Aviso WhatsApp"
                        >
                          <MessageSquare className="w-4 h-4" />
                        </button>
                       </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-6 py-20 text-center">
                    <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-slate-100">
                       <CheckCircle2 className="w-8 h-8 text-slate-300" />
                    </div>
                    <h4 className="text-sm font-black text-slate-400 uppercase tracking-tight">Nenhum agendamento para este dia</h4>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
