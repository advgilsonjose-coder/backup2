import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  addDoc, 
  updateDoc,
  doc,
  getDoc,
  Timestamp,
  orderBy,
  limit
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { 
  Search, 
  UserPlus, 
  Calendar, 
  Clock, 
  CheckCircle2, 
  AlertCircle,
  ArrowRight,
  User,
  CreditCard,
  Briefcase,
  Users as UsersIcon,
  ChevronRight,
  ArrowLeft,
  XCircle
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

enum BookingStep {
  CLIENT_SEARCH = 'client_search',
  CLIENT_CREATE = 'client_create',
  BOOKING_DETAILS = 'booking_details',
  SUCCESS = 'success'
}

export default function ManualBooking() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const editAppointmentId = location.state?.editAppointmentId as string | undefined;
  const isReschedule = Boolean(location.state?.reschedule);
  const [step, setStep] = useState<BookingStep>(editAppointmentId ? BookingStep.BOOKING_DETAILS : BookingStep.CLIENT_SEARCH);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [foundClients, setFoundClients] = useState<any[]>([]);
  const [clientData, setClientData] = useState<any>(null);
  const [services, setServices] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);

  // Form State
  const [formData, setFormData] = useState({
    cpf: '',
    name: '',
    email: '',
    phone: '',
    serviceId: '',
    employeeId: '',
    date: '',
    time: ''
  });

  const [bookingError, setBookingError] = useState('');

  useEffect(() => {
    async function loadData() {
      if (!profile?.companyId) return;
      
      const [servicesSnap, employeesSnap] = await Promise.all([
        getDocs(query(collection(db, 'services'), where('companyId', '==', profile.companyId))),
        getDocs(query(collection(db, 'employees'), where('companyId', '==', profile.companyId)))
      ]);

      setServices(servicesSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      setEmployees(employeesSnap.docs.map(d => ({ id: d.id, ...d.data() })));

      // If editing, load appointment
      if (editAppointmentId) {
        setLoading(true);
        try {
          const snap = await getDoc(doc(db, 'appointments', editAppointmentId));
          if (snap.exists()) {
            const data = snap.data();
            setClientData({
              id: data.clientId,
              name: data.clientName,
              cpf: data.clientCpf,
              phone: data.clientPhone,
              email: data.clientEmail
            });
            setFormData({
              cpf: data.clientCpf || '',
              name: data.clientName || '',
              email: data.clientEmail || '',
              phone: data.clientPhone || '',
              serviceId: data.serviceId || '',
              employeeId: data.employeeId || '',
              date: data.date || '',
              time: data.startTime || ''
            });
          }
        } catch (err) {
          console.error(err);
        } finally {
          setLoading(false);
        }
      }
    }
    loadData();
  }, [profile?.companyId, editAppointmentId]);

  const handleSearchClient = async () => {
    if (!searchTerm || searchTerm.length < 3) {
      alert('Por favor, insira pelo menos 3 caracteres.');
      return;
    }

    setLoading(true);
    setFoundClients([]);
    try {
      const isCPF = /^\d{11}$/.test(searchTerm.replace(/\D/g, ''));
      const normalizedTerm = searchTerm.toUpperCase().trim();

      if (isCPF) {
        // Direct search by CPF
        const cpfOnly = searchTerm.replace(/\D/g, '');
        const qManual = query(
          collection(db, 'company_clients'),
          where('companyId', '==', profile?.companyId || ''),
          where('cpf', '==', cpfOnly)
        );
        const qGlobal = query(
          collection(db, 'users'),
          where('cpf', '==', cpfOnly)
        );

        const [snapManual, snapGlobal] = await Promise.all([
          getDocs(qManual),
          getDocs(qGlobal)
        ]);

        const combined = [
          ...snapManual.docs.map(d => ({ id: d.id, ...d.data(), source: 'company_clients', name: d.data().name })),
          ...snapGlobal.docs.map(d => ({ id: d.id, ...d.data(), source: 'users', name: d.data().displayName || d.data().name }))
        ];

        if (combined.length > 0) {
          selectClient(combined[0]);
        } else {
          setFormData(prev => ({ ...prev, cpf: cpfOnly }));
          setStep(BookingStep.CLIENT_CREATE);
        }
      } else {
        // Search by Name prefix
        const qManual = query(
          collection(db, 'company_clients'),
          where('companyId', '==', profile?.companyId || ''),
          where('name', '>=', normalizedTerm),
          where('name', '<=', normalizedTerm + '\uf8ff'),
          limit(5)
        );

        const qGlobal = query(
          collection(db, 'users'),
          where('role', '==', 'CUSTOMER'),
          where('displayName', '>=', normalizedTerm),
          where('displayName', '<=', normalizedTerm + '\uf8ff'),
          limit(5)
        );

        const [snapManual, snapGlobal] = await Promise.all([
          getDocs(qManual),
          getDocs(qGlobal)
        ]);

        const combined = [
          ...snapManual.docs.map(d => ({ id: d.id, ...d.data(), source: 'company_clients', name: d.data().name })),
          ...snapGlobal.docs.map(d => ({ id: d.id, ...d.data(), source: 'users', name: d.data().displayName || d.data().name }))
        ];

        // Deduplicate by ID or CPF
        const unique = (combined as any[]).filter((v, i, a) => a.findIndex(t => (t.id === v.id || (v.cpf && t.cpf === v.cpf))) === i);
        
        if (unique.length === 1) {
          selectClient(unique[0]);
        } else if (unique.length > 1) {
          setFoundClients(unique);
        } else {
          setStep(BookingStep.CLIENT_CREATE);
        }
      }
    } catch (err) {
      console.error(err);
      alert('Não foi possível buscar clientes. Verifique sua conexão e se os índices do Firestore estão criados.');
    } finally {
      setLoading(false);
    }
  };

  const selectClient = (client: any) => {
    setClientData(client);
    setFormData(prev => ({ 
      ...prev, 
      cpf: client.cpf || '', 
      name: client.name,
      email: client.email || '',
      phone: client.phone || ''
    }));
    setStep(BookingStep.BOOKING_DETAILS);
    setFoundClients([]);
    setSearchTerm('');
  };

  const handleCreateClientAndProceed = async () => {
    if (!formData.name || !formData.cpf) {
      alert('Nome e CPF são obrigatórios.');
      return;
    }

    setLoading(true);
    try {
      const newClient = {
        companyId: profile?.companyId,
        cpf: formData.cpf.replace(/\D/g, ''),
        name: formData.name.toUpperCase().trim(),
        email: formData.email.toLowerCase().trim(),
        phone: formData.phone.replace(/\D/g, ''),
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now()
      };

      const docRef = await addDoc(collection(db, 'company_clients'), newClient);
      setClientData({ id: docRef.id, ...newClient, source: 'company_clients' });
      setStep(BookingStep.BOOKING_DETAILS);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateBooking = async () => {
    if (!formData.serviceId || !formData.date || !formData.time) {
      setBookingError('Preencha os campos de serviço, data e horário.');
      return;
    }

    setLoading(true);
    setBookingError('');
    try {
      const service = services.find(s => s.id === formData.serviceId);
      const employee = employees.find(e => e.id === formData.employeeId);

      // Check for overlap (basic)
      if (formData.employeeId) {
        const qOverlap = query(
          collection(db, 'appointments'),
          where('employeeId', '==', formData.employeeId),
          where('date', '==', formData.date),
          where('startTime', '==', formData.time)
        );
        const snapOverlap = await getDocs(qOverlap);
        const conflicts = snapOverlap.docs.filter((d) => d.id !== editAppointmentId);
        if (conflicts.length > 0) {
          setBookingError('Este profissional já possui um agendamento neste horário.');
          setLoading(false);
          return;
        }
      }

      const appointmentData: any = {
        companyId: profile?.companyId,
        clientId: clientData.id,
        clientCpf: clientData.cpf,
        clientName: clientData.name || clientData.displayName,
        clientEmail: clientData.email || '',
        serviceId: formData.serviceId,
        serviceName: service?.name,
        employeeId: formData.employeeId || null,
        employeeName: employee?.name || 'Não definido',
        date: formData.date,
        startTime: formData.time,
        price: service?.price || 0,
        status: editAppointmentId ? (location.state?.status || 'PENDING') : 'CONFIRMED',
        type: 'MANUAL',
        updatedAt: Timestamp.now()
      };

      if (editAppointmentId) {
        await updateDoc(doc(db, 'appointments', editAppointmentId), appointmentData);
      } else {
        await addDoc(collection(db, 'appointments'), {
          ...appointmentData,
          createdAt: Timestamp.now()
        });
      }

      // Create notification
      await addDoc(collection(db, 'notifications'), {
        recipientId: clientData.source === 'users' ? clientData.id : null,
        clientCpf: clientData.cpf,
        title: 'Novo Agendamento Realizado',
        message: `Seu agendamento para ${service?.name} foi realizado pela empresa ${profile?.fantasyName || 'Prestador'} para o dia ${new Date(formData.date + 'T00:00:00').toLocaleDateString('pt-BR')} às ${formData.time}h.`,
        type: 'APPOINTMENT_MANUAL',
        read: false,
        createdAt: Timestamp.now(),
        companyId: profile?.companyId,
        companyName: profile?.fantasyName || 'Empresa'
      });

      setStep(BookingStep.SUCCESS);
    } catch (err) {
      console.error(err);
      setBookingError('Houve um erro ao salvar o agendamento.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20">
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
          <Calendar className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">Agendamento Manual</h1>
          <p className="text-sm font-medium text-gray-500 tracking-wide uppercase">Cadastre clientes e agende horários na hora.</p>
        </div>
      </div>

      <div className="bg-white rounded-[32px] border border-gray-100 shadow-xl shadow-slate-200/50 overflow-hidden">
        {/* Progress Header */}
        <div className="bg-gray-50 px-8 py-4 border-b border-gray-100 flex items-center gap-4">
           {Object.values(BookingStep).indexOf(step) > 0 && step !== BookingStep.SUCCESS && (
             <button 
               onClick={() => setStep(prev => prev === BookingStep.BOOKING_DETAILS ? (clientData ? BookingStep.CLIENT_SEARCH : BookingStep.CLIENT_CREATE) : BookingStep.CLIENT_SEARCH)}
               className="p-2 hover:bg-gray-200 rounded-full transition-colors"
             >
               <ArrowLeft className="w-5 h-5 text-gray-600" />
             </button>
           )}
           <div className="flex-1 flex justify-between px-4">
             {[
               { s: BookingStep.CLIENT_SEARCH, label: 'Identificação' },
               { s: BookingStep.BOOKING_DETAILS, label: 'Agendamento' },
               { s: BookingStep.SUCCESS, label: 'Finalizado' }
             ].map((item, idx) => (
               <div key={idx} className="flex flex-col items-center gap-1">
                 <div className={cn(
                   "w-2 h-2 rounded-full transition-all duration-500",
                   Object.values(BookingStep).indexOf(step) >= Object.values(BookingStep).indexOf(item.s) ? "bg-primary w-8" : "bg-gray-200"
                 )} />
                 <span className={cn(
                   "text-[9px] font-black uppercase tracking-widest",
                   Object.values(BookingStep).indexOf(step) >= Object.values(BookingStep).indexOf(item.s) ? "text-primary" : "text-gray-300"
                 )}>{item.label}</span>
               </div>
             ))}
           </div>
        </div>

        <div className="p-8 md:p-12">
          <AnimatePresence mode="wait">
            {step === BookingStep.CLIENT_SEARCH && (
              <motion.div 
                key="search"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-8"
              >
                <div className="text-center max-w-md mx-auto space-y-4">
                  <div className="w-20 h-20 bg-primary/5 text-primary rounded-[2.5rem] flex items-center justify-center mx-auto mb-6">
                    <Search className="w-10 h-10" />
                  </div>
                  <h2 className="text-2xl font-black text-gray-900">Identifique o Cliente</h2>
                  <p className="text-sm font-medium text-gray-400">Insira o CPF do cliente para verificar se ele já possui cadastro.</p>
                </div>

                <div className="max-w-md mx-auto space-y-4 relative">
                  <div className="relative group">
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors">
                      <Search className="w-5 h-5" />
                    </div>
                    <input 
                      type="text"
                      placeholder="CPF OU NOME DO CLIENTE"
                      className="w-full pl-12 pr-4 py-4 bg-gray-50 border-2 border-transparent rounded-2xl text-sm font-bold placeholder:text-gray-300 focus:bg-white focus:border-primary/20 outline-none transition-all"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSearchClient()}
                    />
                  </div>
                  
                  <AnimatePresence>
                    {foundClients.length > 0 && (
                      <motion.div 
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="absolute inset-x-0 top-full mt-2 bg-white border border-gray-100 rounded-2xl shadow-2xl z-50 overflow-hidden"
                      >
                        {foundClients.map(client => (
                          <button
                            key={client.id}
                            onClick={() => selectClient(client)}
                            className="w-full p-4 flex items-center gap-3 hover:bg-gray-50 transition-colors text-left border-b border-gray-50 last:border-0"
                          >
                            <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center shrink-0">
                              <User className="w-5 h-5 text-gray-400" />
                            </div>
                            <div className="truncate">
                              <p className="text-sm font-bold text-gray-900 truncate uppercase">{client.name}</p>
                              <p className="text-[10px] font-bold text-gray-400">{client.cpf}</p>
                            </div>
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <button 
                    onClick={handleSearchClient}
                    disabled={loading || searchTerm.length < 3}
                    className="w-full py-4 bg-gray-900 text-white rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-black transition-all shadow-xl shadow-gray-200 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Buscar Cliente'}
                  </button>
                </div>
              </motion.div>
            )}

            {step === BookingStep.CLIENT_CREATE && (
              <motion.div 
                key="create"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-8"
              >
                 <div className="flex flex-col md:flex-row items-center gap-6">
                    <div className="w-20 h-20 bg-amber-50 text-amber-600 rounded-[2.5rem] flex items-center justify-center shrink-0">
                      <UserPlus className="w-10 h-10" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-black text-gray-900">Novo Cliente</h2>
                      <p className="text-sm font-medium text-gray-400">Este CPF não está em nosso banco. Cadastre-o para prosseguir.</p>
                    </div>
                 </div>

                 <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
                    <div className="space-y-2">
                       <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">CPF (Confirmado)</label>
                       <input 
                         type="text" 
                         disabled
                         className="w-full px-4 py-4 bg-gray-100 rounded-2xl text-sm font-bold text-gray-500"
                         value={formData.cpf}
                       />
                    </div>
                    <div className="space-y-2">
                       <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Nome Completo *</label>
                       <input 
                         type="text" 
                         className="w-full px-4 py-4 bg-gray-50 border-2 border-transparent rounded-2xl text-sm font-bold focus:bg-white focus:border-primary/20 outline-none transition-all"
                         placeholder="NOME DO CLIENTE"
                         value={formData.name}
                         onChange={(e) => setFormData({...formData, name: e.target.value.toUpperCase()})}
                       />
                    </div>
                    <div className="space-y-2">
                       <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">E-mail (Opcional)</label>
                       <input 
                         type="email" 
                         className="w-full px-4 py-4 bg-gray-50 border-2 border-transparent rounded-2xl text-sm font-bold focus:bg-white focus:border-primary/20 outline-none transition-all"
                         placeholder="contato@email.com"
                         value={formData.email}
                         onChange={(e) => setFormData({...formData, email: e.target.value.toLowerCase()})}
                       />
                    </div>
                    <div className="space-y-2">
                       <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Telefone (Opcional)</label>
                       <input 
                         type="tel" 
                         className="w-full px-4 py-4 bg-gray-50 border-2 border-transparent rounded-2xl text-sm font-bold focus:bg-white focus:border-primary/20 outline-none transition-all"
                         placeholder="(00) 00000-0000"
                         value={formData.phone}
                         onChange={(e) => setFormData({...formData, phone: e.target.value})}
                       />
                    </div>
                 </div>

                 <button 
                  onClick={handleCreateClientAndProceed}
                  disabled={loading || !formData.name}
                  className="w-full py-5 bg-primary text-white rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-primary-dark transition-all shadow-xl shadow-primary/20 flex items-center justify-center gap-2 mt-8"
                >
                  {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Cadastrar e Continuar'}
                </button>
              </motion.div>
            )}

            {step === BookingStep.BOOKING_DETAILS && (
              <motion.div 
                key="booking"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-10"
              >
                 <div className="flex items-center justify-between p-6 bg-primary/5 rounded-[2rem] border border-primary/10">
                    <div className="flex items-center gap-4">
                       <div className="w-12 h-12 rounded-2xl bg-white text-primary flex items-center justify-center shadow-sm">
                          <User className="w-6 h-6" />
                       </div>
                       <div>
                          <p className="text-[10px] font-black text-primary uppercase tracking-widest">Cliente Selecionado</p>
                          <h3 className="text-xl font-black text-gray-900">{clientData?.name}</h3>
                          <p className="text-xs font-bold text-gray-400">{clientData?.cpf}</p>
                       </div>
                    </div>
                    <button 
                       onClick={() => {
                         setClientData(null);
                         setStep(BookingStep.CLIENT_SEARCH);
                         setSearchTerm('');
                         setFoundClients([]);
                       }}
                       className="p-2 hover:bg-white rounded-xl transition-colors text-primary"
                    >
                       <XCircle className="w-6 h-6" />
                    </button>
                 </div>

                 <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-6">
                       <div className="space-y-2">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-2">
                             <Briefcase className="w-3 h-3" /> Serviço *
                          </label>
                          <select 
                             className="w-full px-4 py-4 bg-gray-50 border-2 border-transparent rounded-2xl text-sm font-bold focus:bg-white focus:border-primary/20 outline-none transition-all appearance-none"
                             value={formData.serviceId}
                             onChange={(e) => setFormData({...formData, serviceId: e.target.value})}
                          >
                             <option value="">Selecione um serviço</option>
                             {services.map(s => (
                               <option key={s.id} value={s.id}>{s.name} - R$ {s.price}</option>
                             ))}
                          </select>
                       </div>

                       <div className="space-y-2">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-2">
                             <UsersIcon className="w-3 h-3" /> Profissional
                          </label>
                          <select 
                             className="w-full px-4 py-4 bg-gray-50 border-2 border-transparent rounded-2xl text-sm font-bold focus:bg-white focus:border-primary/20 outline-none transition-all appearance-none"
                             value={formData.employeeId}
                             onChange={(e) => setFormData({...formData, employeeId: e.target.value})}
                          >
                             <option value="">Qualquer profissional</option>
                             {employees.map(e => (
                               <option key={e.id} value={e.id}>{e.name}</option>
                             ))}
                          </select>
                       </div>
                    </div>

                    <div className="space-y-6">
                       <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-2">
                             <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-2">
                                <Calendar className="w-3 h-3" /> Data *
                             </label>
                             <input 
                               type="date"
                               min={editAppointmentId && isReschedule ? undefined : new Date().toISOString().split('T')[0]}
                               className="w-full px-4 py-4 bg-gray-50 border-2 border-transparent rounded-2xl text-sm font-bold focus:bg-white focus:border-primary/20 outline-none transition-all"
                               value={formData.date}
                               onChange={(e) => setFormData({...formData, date: e.target.value})}
                             />
                          </div>
                          <div className="space-y-2">
                             <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-2">
                                <Clock className="w-3 h-3" /> Horário *
                             </label>
                             <input 
                               type="time"
                               className="w-full px-4 py-4 bg-gray-50 border-2 border-transparent rounded-2xl text-sm font-bold focus:bg-white focus:border-primary/20 outline-none transition-all"
                               value={formData.time}
                               onChange={(e) => setFormData({...formData, time: e.target.value})}
                             />
                          </div>
                       </div>

                       {bookingError && (
                          <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600 text-xs font-bold">
                             <AlertCircle className="w-4 h-4 shrink-0" />
                             {bookingError}
                          </div>
                       )}
                    </div>
                 </div>

                 <button 
                  onClick={handleCreateBooking}
                  disabled={loading || !formData.serviceId || !formData.date || !formData.time}
                  className="w-full py-5 bg-primary text-white rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-primary-dark transition-all shadow-xl shadow-primary/20 flex items-center justify-center gap-2 mt-4"
                >
                  {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Finalizar Agendamento'}
                </button>
              </motion.div>
            )}

            {step === BookingStep.SUCCESS && (
               <motion.div 
                 key="success"
                 initial={{ opacity: 0, scale: 0.9 }}
                 animate={{ opacity: 1, scale: 1 }}
                 className="text-center py-10 space-y-8"
               >
                  <div className="w-24 h-24 bg-green-50 text-green-500 rounded-[3rem] flex items-center justify-center mx-auto shadow-inner">
                     <CheckCircle2 className="w-12 h-12" />
                  </div>
                  <div>
                    <h2 className="text-3xl font-black text-gray-900 tracking-tight">Sucesso!</h2>
                    <p className="text-sm font-medium text-gray-400 mt-2 uppercase tracking-wide">O agendamento foi registrado e o cliente notificado.</p>
                  </div>

                  <div className="grid grid-cols-2 gap-4 max-w-sm mx-auto pt-4">
                    <button 
                      onClick={() => {
                        setStep(BookingStep.CLIENT_SEARCH);
                        setSearchTerm('');
                        setClientData(null);
                        setFormData({
                          cpf: '',
                          name: '',
                          email: '',
                          phone: '',
                          serviceId: '',
                          employeeId: '',
                          date: '',
                          time: ''
                        });
                      }}
                      className="py-4 px-4 bg-gray-100 text-gray-600 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-gray-200 transition-all"
                    >
                      Novo Agendamento
                    </button>
                    <button 
                      onClick={() => navigate('/dashboard/schedule')}
                      className="py-4 px-4 bg-gray-900 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-black transition-all flex items-center justify-center gap-2 shadow-lg"
                    >
                      Ver Agenda <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
               </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
