import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { collection, query, where, onSnapshot, addDoc, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { db, getStorageInstance } from '../../lib/firebase';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { Gender } from '../../types';
import { Plus, User, Trash2, Edit2, X, Phone, UserCheck, UserMinus, Users, Heart, Upload, Loader2, Camera } from 'lucide-react';
import { cn } from '../../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

const DEFAULT_WORKING_HOURS: Record<string, { active: boolean; start: string; end: string; breaks: { start: string; end: string }[] }> =
  ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].reduce((acc, day) => {
    acc[day] = { active: false, start: '09:00', end: '18:00', breaks: [] };
    return acc;
  }, {} as Record<string, { active: boolean; start: string; end: string; breaks: { start: string; end: string }[] }>);

export default function CompanyEmployees() {
  const { profile } = useAuth();
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<any>(null);
  const [uploading, setUploading] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    specialty: '',
    phone: '',
    photo: '',
    gender: Gender.NOT_INFORMED
  });

  useEffect(() => {
    let unsubscribe: () => void;
    if (!profile?.companyId) return;

    setLoading(true);
    const q = query(
      collection(db, 'employees'), 
      where('companyId', '==', profile.companyId)
    );

    unsubscribe = onSnapshot(q, (snapshot) => {
      setEmployees(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    }, (err) => {
      console.error('Error in employees snapshot:', err);
      setLoading(false);
    });

    return () => unsubscribe && unsubscribe();
  }, [profile]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile?.companyId) return;

    // Validate size (2MB)
    if (file.size > 2 * 1024 * 1024) {
      alert('Arquivo muito grande. Limite de 2MB.');
      return;
    }

    setUploading(0);

    try {
      const storage = getStorageInstance();
      const fileName = `employee_${Date.now()}_${file.name}`;
      const storageRef = ref(storage, `companies/${profile.companyId}/employees/${fileName}`);
      
      const uploadTask = uploadBytesResumable(storageRef, file);

      uploadTask.on('state_changed', 
        (snapshot) => {
          const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
          setUploading(progress);
        },
        (error) => {
          console.error('Upload error:', error);
          alert('Erro ao fazer upload da foto. Verifique as permissões do Firebase Storage.');
          setUploading(null);
        },
        async () => {
          try {
            const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
            setFormData(prev => ({ ...prev, photo: downloadURL }));
          } catch (err) {
            console.error('Error getting download URL:', err);
            alert('Erro ao obter link da imagem.');
          } finally {
            setUploading(null);
          }
        }
      );
    } catch (err) {
      console.error(err);
      setUploading(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.companyId) return;

    const data = {
      ...formData,
      name: formData.name.toUpperCase().trim(),
      specialty: formData.specialty.toUpperCase().trim(),
      companyId: profile.companyId,
      active: true,
      workingHours: editingEmployee?.workingHours || DEFAULT_WORKING_HOURS,
      updatedAt: new Date()
    };

    try {
      if (editingEmployee) {
        await updateDoc(doc(db, 'employees', editingEmployee.id), data);
      } else {
        await addDoc(collection(db, 'employees'), { ...data, createdAt: new Date() });
      }
      setIsModalOpen(false);
      setEditingEmployee(null);
      setFormData({ name: '', specialty: '', phone: '', photo: '', gender: Gender.NOT_INFORMED });
    } catch (err) {
      console.error('Error saving employee:', err);
      alert('Erro ao salvar profissional.');
    }
  };

  const toggleActive = async (employee: any) => {
     const newStatus = !employee.active;
     await updateDoc(doc(db, 'employees', employee.id), { active: newStatus });
     setEmployees(prev => prev.map(e => e.id === employee.id ? { ...e, active: newStatus } : e));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-gray-900 tracking-tight">Equipe</h1>
          <p className="text-gray-500 font-medium">Gerencie os profissionais da sua empresa.</p>
        </div>
        <button 
          onClick={() => { setEditingEmployee(null); setFormData({ name: '', specialty: '', phone: '', photo: '', gender: Gender.NOT_INFORMED }); setIsModalOpen(true); }}
          className="h-12 px-6 bg-primary text-white rounded-xl font-bold flex items-center gap-2 hover:bg-primary-dark transition-all transform hover:scale-[1.02] shadow-lg shadow-primary/20"
        >
          <Plus className="w-5 h-5" />
          Novo Profissional
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {loading ? (
          [1, 2, 3, 4, 5].map(i => (
            <div key={i} className="h-48 bg-slate-50 animate-pulse rounded-xl border border-slate-100" />
          ))
        ) : employees.map((employee) => (
          <motion.div 
            key={employee.id}
            layout
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className={cn(
              "grow-0 bg-white p-4 rounded-xl border border-slate-200 shadow-sm relative group transition-all",
              !employee.active && "opacity-60 bg-slate-50 grayscale"
            )}
          >
            <div className="flex justify-between items-start mb-4">
              <div className="w-12 h-12 rounded-lg bg-slate-100 flex items-center justify-center overflow-hidden border border-slate-100 group-hover:border-indigo-200 transition-colors">
                {employee.photo ? (
                  <img src={employee.photo} alt={employee.name} className="w-full h-full object-cover" />
                ) : (
                  <User className="w-6 h-6 text-slate-300" />
                )}
              </div>
              <div className="flex gap-1">
                <button 
                  onClick={() => toggleActive(employee)}
                  className={cn(
                    "p-1.5 rounded-lg transition-colors border border-transparent",
                    employee.active ? "text-slate-400 hover:text-orange-600 hover:bg-orange-50 hover:border-orange-100" : "text-emerald-600 hover:bg-emerald-50 hover:border-emerald-100"
                  )}
                  title={employee.active ? "Desativar" : "Ativar"}
                >
                  {employee.active ? <UserMinus className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                </button>
                <button 
                  onClick={() => { setEditingEmployee(employee); setFormData({ name: employee.name, specialty: employee.specialty || '', phone: employee.phone || '', photo: employee.photo || '', gender: employee.gender || Gender.NOT_INFORMED }); setIsModalOpen(true); }}
                  className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 border border-transparent hover:border-indigo-100 rounded-lg transition-colors"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <h3 className="text-xs font-black text-slate-900 truncate uppercase tracking-tight">{employee.name}</h3>
              <p className="text-[10px] font-black text-indigo-600 uppercase tracking-widest">{employee.specialty || 'PROFISSIONAL'}</p>
            </div>
            
            {employee.phone && (
              <div className="mt-3 pt-3 border-t border-slate-50 flex items-center gap-2 text-slate-400 text-[10px] font-black uppercase tracking-wider">
                <Phone className="w-2.5 h-2.5" />
                <span>{employee.phone}</span>
              </div>
            )}

            {!employee.active && (
              <div className="absolute -top-1.5 -right-1.5 px-2 py-0.5 bg-rose-600 text-white text-[9px] font-black rounded uppercase tracking-widest shadow-sm">
                Inativo
              </div>
            )}
          </motion.div>
        ))}

        {employees.length === 0 && !loading && (
          <div className="col-span-full py-20 text-center flex flex-col items-center border-2 border-dashed border-gray-100 rounded-4xl">
             <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                <Users className="w-10 h-10 text-gray-200" />
             </div>
             <p className="text-gray-400 font-bold mb-2">Sua equipe está vazia.</p>
             <button 
               onClick={() => setIsModalOpen(true)}
               className="text-primary font-bold hover:underline"
             >
               Adicione seu primeiro profissional
             </button>
          </div>
        )}
      </div>

       {/* Modal */}
       <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
              onClick={() => setIsModalOpen(false)}
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white w-full max-w-lg rounded-4xl shadow-2xl relative z-10 overflow-hidden"
            >
              <div className="p-8 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                <h2 className="text-2xl font-black text-gray-900 tracking-tight">
                  {editingEmployee ? 'Editar Profissional' : 'Novo Profissional'}
                </h2>
                <button 
                  onClick={() => setIsModalOpen(false)}
                  className="p-2 hover:bg-gray-100 rounded-full text-gray-400"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
              
              <form onSubmit={handleSubmit} className="p-8 space-y-6">
                <div className="flex flex-col items-center gap-4 py-4">
                  <div className="relative group">
                    <input 
                      type="file" 
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      disabled={uploading !== null}
                    />
                    <div className={cn(
                      "w-24 h-24 rounded-3xl bg-gray-50 border-2 border-dashed flex flex-col items-center justify-center overflow-hidden transition-all",
                      uploading !== null ? "border-primary bg-primary/5" : "border-gray-100 group-hover:border-primary/30 group-hover:bg-gray-100/50"
                    )}>
                      {uploading !== null ? (
                        <div className="flex flex-col items-center gap-1">
                          <Loader2 className="w-6 h-6 text-primary animate-spin" />
                          <span className="text-[10px] font-black text-primary">{Math.round(uploading)}%</span>
                        </div>
                      ) : formData.photo ? (
                        <div className="w-full h-full relative group/img">
                          <img src={formData.photo} alt="Preview" className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
                            <Upload className="w-6 h-6 text-white" />
                          </div>
                        </div>
                      ) : (
                        <>
                          <Camera className="w-8 h-8 text-gray-300 mb-1" />
                          <p className="text-[9px] font-bold text-gray-400 uppercase tracking-tighter">Adicionar Foto</p>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Nome Completo</label>
                  <input 
                    type="text" 
                    required
                    className="w-full h-12 px-4 bg-gray-50 border border-gray-100 rounded-xl focus:ring-2 focus:ring-primary/20 outline-none font-medium"
                    placeholder="Ex: João Silva"
                    value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Gênero / Pronome (Para mensagens automáticas)</label>
                  <select 
                    className="w-full h-12 px-4 bg-gray-50 border border-gray-100 rounded-xl focus:ring-2 focus:ring-primary/20 outline-none font-medium"
                    value={formData.gender}
                    onChange={(e) => setFormData({...formData, gender: e.target.value as Gender})}
                  >
                    <option value={Gender.NOT_INFORMED}>Prefiro não informar</option>
                    <option value={Gender.MALE}>Masculino (O Profissional)</option>
                    <option value={Gender.FEMALE}>Feminino (A Profissional)</option>
                    <option value={Gender.NON_BINARY}>Não-binário / Neutro</option>
                    <option value={Gender.OTHER}>Outro</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Especialidade / Função</label>
                  <input 
                    type="text" 
                    className="w-full h-12 px-4 bg-gray-50 border border-gray-100 rounded-xl focus:ring-2 focus:ring-primary/20 outline-none font-medium"
                    placeholder="Ex: Especialista, Consultor, etc."
                    value={formData.specialty}
                    onChange={(e) => setFormData({...formData, specialty: e.target.value})}
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Telefone / WhatsApp</label>
                  <input 
                    type="tel" 
                    className="w-full h-12 px-4 bg-gray-50 border border-gray-100 rounded-xl focus:ring-2 focus:ring-primary/20 outline-none font-medium"
                    placeholder="(00) 00000-0000"
                    value={formData.phone}
                    onChange={(e) => setFormData({...formData, phone: e.target.value})}
                  />
                </div>


                <button 
                  type="submit"
                  className="w-full h-14 bg-primary text-white rounded-2xl font-bold text-lg hover:bg-primary-dark transition-all transform hover:scale-[1.01] active:scale-[0.99] shadow-xl shadow-primary/20"
                >
                  {editingEmployee ? 'Salvar Alterações' : 'Cadastrar Profissional'}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
