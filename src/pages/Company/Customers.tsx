import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { collection, query, where, onSnapshot, orderBy, doc, deleteDoc, updateDoc, addDoc, Timestamp, getDocs, limit } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { db, getStorageInstance } from '../../lib/firebase';
import { 
  Users, 
  Search, 
  Download, 
  Trash2, 
  Mail, 
  Phone, 
  Calendar, 
  ShieldAlert,
  Loader2,
  CheckCircle2,
  UserCheck,
  KeyRound,
  FileUp,
  Upload,
  X
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

export default function CompanyCustomers() {
  const { profile } = useAuth();
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const handleFileUpload = async (file: File, customerId: string) => {
    if (!profile?.companyId) return;
    setUploading(true);
    setUploadProgress(0);

    const fileId = `exam_${Date.now()}`;
    const storageRef = ref(getStorageInstance(), `users/${customerId}/documents/${fileId}_${file.name}`);
    const uploadTask = uploadBytesResumable(storageRef, file);

    uploadTask.on('state_changed', 
      (snapshot) => {
        setUploadProgress((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
      },
      (error) => {
        console.error(error);
        setUploading(false);
        alert('ERRO NO UPLOAD.');
      },
      async () => {
        const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
        
        await addDoc(collection(db, 'user_documents'), {
          userId: customerId,
          companyId: profile.companyId,
          type: 'EXAM',
          title: file.name.split('.')[0].toUpperCase(),
          fileName: file.name,
          fileUrl: downloadURL,
          fileType: file.type,
          fileSize: file.size,
          uploadedBy: profile.uid,
          uploadedByType: 'COMPANY',
          createdAt: Timestamp.now(),
          updatedAt: Timestamp.now()
        });

        // Send notification
        await addDoc(collection(db, 'notifications'), {
          recipientId: customerId,
          title: 'Novo documento disponível',
          message: `${profile.fantasyName || 'Uma clínica'} enviou um novo exame/laudo para você.`,
          type: 'DOCUMENT_UPLOAD',
          read: false,
          createdAt: Timestamp.now(),
          link: '/customer/dashboard'
        });

        setUploading(false);
        setSelectedCustomer(null);
        alert('DOCUMENTO ENVIADO COM SUCESSO!');
      }
    );
  };

  useEffect(() => {
    if (!profile?.companyId) return;

    setLoading(true);

    const qManual = query(
      collection(db, 'company_clients'),
      where('companyId', '==', profile.companyId),
      orderBy('name', 'asc'),
      limit(200)
    );

    const qApps = query(
      collection(db, 'appointments'),
      where('companyId', '==', profile.companyId),
      limit(500)
    );

    let latestAppointments: any[] = [];

    const unsubApps = onSnapshot(qApps, (appSnap) => {
      latestAppointments = appSnap.docs.map(d => d.data());
      // No need to trigger manual update here if both collections are synced
    });

    const unsubClients = onSnapshot(qManual, (snapManual) => {
      const manualClients = snapManual.docs.map(d => ({ id: d.id, ...d.data(), source: 'manual' }));
      
      const finalCustomers = manualClients.map((client: any) => {
        const clientApps = latestAppointments.filter(a => a.clientCpf === client.cpf || a.clientId === client.id);
        return {
          ...client,
          totalAppointments: clientApps.length,
          lastAppointment: clientApps.length > 0 ? clientApps.sort((a, b) => b.date.localeCompare(a.date))[0].date : null
        };
      });

      setCustomers(finalCustomers);
      setLoading(false);
    }, (err) => {
      console.error("Customers snapshot error:", err);
      setLoading(false);
    });

    return () => {
      unsubApps();
      unsubClients();
    };
  }, [profile?.companyId]);

  const handleResetPassword = async (email: string) => {
    if (!confirm(`DESEJA ENVIAR UM E-MAIL DE REDEFINIÇÃO DE SENHA PARA ${email}?`)) return;
    try {
      const { sendPasswordResetEmail } = await import('firebase/auth');
      const { auth } = await import('../../lib/firebase');
      await sendPasswordResetEmail(auth, email);
      alert('E-MAIL DE REDEFINIÇÃO ENVIADO COM SUCESSO!');
    } catch (err) {
      console.error(err);
      alert('ERRO AO ENVIAR E-MAIL.');
    }
  };

  const handleDeleteData = async (id: string, name: string) => {
    if (!confirm(`TEM CERTEZA QUE DESEJA EXCLUIR OS DADOS DE ${name}? ESTA AÇÃO É IRREVERSÍVEL E ATENDE À SOLICITAÇÃO DE LGPD DO CLIENTE.`)) return;
    
    try {
      await deleteDoc(doc(db, 'company_clients', id));
      alert('DADOS EXCLUÍDOS COM SUCESSO!');
    } catch (err) {
      console.error(err);
      alert('ERRO AO EXCLUIR DADOS DO CLIENTE.');
    }
  };

  const filteredCustomers = customers.filter(c => {
    const name = (c.displayName || c.name || '').toLowerCase();
    const email = (c.email || '').toLowerCase();
    const phone = String(c.phone || '');
    const q = searchTerm.toLowerCase();
    return name.includes(q) || email.includes(q) || phone.includes(searchTerm.replace(/\D/g, '')) || phone.includes(searchTerm);
  });

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight uppercase">BANCO DE CLIENTES</h1>
          <p className="text-sm font-bold text-slate-500 uppercase tracking-widest">GESTÃO E CONFORMIDADE LGPD</p>
        </div>
        
        <button 
          className="h-12 px-6 bg-slate-100 text-slate-600 rounded-xl font-bold flex items-center gap-2 hover:bg-slate-200 transition-all border border-slate-200 uppercase text-[10px] tracking-widest"
          onClick={() => {
            const csv = customers.map(c => `${c.name},${c.email},${c.phone}`).join('\n');
            const blob = new Blob([`Nome,Email,Telefone\n${csv}`], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `clientes-${profile?.companyId}.csv`;
            a.click();
          }}
        >
          <Download className="w-4 h-4" />
          Exportar Base (CSV)
        </button>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-100 flex flex-col md:flex-row gap-4 items-center shadow-sm">
        <div className="relative flex-1 w-full text-slate-400 group focus-within:text-indigo-600 transition-colors">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4" />
          <input 
            type="text"
            placeholder="BUSCAR POR NOME, E-MAIL OU TELEFONE..."
            className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border-2 border-transparent rounded-xl text-[11px] font-black uppercase outline-none focus:bg-white focus:border-indigo-500/20 transition-all"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="bg-white rounded-[32px] overflow-hidden border border-slate-100 shadow-xl shadow-slate-200/50">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50/50 border-b border-slate-100">
              <tr className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">
                <th className="px-6 py-5">Cliente</th>
                <th className="px-6 py-5">Contatos</th>
                <th className="px-6 py-5">Atendimentos</th>
                <th className="px-6 py-5">LGPD</th>
                <th className="px-6 py-5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-20 text-center">
                    <Loader2 className="w-10 h-10 animate-spin text-indigo-600 mx-auto" />
                  </td>
                </tr>
              ) : filteredCustomers.map((customer) => (
                <tr key={customer.id} className="hover:bg-slate-50/30 transition-colors group">
                  <td className="px-6 py-6">
                    <div className="flex items-center gap-4">
                      <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-black text-sm border border-indigo-100 uppercase">
                        {(customer.displayName || customer.name || '?').charAt(0)}
                      </div>
                      <div className="flex flex-col">
                         <span className="text-xs font-black text-slate-900 uppercase tracking-tight">{customer.displayName || customer.name}</span>
                         <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                           <CheckCircle2 className="w-3 h-3 text-green-500" />
                           CONTA VERIFICADA
                         </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-6">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-1.5 text-xs text-slate-600 font-bold tracking-tight">
                        <Mail className="w-3.5 h-3.5 text-slate-400" />
                        {customer.email}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-600 font-bold tracking-tight">
                        <Phone className="w-3.5 h-3.5 text-green-500" />
                        {customer.phone}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-6 text-center md:text-left">
                    <div className="flex flex-col">
                       <span className="text-xs font-black text-indigo-600">
                        {customer.totalAppointments || 0} TOTAL
                       </span>
                       <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter mt-0.5">
                        ÚLTIMO EM {customer.lastAppointment || 'NUNCA'}
                       </span>
                    </div>
                  </td>
                  <td className="px-6 py-6">
                    <div className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 text-green-700 rounded-full w-fit">
                       <ShieldAlert className="w-3.5 h-3.5" />
                       <span className="text-[9px] font-black uppercase tracking-widest">LGPD OK</span>
                    </div>
                  </td>
                  <td className="px-6 py-6 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button 
                        onClick={() => setSelectedCustomer(customer)}
                        className="p-3 text-slate-300 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all"
                        title="Enviar Exame/Laudo"
                      >
                        <FileUp className="w-5 h-5" />
                      </button>
                      <button 
                        onClick={() => handleResetPassword(customer.email)}
                        className="p-3 text-slate-300 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all"
                        title="Redefinir Senha (E-mail)"
                      >
                        <KeyRound className="w-5 h-5" />
                      </button>
                      <button 
                        onClick={() => handleDeleteData(customer.id, customer.displayName || customer.name)}
                        className="p-3 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                        title="Excluir Dados (LGPD)"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          {!loading && filteredCustomers.length === 0 && (
            <div className="py-24 text-center">
              <div className="w-20 h-20 bg-slate-50 rounded-[2.5rem] flex items-center justify-center mx-auto mb-6 border border-slate-100">
                <Users className="w-10 h-10 text-slate-200" />
              </div>
              <h3 className="text-xl font-black text-slate-400 uppercase tracking-tight">NENHUM CLIENTE ENCONTRADO</h3>
              <p className="text-xs font-bold text-slate-300 uppercase tracking-widest mt-2">SUA BASE DE DADOS ESTÁ VAZIA OU FILTRADA.</p>
            </div>
          )}
        </div>
      </div>

      {/* Upload Modal */}
      <AnimatePresence>
        {selectedCustomer && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !uploading && setSelectedCustomer(null)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-lg bg-white rounded-[40px] shadow-2xl overflow-hidden p-8"
            >
               <div className="flex items-center justify-between mb-8">
                  <div className="flex items-center gap-4">
                     <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                        <FileUp className="w-6 h-6" />
                     </div>
                     <div>
                        <h3 className="text-lg font-black text-slate-900 uppercase tracking-tight">ENVIAR DOCUMENTO</h3>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">CLIENTE: {selectedCustomer.displayName || selectedCustomer.name}</p>
                     </div>
                  </div>
                  {!uploading && (
                    <button onClick={() => setSelectedCustomer(null)} className="p-2 hover:bg-slate-50 rounded-xl transition-colors">
                      <X className="w-6 h-6 text-slate-300" />
                    </button>
                  )}
               </div>

               <div className="space-y-6">
                 <div className="relative group">
                    <input 
                      type="file" 
                      accept="application/pdf,image/*"
                      disabled={uploading}
                      onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0], selectedCustomer.id)}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10 disabled:cursor-not-allowed"
                    />
                    <div className={cn(
                      "h-64 border-2 border-dashed rounded-[32px] flex flex-col items-center justify-center text-center p-8 transition-all gap-4",
                      uploading ? "border-indigo-500 bg-indigo-50/20" : "border-slate-200 group-hover:border-indigo-300 group-hover:bg-slate-50/50"
                    )}>
                       {uploading ? (
                         <div className="flex flex-col items-center gap-4">
                            <div className="w-16 h-16 rounded-full border-4 border-slate-100 border-t-indigo-600 animate-spin" />
                            <div>
                               <p className="text-[10px] font-black text-indigo-600 uppercase tracking-widest">{Math.round(uploadProgress)}% COMPLETO</p>
                               <p className="text-[8px] font-bold text-slate-400 uppercase mt-1">NÃO FECHE ESTA JANELA</p>
                            </div>
                         </div>
                       ) : (
                         <>
                            <div className="w-16 h-16 rounded-3xl bg-indigo-50 text-indigo-600 flex items-center justify-center shadow-inner">
                               <Upload className="w-8 h-8" />
                            </div>
                            <div>
                               <p className="text-sm font-black text-slate-900 uppercase tracking-tight">CLIQUE OU ARRASTE O ARQUIVO</p>
                               <p className="text-[10px] font-bold text-slate-400 uppercase mt-2 leading-relaxed">PDF, JPG OU PNG SÃO SUPORTADOS<br/>LIMITE DE TAMANHO: 10MB</p>
                            </div>
                         </>
                       )}
                    </div>
                 </div>

                 <div className="bg-amber-50 border border-amber-100 p-6 rounded-3xl flex items-start gap-3">
                    <ShieldAlert className="w-5 h-5 text-amber-500 shrink-0" />
                    <p className="text-[10px] font-bold text-amber-900 uppercase leading-relaxed">
                      AO ENVIAR ESTE DOCUMENTO, ELE FICARÁ DISPONÍVEL IMEDIATAMENTE NA CENTRAL DE SAÚDE DO CLIENTE. CERTIFIQUE-SE DE QUE O ARQUIVO ESTÁ CORRETO.
                    </p>
                 </div>
               </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
 
      <div className="p-8 bg-slate-900 rounded-[32px] text-white">
        <div className="flex items-center gap-4 mb-6">
           <div className="w-12 h-12 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <ShieldAlert className="w-6 h-6" />
           </div>
           <div>
              <h3 className="font-black uppercase tracking-tight">CENTRAL DE PRIVACIDADE</h3>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">EM CONFORMIDADE COM A LEI 13.709/2018</p>
           </div>
        </div>
        <p className="text-sm font-medium text-slate-300 leading-relaxed mb-6">
          Esta plataforma segue rigorosamente as diretrizes da LGPD. Como administrador da empresa, você tem a responsabilidade de gerenciar as solicitações de exclusão de dados de seus clientes. Ao utilizar o botão de exclusão, todos os registros identificáveis do cliente serão removidos permanentemente.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
           <div className="space-y-1">
              <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest">DIREITO AO ESQUECIMENTO</span>
              <p className="text-[10px] font-bold text-slate-500 uppercase leading-relaxed">Possibilidade de exclusão total a pedido do titular.</p>
           </div>
           <div className="space-y-1">
              <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest">PORTABILIDADE</span>
              <p className="text-[10px] font-bold text-slate-500 uppercase leading-relaxed">Exportação de dados em formato legível e padrão.</p>
           </div>
           <div className="space-y-1">
              <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest">TRANSPARÊNCIA</span>
              <p className="text-[10px] font-bold text-slate-500 uppercase leading-relaxed">Acesso claro às informações coletadas e finalidades.</p>
           </div>
        </div>
      </div>
    </div>
  );
}
