import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  orderBy, 
  updateDoc, 
  doc, 
  getDoc, 
  onSnapshot, 
  addDoc, 
  Timestamp, 
  deleteDoc,
  or
} from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from 'firebase/storage';
import { db, getStorageInstance } from '../../lib/firebase';
import { Appointment, AppointmentStatus, Company, Notification as AppNotification, UserDocument } from '../../types';
import { 
  Calendar, 
  Clock, 
  MapPin, 
  XCircle, 
  RefreshCcw, 
  ChevronRight, 
  LogOut, 
  User, 
  Briefcase, 
  History,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Trash2,
  Info,
  FileText,
  Upload,
  Stethoscope,
  ChevronDown,
  Fingerprint,
  CreditCard,
  Printer,
  Share2,
  Search,
  MessageSquare,
  QrCode,
  LayoutDashboard,
  Bell,
  Download,
  Eye,
  Star,
  Navigation,
  Lock,
  Heart,
  Camera
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

export default function CustomerDashboard() {
  const { profile, signOut } = useAuth();
  const [appointments, setAppointments] = useState<any[]>([]);
  const [allCompanies, setAllCompanies] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [documents, setDocuments] = useState<UserDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'UPCOMING' | 'HISTORY' | 'PRIVACY' | 'HEALTH' | 'PROFILE' | 'COMPANIES' | 'PLANNER' | 'DISCOVER'>('UPCOMING');
  const [visitedCompanies, setVisitedCompanies] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [profileData, setProfileData] = useState<any>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [uploading, setUploading] = useState<{ id: string; progress: number } | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState<number | null>(null);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile?.uid) return;

    if (file.size > 2 * 1024 * 1024) {
      alert('Arquivo muito grande. Limite de 2MB.');
      return;
    }

    setUploadingPhoto(0);

    try {
      const storage = getStorageInstance();
      const fileName = `profile_${Date.now()}_${file.name}`;
      const storageRef = ref(storage, `users/${profile.uid}/profile/${fileName}`);
      
      const uploadTask = uploadBytesResumable(storageRef, file);

      uploadTask.on('state_changed', 
        (snapshot) => {
          const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
          setUploadingPhoto(progress);
        },
        (error) => {
          console.error(error);
          alert('Erro no upload.');
          setUploadingPhoto(null);
        },
        async () => {
          try {
            const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
            await updateDoc(doc(db, 'users', profile.uid), {
              photoURL: downloadURL,
              updatedAt: Timestamp.now()
            });
            setProfileData(prev => prev ? ({ ...prev, photoURL: downloadURL }) : null);
          } catch (err) {
            console.error('Error getting profile photo URL:', err);
            alert('Erro ao obter link da foto.');
          } finally {
            setUploadingPhoto(null);
          }
        }
      );
    } catch (err) {
      console.error(err);
      setUploadingPhoto(null);
    }
  };
  const [showNotifications, setShowNotifications] = useState(false);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);

  // Sync coords
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        (err) => console.warn('Geolocation error:', err)
      );
    }
  }, []);

  // Calculate distance
  const getDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371; // Radius of the earth in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c; 
  };

  useEffect(() => {
    if (profile) {
      setProfileData({
        displayName: profile.displayName || '',
        phone: profile.phone || '',
        whatsapp: profile.whatsapp || '',
        birthDate: profile.birthDate || '',
        insurance: profile.insurance || { hasInsurance: false, provider: '', cardNumber: '', validity: '' }
      });
    }
  }, [profile]);

  const loadVisitedCompanies = async () => {
    if (!profile?.uid) return;
    try {
      const q = query(collection(db, 'appointments'), where('clientId', '==', profile.uid));
      const snap = await getDocs(q);
      const companyIds = Array.from(new Set(snap.docs.map(d => d.data().companyId)));
      
      const companies = await Promise.all(companyIds.map(async id => {
        const snap = await getDoc(doc(db, 'companies', id));
        return snap.exists() ? { id, ...snap.data() } : null;
      }));
      
      setVisitedCompanies(companies.filter(Boolean));
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (!profile?.uid) return;

    // Real-time Appointments
    const qApps = query(
      collection(db, 'appointments'),
      or(
        where('clientId', '==', profile.uid),
        where('clientCpf', '==', profile.cpf)
      ),
      orderBy('date', 'desc')
    );

    const unsubApps = onSnapshot(qApps, async (snap) => {
      setLoading(true);
      const apps = await Promise.all(snap.docs.map(async d => {
        const data = d.data() as Appointment;
        const companySnap = await getDoc(doc(db, 'companies', data.companyId));
        return { 
          id: d.id, 
          ...data, 
          companyName: companySnap.exists() ? (companySnap.data().fantasyName || companySnap.data().name) : 'Empresa',
          companyPhone: companySnap.exists() ? companySnap.data().phone : ''
        };
      }));
      setAppointments(apps);
      setLoading(false);
    });

    // Real-time Notifications
    const qNotifs = query(
      collection(db, 'notifications'),
      or(
        where('recipientId', '==', profile.uid),
        where('clientCpf', '==', profile.cpf)
      ),
      orderBy('createdAt', 'desc')
    );
    const unsubNotifs = onSnapshot(qNotifs, (snap) => {
      setNotifications(snap.docs.map(d => ({ id: d.id, ...d.data() } as AppNotification)));
    });

    // Real-time Documents
    const qDocs = query(
      collection(db, 'user_documents'),
      or(
        where('recipientId', '==', profile.uid),
        where('userId', '==', profile.uid),
        where('clientCpf', '==', (profile.cpf || 'NON_EXISTENT'))
      ),
      orderBy('createdAt', 'desc')
    );
    const unsubDocs = onSnapshot(qDocs, (snap) => {
      setDocuments(snap.docs.map(d => ({ id: d.id, ...d.data() } as UserDocument)));
    });

    loadVisitedCompanies();
    loadAllCompanies();

    return () => {
      unsubApps();
      unsubNotifs();
      unsubDocs();
    };
  }, [profile?.uid]);

  const loadAllCompanies = async () => {
    try {
      const q = query(collection(db, 'companies'), where('active', '==', true));
      const snap = await getDocs(q);
      const companies = snap.docs.map(d => ({ id: d.id, ...d.data() } as Company));
      setAllCompanies(companies);
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.uid) return;
    setLoading(true);
    try {
      await updateDoc(doc(db, 'users', profile.uid), {
        ...profileData,
        updatedAt: new Date()
      });
      setEditingProfile(false);
      window.alert('Perfil atualizado com sucesso!');
    } catch (err) {
      console.error(err);
      window.alert('Erro ao atualizar perfil.');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (file: File, type: string, companyId?: string) => {
    if (!profile?.uid) return;
    
    // Validate format
    const allowed = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
    if (!allowed.includes(file.type)) {
      window.alert('Formato não suportado. Use PDF, JPG ou PNG.');
      return;
    }

    // Validate size (5MB)
    if (file.size > 5 * 1024 * 1024) {
      window.alert('Arquivo muito grande. Limite de 5MB.');
      return;
    }

    const fileId = `${type}_${Date.now()}`;
    const storageRef = ref(getStorageInstance(), `users/${profile.uid}/documents/${fileId}_${file.name}`);
    const uploadTask = uploadBytesResumable(storageRef, file);

    setUploading({ id: type, progress: 0 });

    uploadTask.on('state_changed', 
      (snapshot) => {
        const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
        setUploading({ id: type, progress });
      }, 
      (error) => {
        console.error(error);
        setUploading(null);
        window.alert('Erro no upload.');
      }, 
      async () => {
        try {
          const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
          
          const docData: any = {
            userId: profile.uid,
            companyId: companyId || 'INTERNAL',
            type: type.toUpperCase(),
            title: file.name.split('.')[0].toUpperCase(),
            fileName: file.name,
            fileUrl: downloadURL,
            fileType: file.type,
            fileSize: file.size,
            uploadedBy: profile.uid,
            uploadedByType: 'CUSTOMER',
            createdAt: Timestamp.now(),
            updatedAt: Timestamp.now()
          };

          await addDoc(collection(db, 'user_documents'), docData);
          setUploading(null);
          window.alert('Documento enviado com sucesso!');
        } catch (err) {
          console.error('Error completing document upload:', err);
          window.alert('Erro ao finalizar o envio do documento.');
          setUploading(null);
        }
      }
    );
  };

  const handleMarkAsRead = async (notifId: string) => {
    try {
      await updateDoc(doc(db, 'notifications', notifId), { read: true });
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteDocument = async (docId: string, fileUrl: string) => {
    if (!window.confirm('Deseja excluir este documento permanentemente?')) return;
    try {
      // 1. Delete from Storage
      const storageRef = ref(getStorageInstance(), fileUrl);
      await deleteObject(storageRef);
      // 2. Delete from Firestore
      await deleteDoc(doc(db, 'user_documents', docId));
      window.alert('Documento excluído.');
    } catch (err) {
      console.error(err);
      window.alert('Erro ao excluir documento.');
    }
  };

  const handleCancel = async (id: string) => {
    if (!window.confirm('Deseja realmente cancelar este agendamento?')) return;
    try {
      await updateDoc(doc(db, 'appointments', id), {
        status: AppointmentStatus.CANCELLED,
        updatedAt: new Date()
      });
    } catch (err) {
      console.error(err);
    }
  };

  const upcoming = appointments.filter(a => a.status === 'PENDING' || a.status === 'CONFIRMED');
  const history = appointments.filter(a => !['PENDING', 'CONFIRMED'].includes(a.status));

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center pb-20">
      {/* Header */}
      <header className="w-full bg-slate-900 text-white p-8 rounded-b-[48px] shadow-2xl flex flex-col md:flex-row items-center justify-between gap-6 max-w-7xl mx-auto relative z-50">
        <div className="flex items-center gap-6">
          <div className="w-16 h-16 rounded-3xl bg-indigo-600 flex items-center justify-center text-white border-4 border-indigo-500/20 shadow-xl shadow-indigo-500/10">
            <User className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight uppercase">OLÁ, {profile?.displayName?.split(' ')[0]}!</h1>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mt-1">SEU PLANEJAMENTO DE AGENDAMENTOS</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="relative">
            <button 
              onClick={() => setShowNotifications(!showNotifications)}
              className="p-4 bg-white/10 hover:bg-white/20 rounded-2xl transition-all relative"
            >
              <Bell className="w-5 h-5" />
              {notifications.filter(n => !n.read).length > 0 && (
                <span className="absolute top-3 right-3 w-4 h-4 bg-indigo-500 border-2 border-slate-900 rounded-full flex items-center justify-center text-[8px] font-black">{notifications.filter(n => !n.read).length}</span>
              )}
            </button>

            <AnimatePresence>
              {showNotifications && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 10 }}
                  className="absolute right-0 mt-4 w-80 bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden"
                >
                  <div className="p-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-[10px] font-black text-slate-900 uppercase tracking-widest">NOTIFICAÇÕES</span>
                    <button className="text-[9px] font-black text-indigo-600 uppercase tracking-widest hover:underline">Limpar Tudo</button>
                  </div>
                  <div className="max-h-96 overflow-y-auto">
                    {notifications.length > 0 ? notifications.map(n => (
                      <div key={n.id} className={cn("p-4 border-b border-slate-50 hover:bg-slate-50 transition-colors cursor-pointer", !n.read && "bg-indigo-50/30 font-bold")}>
                        <div className="flex items-start gap-3">
                          <div className={cn("w-2 h-2 rounded-full mt-1.5", !n.read ? "bg-indigo-600" : "bg-slate-200")} />
                          <div className="flex-1">
                            <h5 className="text-[11px] font-black text-slate-900 uppercase tracking-tight leading-none mb-1">{n.title}</h5>
                            <p className="text-[10px] text-slate-500 leading-normal">{n.message}</p>
                            <div className="flex items-center justify-between mt-2">
                               <span className="text-[8px] text-slate-300 font-bold uppercase">{new Date(n.createdAt?.toDate?.() || 0).toLocaleDateString('pt-BR')}</span>
                               {!n.read && <button onClick={() => handleMarkAsRead(n.id)} className="text-[8px] text-indigo-600 font-black uppercase tracking-widest">Marcar lida</button>}
                            </div>
                          </div>
                        </div>
                      </div>
                    )) : (
                      <div className="p-10 text-center text-slate-300">
                        <Bell className="w-8 h-8 mx-auto mb-3 opacity-20" />
                        <p className="text-[10px] font-black uppercase tracking-widest">Sem notificações</p>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button 
            onClick={() => signOut()}
            className="flex items-center gap-3 px-6 py-3 bg-white/10 hover:bg-white/20 rounded-2xl transition-all font-black text-[10px] uppercase tracking-widest backdrop-blur-md"
          >
            <LogOut className="w-4 h-4" />
            SAIR DA CONTA
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="w-full max-w-4xl px-4 -mt-10 space-y-6 relative z-10">
        {/* Navigation Tabs */}
        <div className="bg-white p-2 rounded-[32px] shadow-xl shadow-slate-200/50 flex flex-wrap gap-2 border border-slate-100">
          <button 
            onClick={() => setActiveTab('UPCOMING')}
            className={cn(
              "flex-1 min-w-[140px] flex items-center justify-center gap-2 py-4 rounded-[24px] text-[10px] font-black uppercase tracking-widest transition-all",
              activeTab === 'UPCOMING' ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200" : "text-slate-400 hover:bg-slate-50"
            )}
          >
            <Calendar className="w-4 h-4" />
            PRÓXIMOS ({upcoming.length})
          </button>
          <button 
            onClick={() => setActiveTab('PLANNER')}
            className={cn(
              "flex-1 min-w-[140px] flex items-center justify-center gap-2 py-4 rounded-[24px] text-[10px] font-black uppercase tracking-widest transition-all",
              activeTab === 'PLANNER' ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200" : "text-slate-400 hover:bg-slate-50"
            )}
          >
            <LayoutDashboard className="w-4 h-4" />
            MEU PLANNER
          </button>
          <button 
            onClick={() => setActiveTab('DISCOVER')}
            className={cn(
              "flex-1 min-w-[140px] flex items-center justify-center gap-2 py-4 rounded-[24px] text-[10px] font-black uppercase tracking-widest transition-all",
              activeTab === 'DISCOVER' ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200" : "text-slate-400 hover:bg-slate-50"
            )}
          >
            <Search className="w-4 h-4" />
            DESCOBRIR
          </button>
          <button 
            onClick={() => setActiveTab('HISTORY')}
            className={cn(
              "flex-1 min-w-[140px] flex items-center justify-center gap-2 py-4 rounded-[24px] text-[10px] font-black uppercase tracking-widest transition-all",
              activeTab === 'HISTORY' ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200" : "text-slate-400 hover:bg-slate-50"
            )}
          >
            <History className="w-4 h-4" />
            HISTÓRICO ({history.length})
          </button>
          <button 
            onClick={() => setActiveTab('PROFILE')}
            className={cn(
              "flex items-center justify-center gap-2 py-4 px-6 rounded-[24px] text-[10px] font-black uppercase tracking-widest transition-all",
              activeTab === 'PROFILE' ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200" : "text-slate-400 hover:bg-slate-50"
            )}
          >
            <User className="w-4 h-4" />
            PERFIL
          </button>
          <button 
            onClick={() => setActiveTab('HEALTH')}
            className={cn(
              "flex items-center justify-center gap-2 py-4 px-6 rounded-[24px] text-[10px] font-black uppercase tracking-widest transition-all",
              activeTab === 'HEALTH' ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200" : "text-slate-400 hover:bg-slate-50"
            )}
          >
            <Stethoscope className="w-4 h-4" />
            SAÚDE
          </button>
          <button 
            onClick={() => setActiveTab('COMPANIES')}
            className={cn(
              "flex items-center justify-center gap-2 py-4 px-6 rounded-[24px] text-[10px] font-black uppercase tracking-widest transition-all",
              activeTab === 'COMPANIES' ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200" : "text-slate-400 hover:bg-slate-50"
            )}
          >
            <Briefcase className="w-4 h-4" />
            MEUS LOCAIS
          </button>
          <button 
            onClick={() => setActiveTab('PRIVACY')}
            className={cn(
              "flex items-center justify-center gap-1.5 py-4 px-6 rounded-[24px] text-[10px] font-black uppercase tracking-widest transition-all",
              activeTab === 'PRIVACY' ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200" : "text-slate-400 hover:bg-slate-50"
            )}
          >
            <ShieldCheck className="w-4 h-4" />
            LGPD
          </button>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4">
            <Loader2 className="w-10 h-10 text-indigo-600 animate-spin" />
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Sincronizando sua agenda...</span>
          </div>
        ) : (
          <div className="space-y-4">
            <AnimatePresence mode="wait">
              {activeTab === 'DISCOVER' ? (
                <motion.div 
                  key="discover-tab"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="space-y-6"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="relative">
                      <input 
                        type="text"
                        placeholder="NOME DA EMPRESA OU SERVIÇO"
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        className="w-full bg-white rounded-3xl p-6 pl-14 shadow-xl shadow-slate-200/50 border border-slate-100 font-bold uppercase text-[10px] tracking-widest outline-none focus:border-indigo-500 transition-all"
                      />
                      <Search className="absolute left-6 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                    </div>
                    <div className="relative">
                      <input 
                        type="text"
                        placeholder="CIDADE OU BAIRRO"
                        value={cityFilter}
                        onChange={e => setCityFilter(e.target.value)}
                        className="w-full bg-white rounded-3xl p-6 pl-14 shadow-xl shadow-slate-200/50 border border-slate-100 font-bold uppercase text-[10px] tracking-widest outline-none focus:border-indigo-500 transition-all"
                      />
                      <MapPin className="absolute left-6 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {allCompanies
                      .filter(c => {
                        const matchSearch = (c.name || '').toLowerCase().includes(searchTerm.toLowerCase()) || (c.fantasyName || '').toLowerCase().includes(searchTerm.toLowerCase());
                        const matchCity = (c.address?.city || '').toLowerCase().includes(cityFilter.toLowerCase()) || (c.address?.neighborhood || '').toLowerCase().includes(cityFilter.toLowerCase());
                        return matchSearch && matchCity;
                      })
                      .sort((a, b) => {
                        if (!userCoords || !a.location || !b.location) return 0;
                        const distA = getDistance(userCoords.lat, userCoords.lng, a.location.lat, a.location.lng);
                        const distB = getDistance(userCoords.lat, userCoords.lng, b.location.lat, b.location.lng);
                        return distA - distB;
                      })
                      .map((company) => {
                        const distance = userCoords && company.location ? getDistance(userCoords.lat, userCoords.lng, company.location.lat, company.location.lng).toFixed(1) : null;
                        
                        return (
                          <Link 
                            key={company.id}
                            to={`/book/${company.slug}`}
                            className="bg-white rounded-[32px] p-6 shadow-lg shadow-slate-200/20 border border-slate-100 flex items-center gap-6 group hover:border-indigo-100 transition-all text-left relative overflow-hidden"
                          >
                             {company.logoUrl ? (
                               <img src={company.logoUrl} alt={company.name} className="w-16 h-16 rounded-2xl object-cover" />
                             ) : (
                               <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-black text-xl uppercase">
                                  {company.name.charAt(0)}
                               </div>
                             )}
                             <div className="flex-1">
                                <div className="flex items-center justify-between mb-1">
                                   <h4 className="text-lg font-black text-slate-900 tracking-tight leading-none uppercase group-hover:text-indigo-600 transition-colors line-clamp-1">{company.fantasyName || company.name}</h4>
                                   {company.rating && (
                                     <div className="flex items-center gap-1 text-yellow-500">
                                       <Star className="w-3 h-3 fill-current" />
                                       <span className="text-[10px] font-black">{company.rating}</span>
                                     </div>
                                   )}
                                </div>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">{company.segment}</p>
                                <div className="flex items-center gap-4">
                                   <div className="flex items-center gap-2 text-[9px] font-black text-indigo-600 uppercase tracking-widest">
                                      AGENDAR AGORA <ChevronRight className="w-3 h-3" />
                                   </div>
                                   {distance && (
                                     <div className="flex items-center gap-1 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                                        <Navigation className="w-3 h-3" /> {distance}KM
                                     </div>
                                   )}
                                </div>
                             </div>
                          </Link>
                        );
                      })}
                  </div>
                </motion.div>
              ) : activeTab === 'PLANNER' ? (
                <motion.div 
                  key="planner-tab"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="bg-white rounded-[48px] p-8 border border-slate-100 shadow-2xl shadow-slate-200/50"
                >
                  <div className="flex items-center justify-between mb-8">
                     <div>
                        <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight">MEU ORGANIZADOR PESSOAL</h3>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">TODOS OS SEUS COMPROMISSOS EM UM SÓ LUGAR</p>
                     </div>
                     <div className="flex gap-2">
                        <div className="flex items-center gap-2 px-4 py-2 bg-slate-50 rounded-xl">
                           <div className="w-2 h-2 rounded-full bg-green-500" />
                           <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">CONFIRMADO</span>
                        </div>
                        <div className="flex items-center gap-2 px-4 py-2 bg-slate-50 rounded-xl">
                           <div className="w-2 h-2 rounded-full bg-indigo-500" />
                           <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">PENDENTE</span>
                        </div>
                     </div>
                  </div>

                  <div className="grid grid-cols-7 gap-px bg-slate-100 border border-slate-100 rounded-3xl overflow-hidden shadow-sm">
                    {['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB', 'DOM'].map(day => (
                      <div key={day} className="bg-slate-50 p-4 text-center">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{day}</span>
                      </div>
                    ))}
                    {Array.from({ length: 35 }).map((_, i) => {
                      const day = i - 3; // Simplified calendar logic
                      const dateStr = `2026-05-${String(day).padStart(2, '0')}`;
                      const dayApps = appointments.filter(a => a.date === dateStr);
                      
                      return (
                        <div key={i} className="bg-white min-h-[120px] p-2 hover:bg-slate-50 transition-colors">
                          <span className="text-[10px] font-black text-slate-300 ml-2">{day > 0 && day <= 31 ? day : ''}</span>
                          <div className="mt-2 space-y-1">
                            {dayApps.map(app => (
                              <div 
                                key={app.id} 
                                className={cn(
                                  "p-2 rounded-lg text-[8px] font-black uppercase tracking-tight border",
                                  app.status === 'CONFIRMED' ? "bg-green-50 border-green-100 text-green-700" : "bg-indigo-50 border-indigo-100 text-indigo-700"
                                )}
                              >
                                {app.startTime} - {app.serviceName.substring(0, 15)}...
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              ) : activeTab === 'COMPANIES' ? (
                <motion.div 
                  key="companies-tab"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="space-y-6"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {visitedCompanies.map((company) => (
                      <Link 
                        key={company.id}
                        to={`/book/${company.slug}`}
                        className="bg-white rounded-[32px] p-6 shadow-lg shadow-slate-200/20 border border-slate-100 flex items-center gap-6 group hover:border-indigo-100 transition-all text-left"
                      >
                         {company.logoUrl ? (
                           <img src={company.logoUrl} alt={company.name} className="w-16 h-16 rounded-2xl object-cover" />
                         ) : (
                           <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-black text-xl uppercase">
                              {company.name.charAt(0)}
                           </div>
                         )}
                         <div className="flex-1">
                            <h4 className="text-lg font-black text-slate-900 tracking-tight leading-none mb-1 uppercase group-hover:text-indigo-600 transition-colors">{company.fantasyName || company.name}</h4>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">{company.segment}</p>
                            <div className="flex items-center gap-2 text-[9px] font-black text-indigo-600 uppercase tracking-widest">
                               AGENDAR NOVAMENTE <ChevronRight className="w-3 h-3" />
                            </div>
                         </div>
                      </Link>
                    ))}
                  </div>

                  {visitedCompanies.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-20 text-center bg-white rounded-[48px] border border-slate-100 shadow-xl shadow-slate-200/20">
                      <div className="w-20 h-20 bg-indigo-50 rounded-[2.5rem] flex items-center justify-center mb-6 text-indigo-200">
                        <Briefcase className="w-10 h-10" />
                      </div>
                      <h3 className="text-xl font-black text-slate-400 uppercase tracking-tight">NENHUMA EMPRESA VINCULADA</h3>
                      <p className="text-xs font-bold text-slate-300 uppercase tracking-widest mt-2 max-w-xs leading-relaxed">
                        VOCÊ AINDA NÃO REALIZOU AGENDAMENTOS EM EMPRESAS DA NOSSA PLATAFORMA.
                      </p>
                    </div>
                  )}
                </motion.div>
              ) : activeTab === 'PROFILE' ? (
                <motion.div 
                  key="profile-tab"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="bg-white rounded-[32px] p-8 border border-slate-100 shadow-xl shadow-slate-200/50"
                >
                  <div className="flex flex-col items-center gap-6 mb-8 py-4 border-b border-slate-50">
                    <div className="relative group">
                      <input 
                        type="file" 
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        disabled={uploadingPhoto !== null}
                      />
                      <div className={cn(
                        "w-24 h-24 rounded-[32px] bg-slate-50 border-2 border-dashed flex flex-col items-center justify-center overflow-hidden transition-all shadow-inner",
                        uploadingPhoto !== null ? "border-indigo-600 bg-indigo-50/50" : "border-slate-100 group-hover:border-indigo-300 group-hover:bg-slate-100/50"
                      )}>
                        {uploadingPhoto !== null ? (
                          <div className="flex flex-col items-center gap-1">
                            <Loader2 className="w-6 h-6 text-indigo-600 animate-spin" />
                            <span className="text-[10px] font-black text-indigo-600">{Math.round(uploadingPhoto)}%</span>
                          </div>
                        ) : profileData?.photoURL || profile?.photoURL ? (
                          <div className="w-full h-full relative group/img">
                            <img src={profileData?.photoURL || profile?.photoURL} alt="Profile" className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
                              <Upload className="w-6 h-6 text-white" />
                            </div>
                          </div>
                        ) : (
                          <>
                            <User className="w-8 h-8 text-slate-300 mb-1" />
                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">FOTO</p>
                          </>
                        )}
                      </div>
                      <div className="absolute -bottom-2 -right-2 w-8 h-8 bg-indigo-600 text-white rounded-xl flex items-center justify-center shadow-lg border-4 border-white">
                        <Camera className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="text-center">
                      <div className="flex items-center justify-center gap-4 mb-2">
                         <h3 className="font-black text-slate-900 uppercase tracking-tight">MEU PERFIL</h3>
                         {!editingProfile && (
                          <button 
                            onClick={() => setEditingProfile(true)}
                            className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all"
                          >
                            EDITAR
                          </button>
                        )}
                      </div>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">GERENCIE SEUS DADOS PESSOAIS</p>
                    </div>
                  </div>

                  <form onSubmit={handleUpdateProfile} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">NOME COMPLETO</label>
                        <input 
                          disabled={!editingProfile}
                          type="text"
                          value={profileData?.displayName}
                          onChange={e => setProfileData({...profileData, displayName: e.target.value})}
                          className="w-full px-4 py-3 bg-slate-50 border-2 border-transparent rounded-2xl font-bold outline-none focus:bg-white focus:border-indigo-500/20 transition-all disabled:opacity-60"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">E-MAIL (NÃO ALTERÁVEL)</label>
                        <input 
                          disabled
                          type="email"
                          value={profile?.email}
                          className="w-full px-4 py-3 bg-slate-50 border-2 border-transparent rounded-2xl font-bold outline-none opacity-60 cursor-not-allowed"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">TELEFONE</label>
                        <input 
                          disabled={!editingProfile}
                          type="text"
                          value={profileData?.phone}
                          onChange={e => setProfileData({...profileData, phone: e.target.value})}
                          className="w-full px-4 py-3 bg-slate-50 border-2 border-transparent rounded-2xl font-bold outline-none focus:bg-white focus:border-indigo-500/20 transition-all disabled:opacity-60"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">WHATSAPP</label>
                        <input 
                          disabled={!editingProfile}
                          type="text"
                          value={profileData?.whatsapp}
                          onChange={e => setProfileData({...profileData, whatsapp: e.target.value})}
                          className="w-full px-4 py-3 bg-slate-50 border-2 border-transparent rounded-2xl font-bold outline-none focus:bg-white focus:border-indigo-500/20 transition-all disabled:opacity-60"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">DATA NASCIMENTO</label>
                        <input 
                          disabled={!editingProfile}
                          type="date"
                          value={profileData?.birthDate}
                          onChange={e => setProfileData({...profileData, birthDate: e.target.value})}
                          className="w-full px-4 py-3 bg-slate-50 border-2 border-transparent rounded-2xl font-bold outline-none focus:bg-white focus:border-indigo-500/20 transition-all disabled:opacity-60"
                        />
                      </div>
                    </div>

                    {editingProfile && (
                      <div className="flex items-center gap-3 pt-4 border-t border-slate-50">
                        <button 
                          type="button"
                          onClick={() => setEditingProfile(false)}
                          className="flex-1 h-12 rounded-2xl font-black text-[10px] uppercase tracking-widest text-slate-400 hover:bg-slate-50 transition-all"
                        >
                          CANCELAR
                        </button>
                        <button 
                          type="submit"
                          className="flex-1 h-12 bg-indigo-600 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all"
                        >
                          SALVAR ALTERAÇÕES
                        </button>
                      </div>
                    )}
                  </form>
                </motion.div>
              ) : activeTab === 'HEALTH' ? (
                <motion.div 
                  key="health-tab"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="space-y-6"
                >
                  <div className="bg-white rounded-[48px] p-8 md:p-12 border border-slate-100 shadow-2xl shadow-indigo-100/20">
                    <div className="flex items-center gap-4 mb-10">
                      <div className="w-16 h-16 rounded-3xl bg-indigo-50 text-indigo-600 flex items-center justify-center shadow-inner">
                        <Stethoscope className="w-8 h-8" />
                      </div>
                      <div>
                        <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight">CENTRAL DE SAÚDE E DOCUMENTAÇÃO</h3>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">SEUS ARQUIVOS MÉDICOS SEGUROS E SINCRONIZADOS</p>
                      </div>
                    </div>

                    <div className="space-y-12">
                        {/* Insurance Data */}
                        <div className="p-8 bg-indigo-50/50 border border-indigo-100/50 rounded-[40px] space-y-6">
                           <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <CreditCard className="w-5 h-5 text-indigo-600" />
                                <h4 className="text-[11px] font-black text-indigo-900 uppercase tracking-widest">DADOS DO CONVÊNIO MÉDICO</h4>
                              </div>
                              <label className="relative inline-flex items-center cursor-pointer">
                                <input 
                                  type="checkbox" 
                                  className="sr-only peer"
                                  checked={profileData?.insurance?.hasInsurance}
                                  onChange={e => setProfileData({...profileData, insurance: { ...profileData.insurance, hasInsurance: e.target.checked }})}
                                />
                                <div className="w-14 h-7 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-indigo-600"></div>
                              </label>
                           </div>

                           <AnimatePresence>
                              {profileData?.insurance?.hasInsurance && (
                                <motion.div 
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6 border-t border-indigo-100/50 overflow-hidden"
                                >
                                   <div className="space-y-2">
                                      <label className="text-[9px] font-black text-indigo-400 uppercase tracking-widest ml-1">OPERADORA</label>
                                      <input 
                                        type="text"
                                        placeholder="EX: UNIMED, BRADESCO..."
                                        className="w-full px-6 py-4 bg-white border border-indigo-100/50 rounded-2xl font-bold text-sm outline-none focus:border-indigo-500 transition-all shadow-sm"
                                        value={profileData.insurance.provider}
                                        onChange={e => setProfileData({...profileData, insurance: { ...profileData.insurance, provider: e.target.value }})}
                                      />
                                   </div>
                                   <div className="space-y-2">
                                      <label className="text-[9px] font-black text-indigo-400 uppercase tracking-widest ml-1">Nº CARTEIRINHA</label>
                                      <input 
                                        type="text"
                                        className="w-full px-6 py-4 bg-white border border-indigo-100/50 rounded-2xl font-bold text-sm outline-none focus:border-indigo-500 transition-all shadow-sm"
                                        value={profileData.insurance.cardNumber}
                                        onChange={e => setProfileData({...profileData, insurance: { ...profileData.insurance, cardNumber: e.target.value }})}
                                      />
                                   </div>
                                   <div className="space-y-2">
                                      <label className="text-[9px] font-black text-indigo-400 uppercase tracking-widest ml-1">VALIDADE</label>
                                      <input 
                                        type="date"
                                        className="w-full px-6 py-4 bg-white border border-indigo-100/50 rounded-2xl font-bold text-sm outline-none focus:border-indigo-500 transition-all shadow-sm"
                                        value={profileData.insurance.validity}
                                        onChange={e => setProfileData({...profileData, insurance: { ...profileData.insurance, validity: e.target.value }})}
                                      />
                                   </div>
                                </motion.div>
                              )}
                           </AnimatePresence>
                        </div>

                        {/* Documents Section */}
                        <div className="space-y-6">
                           <div className="flex items-center justify-between px-1">
                              <h4 className="text-xs font-black text-slate-900 uppercase tracking-widest flex items-center gap-2">
                                <Lock className="w-4 h-4 text-slate-400" /> IDENTIFICAÇÃO SEGURA (LGPD)
                              </h4>
                              <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest bg-slate-100 px-3 py-1 rounded-full">ESTRITAMENTE PRIVADO</span>
                           </div>
                           
                           <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                              {[
                                { id: 'RG', label: 'CÓPIA DO RG', icon: User },
                                { id: 'CPF', label: 'CÓPIA DO CPF', icon: Fingerprint },
                                { id: 'INSURANCE_CARD', label: 'CARTEIRINHA DO CONVÊNIO', icon: CreditCard }
                              ].map((docType) => {
                                const docFile = documents.find(d => d.type === docType.id);
                                return (
                                  <div key={docType.id} className="relative group">
                                    <input 
                                       type="file" 
                                       accept="application/pdf,image/*"
                                       className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10 disabled:cursor-not-allowed"
                                       onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0], docType.id)}
                                       disabled={!!uploading}
                                    />
                                    <div className={cn(
                                      "h-48 p-8 bg-slate-50 border-2 border-dashed border-slate-200 rounded-[32px] flex flex-col items-center justify-center text-center gap-4 transition-all",
                                      (docFile || uploading?.id === docType.id) ? "border-indigo-500 bg-indigo-50/20" : "group-hover:border-indigo-300 group-hover:bg-slate-100/50"
                                    )}>
                                       {uploading?.id === docType.id ? (
                                         <div className="flex flex-col items-center gap-3">
                                            <div className="relative w-12 h-12 flex items-center justify-center">
                                               <Loader2 className="w-10 h-10 text-indigo-600 animate-spin absolute" />
                                               <span className="text-[8px] font-black text-indigo-600">{Math.round(uploading.progress)}%</span>
                                            </div>
                                            <p className="text-[9px] font-black text-indigo-600 uppercase tracking-widest">Enviando...</p>
                                         </div>
                                       ) : docFile ? (
                                         <>
                                            <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-200">
                                               <CheckCircle2 className="w-6 h-6" />
                                            </div>
                                            <div className="space-y-1">
                                              <p className="text-[10px] font-black text-slate-900 uppercase tracking-tight">{docType.label}</p>
                                              <p className="text-[8px] font-bold text-green-600 uppercase">SINCRONIZADO</p>
                                            </div>
                                            <div className="flex gap-2">
                                              <button onClick={(e) => { e.stopPropagation(); window.open(docFile.fileUrl, '_blank') }} className="p-2 bg-white text-slate-400 hover:text-indigo-600 rounded-xl transition-all shadow-sm border border-slate-100"><Eye className="w-4 h-4" /></button>
                                              <button onClick={(e) => { e.stopPropagation(); handleDeleteDocument(docFile.id, docFile.fileUrl) }} className="p-2 bg-white text-slate-400 hover:text-red-600 rounded-xl transition-all shadow-sm border border-slate-100"><Trash2 className="w-4 h-4" /></button>
                                            </div>
                                         </>
                                       ) : (
                                         <>
                                            <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center text-slate-300 shadow-sm border border-slate-100 group-hover:text-indigo-600 group-hover:scale-110 transition-all">
                                               <Upload className="w-6 h-6" />
                                            </div>
                                            <div>
                                               <p className="text-[10px] font-black text-slate-900 uppercase tracking-tight">{docType.label}</p>
                                               <p className="text-[8px] font-bold text-slate-400 uppercase mt-1 leading-relaxed">PDF, JPG OU PNG<br/>MÁX. 5MB</p>
                                            </div>
                                         </>
                                       )}
                                    </div>
                                  </div>
                                );
                              })}
                           </div>
                        </div>

                        {/* Professional Files Section */}
                        <div className="space-y-6">
                           <div className="flex items-center justify-between px-1">
                              <div>
                                <h4 className="text-xs font-black text-slate-900 uppercase tracking-widest flex items-center gap-2">
                                  <FileText className="w-4 h-4 text-slate-400" /> MEUS EXAMES E RECEITAS
                                </h4>
                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-1">ARQUIVOS ENVIADOS POR VOCÊ OU POR CLÍNICAS</p>
                              </div>
                              <div className="relative">
                                <input 
                                  type="file" 
                                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                                  onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0], 'EXAM')}
                                />
                                <button className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-indigo-200">
                                   <Upload className="w-4 h-4" /> Enviar Novo Arquivo
                                </button>
                              </div>
                           </div>

                           <div className="grid grid-cols-1 gap-3">
                              {documents.filter(d => !['RG', 'CPF', 'INSURANCE_CARD'].includes(d.type)).map((docFile) => (
                                <div key={docFile.id} className="p-5 bg-white border border-slate-100 rounded-[2rem] flex items-center justify-between group hover:border-indigo-100 transition-all shadow-sm hover:shadow-md">
                                   <div className="flex items-center gap-5">
                                      <div className={cn(
                                        "w-12 h-12 rounded-2xl flex items-center justify-center transition-colors",
                                        docFile.uploadedByType === 'COMPANY' ? "bg-green-50 text-green-600" : "bg-slate-50 text-slate-400 group-hover:bg-indigo-50 group-hover:text-indigo-600"
                                      )}>
                                         {docFile.fileType === 'application/pdf' ? <FileText className="w-6 h-6" /> : <Eye className="w-6 h-6" />}
                                      </div>
                                      <div>
                                         <div className="flex items-center gap-2">
                                           <p className="text-xs font-black text-slate-900 uppercase tracking-tight">
                                              {docFile.description || docFile.title}
                                           </p>
                                           {docFile.companyId !== 'INTERNAL' && (
                                              <span className="px-2 py-0.5 bg-green-500 text-white text-[7px] font-black rounded-lg uppercase">
                                                Enviado por: {docFile.companyName || 'Clínica'}
                                              </span>
                                           )}
                                         </div>
                                         <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                                           {new Date(docFile.createdAt?.toDate?.() || 0).toLocaleDateString('pt-BR')} • {docFile.fileSize ? `${(docFile.fileSize / 1024 / 1024).toFixed(2)}MB` : ''} • {docFile.type}
                                         </p>
                                      </div>
                                   </div>
                                   <div className="flex items-center gap-2 pr-2">
                                      <button onClick={() => window.open(docFile.fileUrl, '_blank')} className="p-3 bg-slate-50 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-2xl transition-all"><Download className="w-4 h-4" /></button>
                                      <button onClick={() => handleDeleteDocument(docFile.id, docFile.fileUrl)} className="p-3 bg-slate-50 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-2xl transition-all"><Trash2 className="w-4 h-4" /></button>
                                   </div>
                                </div>
                              ))}

                              {documents.filter(d => !['RG', 'CPF', 'INSURANCE_CARD'].includes(d.type)).length === 0 && (
                                <div className="p-12 text-center bg-slate-50/50 rounded-[2.5rem] border-2 border-dashed border-slate-100">
                                   <FileText className="w-10 h-10 text-slate-200 mx-auto mb-4" />
                                   <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Nenhum exame ou laudo armazenado</p>
                                </div>
                              )}
                           </div>
                        </div>
                        
                        <div className="p-8 bg-slate-900 rounded-[3rem] text-white relative overflow-hidden shadow-2xl">
                           <div className="absolute right-0 top-0 w-64 h-64 bg-indigo-500/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-[80px]" />
                           <h4 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-3 relative z-10">PRIVACIDADE E SEGURANÇA</h4>
                           <p className="text-sm font-medium text-slate-300 leading-relaxed mb-6 relative z-10">
                             Nesta central, você tem controle total sobre quem pode visualizar seus documentos. Só você e as clínicas onde possui agendamento ativo podem acessar estes arquivos, seguindo rigorosamente as normas da LGPD.
                           </p>
                           <button className="w-full py-5 bg-white/5 hover:bg-white/10 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all border border-white/10 flex items-center justify-center gap-3 relative z-10 backdrop-blur-sm group">
                              CONHEÇA NOSSA POLÍTICA DE PRIVACIDADE <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                           </button>
                        </div>
                    </div>
                  </div>
                </motion.div>
              ) : activeTab === 'PRIVACY' ? (
                <motion.div 
                  key="privacy-tab"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="space-y-6"
                >
                  <div className="bg-white rounded-[32px] p-8 border border-slate-100 shadow-xl shadow-slate-200/50">
                    <div className="flex items-center gap-3 mb-6">
                      <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                        <ShieldCheck className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="font-black text-slate-900 uppercase tracking-tight">TRANSPARÊNCIA E DADOS (LGPD)</h3>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-0.5">CONTROLE TOTAL SOBRE SUAS INFORMAÇÕES</p>
                      </div>
                    </div>

                    <div className="space-y-6">
                      <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 space-y-4">
                        <div className="flex items-center gap-3 text-indigo-600">
                          <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
                          <p className="text-[11px] font-black uppercase tracking-tight leading-relaxed">
                            CONSENTIMENTO ATIVO EM: {profile?.lgpdConsentAt?.toDate ? profile.lgpdConsentAt.toDate().toLocaleDateString('pt-BR') : 'DATA NÃO REGISTRADA'}
                          </p>
                        </div>
                        <p className="text-xs font-medium text-slate-500 leading-relaxed">
                          Seu consentimento permite que as empresas nas quais você realiza agendamentos visualizem seus dados cadastrais (Nome, CPF, Telefone e e-mail) apenas para fins de prestação de serviços e comunicação sobre seus horários.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-6 border border-slate-100 rounded-2xl space-y-3">
                           <div className="flex items-center gap-2 text-slate-900 font-black text-[10px] uppercase tracking-widest">
                             <Info className="w-4 h-4" /> Finalidade do Uso
                           </div>
                           <p className="text-[11px] font-medium text-slate-400 leading-relaxed uppercase">
                             Os dados são usados exclusivamente para identificar sua reserva e enviar lembretes.
                           </p>
                        </div>
                        <div className="p-6 border border-slate-100 rounded-2xl space-y-3">
                           <div className="flex items-center gap-2 text-slate-900 font-black text-[10px] uppercase tracking-widest">
                             <Lock className="w-4 h-4" /> Armazenamento Seguro
                           </div>
                           <p className="text-[11px] font-medium text-slate-400 leading-relaxed uppercase">
                             Seus dados são criptografados e armazenados em servidores seguros.
                           </p>
                        </div>
                      </div>

                      <div className="pt-6 border-t border-slate-100">
                        <h4 className="text-[10px] font-black text-red-600 uppercase tracking-widest mb-4">ZONA DE EXCLUSÃO</h4>
                        <div className="flex flex-col md:flex-row items-center justify-between gap-4 p-6 bg-red-50 rounded-2xl border border-red-100">
                           <div className="flex-1 space-y-1">
                              <p className="text-[11px] font-black text-red-900 uppercase">SOLICITAR EXCLUSÃO DE CONTA</p>
                              <p className="text-[10px] font-bold text-red-700/60 uppercase leading-relaxed">
                                AO EXCLUIR SUA CONTA, TODOS OS SEUS DADOS PESSOAIS E HISTÓRICO DE AGENDAMENTOS SERÃO REMOVIDOS PERMANENTEMENTE DO SISTEMA.
                              </p>
                           </div>
                           <button 
                            onClick={() => window.confirm('Deseja realmente solicitar a exclusão permanente de seus dados?') && window.alert('Sua solicitação foi encaminhada para análise e será processada em até 15 dias conforme a lei.')}
                            className="flex items-center justify-center gap-2 px-6 py-3 bg-red-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-700 transition-all shadow-lg shadow-red-200 whitespace-nowrap"
                           >
                             <Trash2 className="w-4 h-4" />
                             EXCLUIR TUDO
                           </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ) : (activeTab === 'UPCOMING' ? upcoming : history).map((app) => (
                <motion.div 
                  key={app.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white rounded-[32px] p-6 shadow-lg shadow-slate-200/20 border border-slate-100 flex flex-col md:flex-row items-center justify-between gap-6 group hover:border-indigo-100 transition-all"
                >
                  <div className="flex items-center gap-6 w-full md:w-auto">
                    <div className="flex flex-col items-center justify-center w-20 h-20 bg-slate-50 rounded-[2rem] border border-slate-100 group-hover:bg-indigo-50 group-hover:border-indigo-100 transition-colors shrink-0">
                       <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest group-hover:text-indigo-400">
                        {new Date(app.date + 'T00:00:00').toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '').toUpperCase()}
                       </span>
                       <span className="text-2xl font-black text-slate-900 group-hover:text-indigo-600 leading-tight">
                        {new Date(app.date + 'T00:00:00').getDate()}
                       </span>
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{app.companyName}</span>
                      </div>
                      <h3 className="text-lg font-black text-slate-900 tracking-tight leading-none mb-2">{app.serviceName}</h3>
                      <div className="flex flex-wrap items-center gap-4">
                        <div className="flex items-center gap-2 text-slate-500 font-bold text-[10px] uppercase">
                          <Clock className="w-3.5 h-3.5 text-indigo-500" />
                          {app.startTime}h
                        </div>
                        <div className="flex items-center gap-2 text-slate-500 font-bold text-[10px] uppercase">
                          <User className="w-3.5 h-3.5 text-indigo-500" />
                          {app.employeeName}
                        </div>
                        {activeTab === 'UPCOMING' && (
                          <button 
                            onClick={() => {
                              const msg = encodeURIComponent(`Olá, sou o cliente ${profile?.displayName} e gostaria de confirmar meu agendamento de ${app.serviceName} no dia ${new Date(app.date + 'T00:00:00').toLocaleDateString('pt-BR')} às ${app.startTime}h.`);
                              window.open(`https://wa.me/55${app.companyPhone || ''}?text=${msg}`, '_blank');
                            }}
                            className="flex items-center gap-2 text-green-600 font-black text-[9px] uppercase tracking-widest hover:bg-green-50 px-3 py-1.5 rounded-lg transition-colors border border-green-100"
                          >
                             <MessageSquare className="w-3 h-3" /> WHATSAPP
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 w-full md:w-auto pt-4 md:pt-0 border-t md:border-t-0 border-slate-50">
                    {activeTab === 'UPCOMING' ? (
                      <div className="flex items-center gap-2 w-full md:w-auto">
                        <button 
                          onClick={() => {
                            const qrData = `BOOKING:${app.id}|CLIENT:${profile?.uid}`;
                            window.alert(`QR CODE DE CHECK-IN:\n${qrData}\n\nApresente este código na chegada à ${app.companyName}.`);
                          }}
                          className="p-3 bg-indigo-50 text-indigo-600 hover:bg-indigo-600 hover:text-white rounded-xl transition-all"
                          title="QR Code Check-in"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => handleCancel(app.id)}
                          className="flex-1 md:flex-none flex items-center justify-center gap-2 px-5 py-3 bg-red-50 text-red-600 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-red-600 hover:text-white transition-all"
                        >
                          <XCircle className="w-4 h-4" />
                          CANCELAR
                        </button>
                        <button 
                          onClick={() => window.alert('Funcionalidade de reagendamento em breve!')}
                          className="flex-1 md:flex-none flex items-center justify-center gap-2 px-5 py-3 bg-slate-900 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-black transition-all shadow-xl shadow-slate-200"
                        >
                          <RefreshCcw className="w-4 h-4" />
                          REAGENDAR
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        {app.status === 'COMPLETED' && (
                          <button 
                            onClick={() => {
                              const printContent = `
                                AGENDAMENTO CONCLUÍDO
                                ---------------------
                                Empresa: ${app.companyName}
                                Serviço: ${app.serviceName}
                                Data: ${new Date(app.date + 'T00:00:00').toLocaleDateString('pt-BR')}
                                Horário: ${app.startTime}
                                Profissional: ${app.employeeName}
                                Status: CONCLUÍDO
                              `;
                              const win = window.open('', '', 'width=600,height=600');
                              if (win?.document?.body) {
                                const pre = win.document.createElement('pre');
                                pre.style.fontFamily = 'monospace';
                                pre.style.padding = '20px';
                                pre.textContent = printContent;
                                win.document.body.appendChild(pre);
                                win.print();
                              }
                            }}
                            className="p-3 bg-slate-100 hover:bg-indigo-600 hover:text-white text-slate-500 rounded-xl transition-all"
                            title="Imprimir Comprovante"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                        )}
                        <div className={cn(
                          "px-4 py-2 rounded-2xl flex items-center gap-2 text-[10px] font-black uppercase tracking-widest border",
                          app.status === 'COMPLETED' ? "bg-green-50 text-green-600 border-green-100" :
                          app.status === 'CANCELLED' ? "bg-red-50 text-red-600 border-red-100" :
                          "bg-slate-50 text-slate-400 border-slate-100"
                        )}>
                          {app.status === 'COMPLETED' && <CheckCircle2 className="w-4 h-4" />}
                          {app.status === 'CANCELLED' && <XCircle className="w-4 h-4" />}
                          {app.status}
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {((activeTab === 'UPCOMING' ? upcoming : history).length === 0) && (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-24 h-24 bg-white rounded-[2.5rem] flex items-center justify-center mb-6 shadow-xl shadow-slate-200 border border-slate-100">
                  <Calendar className="w-10 h-10 text-slate-200" />
                </div>
                <h3 className="text-xl font-black text-slate-400 uppercase tracking-tight">Nenhum registro encontrado</h3>
                <p className="text-xs font-bold text-slate-300 uppercase tracking-widest mt-2 max-w-xs leading-relaxed">
                  {activeTab === 'UPCOMING' ? 'Você não possui agendamentos marcados para os próximos dias.' : 'Seu histórico ainda está vazio.'}
                </p>
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="fixed bottom-0 inset-x-0 p-4 max-w-lg mx-auto md:hidden">
         <div className="bg-slate-900 text-white rounded-3xl p-4 flex items-center justify-around shadow-2xl">
            <button className="flex flex-col items-center gap-1 text-indigo-400">
               <Calendar className="w-6 h-6" />
               <span className="text-[8px] font-black uppercase tracking-widest">AGENDA</span>
            </button>
            <button className="flex flex-col items-center gap-1 text-slate-500 grayscale opacity-50">
               <Briefcase className="w-6 h-6" />
               <span className="text-[8px] font-black uppercase tracking-widest">EMPRESAS</span>
            </button>
            <button className="flex flex-col items-center gap-1 text-slate-500 grayscale opacity-50">
               <User className="w-6 h-6" />
               <span className="text-[8px] font-black uppercase tracking-widest">PERFIL</span>
            </button>
         </div>
      </footer>
    </div>
  );
}
