import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { collection, query, where, getDocs, addDoc, updateDoc, doc, serverTimestamp, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { 
  Calendar, 
  Clock, 
  User, 
  CheckCircle2, 
  ChevronRight, 
  MapPin, 
  Share2, 
  Phone, 
  ArrowLeft, 
  Loader2, 
  CreditCard, 
  Printer, 
  MessageSquare,
  Instagram,
  Facebook,
  Globe,
  Info,
  ExternalLink
} from 'lucide-react';
import { formatCurrency, cn } from '../../lib/utils';

const getWeekdayAbbreviation = (date: Date) => {
  const weekdays = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
  return weekdays[date.getDay()];
};
import { Gender } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { motion, AnimatePresence } from 'motion/react';

export default function PublicBooking() {
  const params = useParams();
  const companySlug = params.companySlug || params.slug;
  const { user } = useAuth();
  const [company, setCompany] = useState<any>(null);
  const [services, setServices] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState(1);
  const [selection, setSelection] = useState<any>({
    service: null,
    employee: null,
    date: '',
    time: '',
    insuranceInfo: {
      hasInsurance: false,
      insuranceName: '',
      cardNumber: '',
      validity: ''
    }
  });
  const [customerInfo, setCustomerInfo] = useState({ name: '', phone: '', email: '', cpf: '' });

  useEffect(() => {
    if (user && !customerInfo.name) {
      async function fetchUserProfile() {
        const docRef = doc(db, 'users', user!.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const profile = docSnap.data();
          setCustomerInfo({
            name: profile.displayName || '',
            email: profile.email || '',
            phone: profile.phone || '',
            cpf: profile.cpf || ''
          });
        }
      }
      fetchUserProfile();
    }
  }, [user]);

  const [booked, setBooked] = useState<any>(null);

  const [bookedSlots, setBookedSlots] = useState<string[]>([]);

  useEffect(() => {
    async function loadData() {
      const q = query(collection(db, 'companies'), where('slug', '==', companySlug));
      const snap = await getDocs(q);
      
      if (!snap.empty) {
        const companyData = { id: snap.docs[0].id, ...snap.docs[0].data() };
        setCompany(companyData);

        const [servicesSnap, employeesSnap] = await Promise.all([
          getDocs(query(collection(db, 'services'), where('companyId', '==', companyData.id), where('active', '==', true))),
          getDocs(query(collection(db, 'employees'), where('companyId', '==', companyData.id), where('active', '==', true)))
        ]);

        setServices(servicesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        setEmployees(employeesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      }
      setLoading(false);
    }
    loadData();
  }, [companySlug]);

  useEffect(() => {
    async function checkAvailability() {
      if (!selection.date || !selection.employee || !company) return;
      
      const q = query(
        collection(db, 'appointments'),
        where('companyId', '==', company.id),
        where('employeeId', '==', selection.employee.id),
        where('date', '==', selection.date),
        where('status', 'not-in', ['CANCELLED', 'NOSHOW'])
      );
      
      const snap = await getDocs(q);
      const taken = snap.docs.map(doc => doc.data().startTime);
      setBookedSlots(taken);
    }
    checkAvailability();
  }, [selection.date, selection.employee, company]);

  const handleBooking = async () => {
    setLoading(true);
    const protocol = `AG-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    
    try {
      const appointmentData = {
        companyId: company.id,
        serviceId: selection.service.id,
        serviceName: selection.service.name,
        price: selection.service.price,
        duration: selection.service.duration,
        employeeId: selection.employee.id,
        employeeName: selection.employee.name,
        clientId: user?.uid || null,
        clientName: customerInfo.name,
        clientPhone: customerInfo.phone,
        clientEmail: customerInfo.email,
        clientCpf: customerInfo.cpf || null,
        date: selection.date,
        startTime: selection.time,
        status: 'PENDING',
        protocol: protocol,
        ...(selection.insuranceInfo.hasInsurance && {
          insuranceName: selection.insuranceInfo.insuranceName,
          insuranceCardNumber: selection.insuranceInfo.cardNumber,
          insuranceValidity: selection.insuranceInfo.validity
        }),
        createdAt: serverTimestamp()
      };

      await addDoc(collection(db, 'appointments'), appointmentData);
      
      // Track client in local company database
      if (customerInfo.email || customerInfo.cpf) {
        const clientRef = query(
          collection(db, 'company_clients'), 
          where('companyId', '==', company.id),
          customerInfo.cpf 
            ? where('cpf', '==', customerInfo.cpf)
            : where('email', '==', customerInfo.email)
        );
        const clientSnap = await getDocs(clientRef);
        
        if (clientSnap.empty) {
          await addDoc(collection(db, 'company_clients'), {
            name: customerInfo.name.toUpperCase().trim(),
            email: customerInfo.email.toLowerCase().trim(),
            phone: customerInfo.phone.replace(/\D/g, ''),
            cpf: customerInfo.cpf || null,
            companyId: company.id,
            totalAppointments: 1,
            lastAppointment: selection.date,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
        } else {
          const docId = clientSnap.docs[0].id;
          const currentData = clientSnap.docs[0].data();
          await updateDoc(doc(db, 'company_clients', docId), {
            totalAppointments: (currentData.totalAppointments || 0) + 1,
            lastAppointment: selection.date,
            updatedAt: serverTimestamp()
          });
        }
      }

      setBooked({
        ...appointmentData,
        protocol: protocol
      });

      // WhatsApp Redirection
      const gender = selection.employee?.gender;
      let pronoun = 'o(a) profissional responsável';
      if (gender === Gender.MALE) pronoun = 'o profissional';
      if (gender === Gender.FEMALE) pronoun = 'a profissional';

      const message = `Olá, tudo bem?

Meu nome é ${customerInfo.name} e realizei um agendamento para o dia ${selection.date}, às ${selection.time}, com ${pronoun} ${selection.employee.name}.

Poderia, por gentileza, confirmar a validação do meu agendamento?

Protocolo: ${protocol}
Agradeço pela atenção.`;

      const whatsappUrl = `https://api.whatsapp.com/send?phone=${company.whatsapp.replace(/\D/g, '')}&text=${encodeURIComponent(message)}`;
      
      // Delay redirection to show the success message first
      setTimeout(() => {
        window.open(whatsappUrl, '_blank');
      }, 2000);

    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: company.name,
        text: `Agende seu horário na ${company.name}`,
        url: window.location.href
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      alert('Link copiado para a área de transferência!');
    }
  };

  if (loading && !company) return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
    </div>
  );

  if (!company && !loading) return <div className="p-20 text-center font-bold">Empresa não encontrada.</div>;

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* Hero / Header */}
      <div className="bg-white border-b border-slate-200">
        {/* Banner */}
        <div className="h-32 sm:h-48 bg-slate-200 relative overflow-hidden">
          {company.bannerUrl ? (
            <img src={company.bannerUrl} alt="Banner" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-indigo-500 to-indigo-700 opacity-20" />
          )}
        </div>

        <div className="max-w-xl mx-auto px-6 pb-8 text-center -mt-12 sm:-mt-16 relative z-10">
          {company.logoUrl ? (
            <img src={company.logoUrl} alt="Logo" className="w-24 h-24 sm:w-32 sm:h-32 rounded-[32px] mx-auto mb-4 object-cover shadow-2xl ring-4 ring-white" />
          ) : (
            <div className="w-24 h-24 sm:w-32 sm:h-32 bg-indigo-600 rounded-[32px] mx-auto mb-4 flex items-center justify-center shadow-2xl shadow-indigo-200 ring-4 ring-white">
              <Calendar className="w-10 h-10 sm:w-14 sm:h-14 text-white" />
            </div>
          )}
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mb-1 uppercase">{company.fantasyName || company.name}</h1>
          
          <div className="flex flex-col gap-1 mb-6">
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em]">
              {company.address?.street}{company.address?.number ? `, ${company.address.number}` : ''}
            </p>
            <p className="text-[10px] text-slate-400 font-black uppercase tracking-[0.1em]">
               {company.address?.neighborhood} • {company.address?.city} - {company.address?.state}
            </p>
          </div>

          {company.description && (
            <p className="text-sm text-slate-500 font-medium leading-relaxed max-w-sm mx-auto mb-8 px-4 italic">
              "{company.description}"
            </p>
          )}
          
          <div className="flex items-center justify-center gap-3">
             <a 
               href={`tel:${company.phone?.replace(/\D/g, '')}`} 
               className="p-3 bg-white hover:bg-slate-50 border border-slate-200 rounded-2xl transition-all text-slate-600 shadow-sm hover:shadow-md group"
               title="Ligar"
             >
                <Phone className="w-5 h-5 group-hover:scale-110 transition-transform" />
             </a>
             <a 
               href={`https://wa.me/${company.whatsapp?.replace(/\D/g, '')}`} 
               target="_blank"
               className="p-3 bg-green-50 hover:bg-green-100 border border-green-100 rounded-2xl transition-all text-green-600 shadow-sm hover:shadow-md group"
               title="WhatsApp"
             >
                <MessageSquare className="w-5 h-5 group-hover:scale-110 transition-transform" />
             </a>
             <button 
               onClick={handleShare}
               className="p-3 bg-indigo-50 hover:bg-indigo-100 border border-indigo-100 rounded-2xl transition-all text-indigo-600 shadow-sm hover:shadow-md group"
               title="Compartilhar"
             >
                <Share2 className="w-5 h-5 group-hover:scale-110 transition-transform" />
             </button>
             <a 
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${company.address?.street}, ${company.address?.number}, ${company.address?.city} - ${company.address?.state}`)}`}
                target="_blank"
                className="p-3 bg-slate-900 hover:bg-black border border-slate-900 rounded-2xl transition-all text-white shadow-sm hover:shadow-md group"
                title="Google Maps"
             >
                <MapPin className="w-5 h-5 group-hover:scale-110 transition-transform" />
             </a>
          </div>

          <div className="mt-8 pt-8 border-t border-slate-100 flex items-center justify-center gap-6">
            {company.social?.instagram && (
              <a href={`https://instagram.com/${company.social.instagram.replace('@', '')}`} target="_blank" className="text-slate-400 hover:text-pink-500 transition-colors">
                <Instagram className="w-5 h-5" />
              </a>
            )}
            {company.social?.facebook && (
              <a href={company.social.facebook} target="_blank" className="text-slate-400 hover:text-blue-600 transition-colors">
                <Facebook className="w-5 h-5" />
              </a>
            )}
            {company.social?.website && (
              <a href={company.social.website} target="_blank" className="text-slate-400 hover:text-indigo-600 transition-colors">
                <Globe className="w-5 h-5" />
              </a>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-xl mx-auto px-6 -mt-4">
        <div className="bg-white rounded-xl shadow-xl shadow-slate-200/50 p-6 min-h-[500px] border border-slate-200 relative overflow-hidden">
          
          {!booked ? (
            <>
              {/* Steps Progress */}
              <div className="flex items-center gap-1.5 mb-8">
                {[1, 2, 3, 4, company.isHealthSector ? 5 : null].filter(Boolean).map((s, idx) => (
                  <div 
                    key={idx} 
                    className={cn(
                      "h-1 flex-1 rounded-full transition-all duration-500",
                      step >= (idx + 1) ? "bg-indigo-600" : "bg-slate-100"
                    )}
                  />
                ))}
              </div>

              <AnimatePresence mode="wait">
                {/* Step 1: Services */}
                {step === 1 && (
                  <motion.div 
                    key="step1"
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    className="space-y-3"
                  >
                    <div className="mb-6">
                      <h2 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] mb-1">PROCESSO DE RESERVA</h2>
                      <p className="text-lg font-black text-slate-900 tracking-tight uppercase">SELECIONE O SERVIÇO</p>
                    </div>

                    {services.map((service) => (
                      <button
                        key={service.id}
                        onClick={() => { setSelection({...selection, service}); setStep(2); }}
                        className={cn(
                          "w-full p-4 rounded-xl border text-left transition-all hover:border-indigo-400 group bg-white relative overflow-hidden",
                          selection.service?.id === service.id ? "border-indigo-600 bg-indigo-50/30 shadow-sm" : "border-slate-100"
                        )}
                      >
                        <div className="flex justify-between items-center mb-0.5">
                          <span className="text-sm font-black text-slate-900 tracking-tight uppercase group-hover:text-indigo-600 transition-colors">{service.name}</span>
                          <span className="text-sm font-black text-indigo-600">{formatCurrency(service.price)}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                          <Clock className="w-3 h-3" />
                          <span>{service.duration} MINUTOS</span>
                        </div>
                      </button>
                    ))}
                  </motion.div>
                )}

                {/* Step 2: Employees */}
                {step === 2 && (
                  <motion.div 
                    key="step2"
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    className="space-y-3"
                  >
                    <div className="flex items-center gap-3 mb-6">
                      <button onClick={() => setStep(1)} className="p-2 -ml-2 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 rounded-lg transition-colors border border-transparent hover:border-slate-100">
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <div>
                        <h2 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-0.5">PROFISSIONAL</h2>
                        <p className="text-lg font-black text-slate-900 tracking-tight uppercase">COM QUEM?</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {employees.map((emp) => (
                        <button
                          key={emp.id}
                          onClick={() => { setSelection({...selection, employee: emp}); setStep(3); }}
                          className={cn(
                            "w-full p-4 rounded-xl border flex items-center gap-4 transition-all hover:border-indigo-400 group bg-white",
                            selection.employee?.id === emp.id ? "border-indigo-600 bg-indigo-50/30" : "border-slate-100 shadow-sm"
                          )}
                        >
                          <div className="w-10 h-10 rounded-lg bg-slate-100 overflow-hidden shrink-0 border border-slate-100">
                            {emp.photo ? (
                              <img src={emp.photo} alt={emp.name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center"><User className="w-5 h-5 text-slate-300" /></div>
                            )}
                          </div>
                          <div className="text-left">
                            <div className="text-[11px] font-black text-slate-900 uppercase tracking-tight truncate">{emp.name}</div>
                            <div className="text-[9px] font-bold text-indigo-600 uppercase tracking-widest">{emp.specialty || 'PROFISSIONAL'}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* Step 3: Date/Time */}
                {step === 3 && (
                  <motion.div 
                    key="step3"
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    className="space-y-6"
                  >
                    <div className="flex items-center gap-3 mb-6">
                       <button onClick={() => setStep(2)} className="p-2 -ml-2 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 rounded-lg transition-colors border border-transparent hover:border-slate-100">
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <div>
                        <h2 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-0.5">DISPONIBILIDADE</h2>
                        <p className="text-lg font-black text-slate-900 tracking-tight uppercase">QUANDO?</p>
                      </div>
                    </div>
                    
                    <div className="space-y-6">
                      <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">ESCOLHA O DIA</p>
                        <div className="grid grid-cols-4 gap-2">
                          {[0, 1, 2, 3, 4, 5, 6, 7].map((offset) => {
                            const date = new Date();
                            date.setDate(date.getDate() + offset);
                            const isSelected = selection.date === date.toISOString().split('T')[0];
                            return (
                              <button
                                key={offset}
                                onClick={() => setSelection({...selection, date: date.toISOString().split('T')[0]})}
                                className={cn(
                                  "py-2.5 px-1 rounded-lg border flex flex-col items-center transition-all",
                                  isSelected ? "bg-indigo-600 text-white border-indigo-600 shadow-md scale-105" : "bg-white border-slate-100 text-slate-600 hover:border-slate-300"
                                )}
                              >
                                <span className={cn("text-[9px] font-black uppercase mb-0.5", isSelected ? "text-indigo-100" : "text-slate-400")}>
                                  {getWeekdayAbbreviation(date)}
                                </span>
                                <span className="text-base font-black leading-none tracking-tighter">{date.getDate()}</span>
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      <AnimatePresence>
                        {selection.date && (
                          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">HORÁRIOS DISPONÍVEIS</p>
                            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                              {(() => {
                                // Generate time slots based on company working hours or defaults
                                const slots: string[] = [];
                                const dayOfWeek = new Date(selection.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
                                const workDay = company?.workingHours?.[dayOfWeek];
                                const startHour = workDay?.active ? parseInt(workDay.start?.split(':')[0] || '8') : 8;
                                const startMin = workDay?.active ? parseInt(workDay.start?.split(':')[1] || '0') : 0;
                                const endHour = workDay?.active ? parseInt(workDay.end?.split(':')[0] || '18') : 18;
                                const endMin = workDay?.active ? parseInt(workDay.end?.split(':')[1] || '0') : 0;
                                const duration = selection.service?.duration || 30;

                                let current = startHour * 60 + startMin;
                                const end = endHour * 60 + endMin;

                                while (current + duration <= end) {
                                  const h = Math.floor(current / 60).toString().padStart(2, '0');
                                  const m = (current % 60).toString().padStart(2, '0');
                                  slots.push(`${h}:${m}`);
                                  current += duration;
                                }

                                if (slots.length === 0) {
                                  slots.push('08:00', '09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00');
                                }

                                return slots;
                              })().map((time) => {
                                const isTaken = bookedSlots.includes(time);
                                return (
                                  <button
                                    key={time}
                                    disabled={isTaken}
                                    onClick={() => { setSelection({...selection, time}); setStep(4); }}
                                    className={cn(
                                      "py-2.5 rounded-lg border text-xs font-black transition-all hover:border-indigo-400 tracking-tighter",
                                      selection.time === time ? "bg-indigo-600 text-white border-indigo-600 shadow-md" : 
                                      isTaken ? "bg-slate-50 text-slate-300 border-slate-50 cursor-not-allowed line-through" :
                                      "bg-white border-slate-100 text-slate-600"
                                    )}
                                  >
                                    {time}
                                  </button>
                                );
                              })}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                )}

                {/* Step 4: Customer Info */}
                {step === 4 && (
                   <motion.div 
                    key="step4"
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    className="space-y-6"
                  >
                    <div className="flex items-center gap-3 mb-4">
                       <button onClick={() => setStep(3)} className="p-2 -ml-2 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 rounded-lg transition-colors border border-transparent hover:border-slate-100">
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <div>
                        <h2 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-0.5">FINALIZAÇÃO</h2>
                        <p className="text-lg font-black text-slate-900 tracking-tight uppercase">SEUS DADOS</p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="space-y-1">
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">NOME COMPLETO</label>
                        <input 
                          type="text" 
                          placeholder="DIGITE SEU NOME"
                          required
                          className="w-full h-12 px-4 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none text-xs font-bold uppercase tracking-wide"
                          value={customerInfo.name}
                          onChange={(e) => setCustomerInfo({...customerInfo, name: e.target.value})}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">WHATSAPP / CELULAR</label>
                        <input 
                          type="tel" 
                          placeholder="(00) 00000-0000"
                          required
                          className="w-full h-12 px-4 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none text-xs font-bold uppercase tracking-wide"
                          value={customerInfo.phone}
                          onChange={(e) => setCustomerInfo({...customerInfo, phone: e.target.value})}
                        />
                      </div>
                    </div>

                    <button 
                      onClick={() => {
                        if (company.isHealthSector) {
                          setStep(5);
                        } else {
                          handleBooking();
                        }
                      }}
                      disabled={!customerInfo.name || !customerInfo.phone || loading}
                      className="w-full h-14 bg-slate-900 text-white rounded-xl font-black text-xs uppercase tracking-[0.2em] hover:bg-black transition-all transform hover:scale-[1.01] active:scale-[0.99] shadow-xl shadow-slate-900/10 flex items-center justify-center gap-2 disabled:opacity-50 mt-4"
                    >
                      {company.isHealthSector ? 'PRÓXIMO PASSO' : 'CONFIRMAR AGENDAMENTO'}
                    </button>
                  </motion.div>
                )}

                {/* Step 5: Health Insurance (Modo Saúde) */}
                {step === 5 && (
                  <motion.div 
                    key="step5"
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    className="space-y-6"
                  >
                    <div className="flex items-center gap-3 mb-4">
                       <button onClick={() => setStep(4)} className="p-2 -ml-2 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 rounded-lg transition-colors border border-transparent hover:border-slate-100">
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <div>
                        <h2 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-0.5">MODO SAÚDE</h2>
                        <p className="text-lg font-black text-slate-900 tracking-tight uppercase">CONVÊNIO MÉDICO</p>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="flex items-center gap-2 mb-4 p-3 bg-indigo-50 rounded-xl border border-indigo-100">
                        <input 
                          type="checkbox" 
                          id="hasInsurance"
                          className="w-5 h-5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          checked={selection.insuranceInfo.hasInsurance}
                          onChange={(e) => setSelection({...selection, insuranceInfo: {...selection.insuranceInfo, hasInsurance: e.target.checked}})}
                        />
                        <label htmlFor="hasInsurance" className="text-xs font-black text-indigo-900 uppercase tracking-tight cursor-pointer">POSSUO CONVÊNIO MÉDICO</label>
                      </div>

                      {selection.insuranceInfo.hasInsurance && (
                        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="space-y-4">
                          <div className="space-y-1">
                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">SELECIONE O CONVÊNIO</label>
                            <select 
                              className="w-full h-12 px-4 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none text-xs font-bold uppercase tracking-wide"
                              value={selection.insuranceInfo.insuranceName}
                              onChange={(e) => setSelection({...selection, insuranceInfo: {...selection.insuranceInfo, insuranceName: e.target.value}})}
                            >
                              <option value="">Selecione...</option>
                              {company.availableInsurances?.map((ins: string) => (
                                <option key={ins} value={ins}>{ins}</option>
                              ))}
                              <option value="OUTRO">OUTRO / NÃO LISTADO</option>
                            </select>
                          </div>
                          
                          <div className="space-y-1">
                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">NÚMERO DA CARTEIRINHA</label>
                            <input 
                              type="text" 
                              placeholder="0000 0000 0000"
                              className="w-full h-12 px-4 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none text-xs font-bold uppercase tracking-wide"
                              value={selection.insuranceInfo.cardNumber}
                              onChange={(e) => setSelection({...selection, insuranceInfo: {...selection.insuranceInfo, cardNumber: e.target.value}})}
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">VALIDADE</label>
                            <input 
                              type="text" 
                              placeholder="MM/AAAA"
                              className="w-full h-12 px-4 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none text-xs font-bold uppercase tracking-wide"
                              value={selection.insuranceInfo.validity}
                              onChange={(e) => setSelection({...selection, insuranceInfo: {...selection.insuranceInfo, validity: e.target.value}})}
                            />
                          </div>
                        </motion.div>
                      )}
                    </div>

                    <button 
                      onClick={handleBooking}
                      disabled={loading}
                      className="w-full h-14 bg-slate-900 text-white rounded-xl font-black text-xs uppercase tracking-[0.2em] hover:bg-black transition-all transform hover:scale-[1.01] active:scale-[0.99] shadow-xl shadow-slate-900/10 flex items-center justify-center gap-2 mt-4"
                    >
                      {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'CONFIRMAR AGENDAMENTO'}
                    </button>
                  </motion.div>
                )}

              </AnimatePresence>
            </>
          ) : (
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="text-center py-6"
            >
              <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-emerald-50">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <h2 className="text-2xl font-black text-slate-900 mb-2 tracking-tight uppercase">AGENDADO COM SUCESSO!</h2>
              <p className="text-[11px] text-slate-500 font-bold mb-8 max-w-xs mx-auto uppercase tracking-wide leading-relaxed">Seus dados foram processados. O profissional aguarda você no horário selecionado.</p>
              
              <div id="receipt" className="p-6 bg-slate-50 rounded-xl border border-slate-200 text-left space-y-4 relative overflow-hidden">
                 <div className="absolute top-0 right-0 p-4 opacity-10">
                    <CheckCircle2 className="w-20 h-20 rotate-12" />
                 </div>
                 <h4 className="font-black text-slate-400 uppercase text-[9px] tracking-[0.2em] mb-2 border-b border-slate-200 pb-2 flex justify-between">
                    <span>COMPROVANTE DE AGENDAMENTO</span>
                    <span>#{booked.protocol}</span>
                 </h4>
                 <div className="grid grid-cols-2 gap-4 relative z-10">
                    <div className="space-y-1">
                       <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest block">CLIENTE</span>
                       <span className="text-[11px] font-black text-slate-900 uppercase tracking-tighter">{booked.clientName}</span>
                    </div>
                    <div className="space-y-1 text-right">
                       <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest block">DATA E HORA</span>
                       <span className="text-[11px] font-black text-slate-900 uppercase tracking-tighter">{booked.date} • {booked.startTime}H</span>
                    </div>
                    <div className="space-y-1">
                       <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest block">PROFISSIONAL</span>
                       <span className="text-[11px] font-black text-slate-900 uppercase tracking-tighter">{booked.employeeName}</span>
                    </div>
                    <div className="space-y-1 text-right">
                       <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest block">EMPRESA</span>
                       <span className="text-[11px] font-black text-slate-900 uppercase tracking-tighter">{company.name}</span>
                    </div>
                    <div className="col-span-2 space-y-1">
                       <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest block">SERVIÇO</span>
                       <span className="text-sm font-black text-indigo-600 uppercase tracking-tighter">{booked.serviceName}</span>
                    </div>
                    {booked.insuranceName && (
                      <div className="col-span-2 space-y-1 pt-2 border-t border-slate-200">
                        <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest block">CONVÊNIO</span>
                        <p className="text-[10px] font-bold text-slate-600 uppercase">
                          {booked.insuranceName} - {booked.insuranceCardNumber}
                        </p>
                      </div>
                    )}
                    <div className="col-span-2 space-y-1 pt-2 border-t border-slate-200">
                       <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest block text-center">ENDEREÇO</span>
                       <p className="text-[9px] font-bold text-slate-500 uppercase text-center leading-tight">
                         {company.address?.street}, {company.address?.city} - {company.address?.state}
                       </p>
                    </div>
                 </div>
              </div>

              <div className="grid grid-cols-2 gap-3 mt-8">
                <button 
                  onClick={() => window.print()}
                  className="flex items-center justify-center gap-2 py-3 bg-white border border-slate-200 rounded-xl text-[10px] font-black text-slate-600 uppercase tracking-widest hover:bg-slate-50 transition-all shadow-sm"
                >
                  <Printer className="w-4 h-4" />
                  IMPRIMIR
                </button>
                <button 
                  onClick={() => {
                    const gender = selection.employee?.gender;
                    let pronoun = 'o(a) profissional responsável';
                    if (gender === Gender.MALE) pronoun = 'o profissional';
                    if (gender === Gender.FEMALE) pronoun = 'a profissional';

                    const message = `Olá, tudo bem?

Meu nome é ${customerInfo.name} e realizei um agendamento para o dia ${selection.date}, às ${selection.time}, com ${pronoun} ${selection.employee.name}.

Poderia, por gentileza, confirmar a validação do meu agendamento?

Protocolo: ${booked.protocol}
Agradeço pela atenção.`;

                    window.open(`https://api.whatsapp.com/send?phone=${company.whatsapp.replace(/\D/g, '')}&text=${encodeURIComponent(message)}`, '_blank');
                  }}
                  className="flex items-center justify-center gap-2 py-3 bg-green-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-green-700 transition-all shadow-lg shadow-green-200"
                >
                  <MessageSquare className="w-4 h-4" />
                  WHATSAPP
                </button>
              </div>

              <button 
                onClick={() => window.location.reload()}
                className="mt-8 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] hover:text-indigo-600 transition-colors"
              >
                REALIZAR NOVO AGENDAMENTO
              </button>
            </motion.div>
          )}

        </div>
      </div>
    </div>
  );
}
