import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  Timestamp, 
  orderBy,
  limit,
  getDocs
} from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { db, getStorageInstance } from '../../lib/firebase';
import { 
  Search, 
  Upload, 
  FileText, 
  User, 
  CheckCircle2, 
  AlertCircle,
  File,
  Calendar,
  Eye,
  Download,
  Trash2,
  Loader2,
  X,
  CreditCard,
  Plus
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

const DOCUMENT_TYPES = [
  { value: 'EXAME', label: 'Exame' },
  { value: 'RECIBO', label: 'Recibo' },
  { value: 'NOTA_FISCAL', label: 'Nota Fiscal' },
  { value: 'LAUDO', label: 'Laudo' },
  { value: 'RECEITA', label: 'Receita' },
  { value: 'CONTRATO', label: 'Contrato' },
  { value: 'OUTRO', label: 'Outro' },
];

export default function CompanyDocuments() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [foundClients, setFoundClients] = useState<any[]>([]);
  const [selectedClient, setSelectedClient] = useState<any>(null);
  const [documents, setDocuments] = useState<any[]>([]);
  
  const [formData, setFormData] = useState({
    type: 'EXAME',
    description: '',
    file: null as File | null
  });

  useEffect(() => {
    let unsubscribe: () => void;
    if (profile?.companyId) {
      const q = query(
        collection(db, 'user_documents'),
        where('companyId', '==', profile.companyId),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
      unsubscribe = onSnapshot(q, (snapshot) => {
        setDocuments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      }, (err) => {
        console.error('Documents snapshot error:', err);
      });
    }
    return () => unsubscribe && unsubscribe();
  }, [profile?.companyId]);

  const handleSearchClients = async (term: string) => {
    setSearchTerm(term);
    if (term.length < 3) {
      setFoundClients([]);
      return;
    }

    try {
      const normalizedTerm = term.toUpperCase().trim();
      const isCPF = /^\d+$/.test(term.replace(/\D/g, ''));
      
      let manual: any[] = [];
      let global: any[] = [];

      if (isCPF) {
        // Search by CPF
        const cpfOnly = term.replace(/\D/g, '');
        const qManual = query(
          collection(db, 'company_clients'),
          where('companyId', '==', profile?.companyId || ''),
          where('cpf', '==', cpfOnly)
        );
        const snapManual = await getDocs(qManual);
        manual = snapManual.docs.map(d => ({ 
          id: d.id, 
          ...(d.data() as any),
          source: 'manual', 
          name: d.data().name 
        }));
      } else {
        // Search by name prefix (range query)
        const qManual = query(
          collection(db, 'company_clients'),
          where('companyId', '==', profile?.companyId || ''),
          where('name', '>=', normalizedTerm),
          where('name', '<=', normalizedTerm + '\uf8ff'),
          limit(10)
        );

        const qGlobal = query(
          collection(db, 'users'),
          where('role', '==', 'CUSTOMER'),
          where('displayName', '>=', normalizedTerm),
          where('displayName', '<=', normalizedTerm + '\uf8ff'),
          limit(10)
        );

        const [snapManual, snapGlobal] = await Promise.all([
          getDocs(qManual),
          getDocs(qGlobal)
        ]);

        manual = snapManual.docs.map(d => ({ 
          id: d.id, 
          ...(d.data() as any),
          source: 'manual', 
          name: d.data().name 
        }));
        global = snapGlobal.docs.map(d => ({ 
          id: d.id, 
          ...(d.data() as any),
          source: 'global', 
          name: d.data().displayName 
        }));
      }

      // Deduplicate by CPF
      const combined = [...manual, ...global];
      const unique = combined.filter((v, i, a) => a.findIndex(t => t.cpf === v.cpf) === i);
      setFoundClients(unique);
    } catch (err) {
      console.error('Search error:', err);
      setFoundClients([]);
    }
  };

  const handleUpload = async () => {
    if (!selectedClient || !formData.file || !formData.description) {
      alert('Preencha todos os campos obrigatórios.');
      return;
    }

    setUploading(true);
    setUploadProgress(0);

    try {
      const storage = getStorageInstance();
      const fileName = `${Date.now()}_${formData.file.name}`;
      const filePath = `documents/${profile?.companyId}/${selectedClient.cpf}/${fileName}`;
      const fileRef = ref(storage, filePath);
      
      const uploadTask = uploadBytesResumable(fileRef, formData.file);

      uploadTask.on('state_changed', 
        (snapshot) => {
          const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
          setUploadProgress(progress);
        }, 
        (error) => {
          console.error('Upload error:', error);
          setUploading(false);
          alert('Erro ao fazer upload do arquivo. Verifique o limite de 10MB e sua conexão.');
        }, 
        async () => {
          try {
            const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
            
            const docData: Record<string, unknown> = {
              companyId: profile?.companyId,
              companyName: profile?.displayName || profile?.email,
              recipientId: selectedClient.source === 'global' ? selectedClient.id : null,
              clientCpf: selectedClient.cpf || null,
              clientName: selectedClient.name,
              type: formData.type,
              title: formData.description,
              description: formData.description,
              fileName: formData.file?.name,
              fileUrl: downloadUrl,
              filePath,
              uploadedBy: profile?.uid,
              uploadedByType: 'COMPANY',
              status: 'SENT',
              createdAt: Timestamp.now(),
              sentBy: profile?.displayName || profile?.email,
            };
            if (selectedClient.source === 'global') {
              docData.userId = selectedClient.id;
            }

            await addDoc(collection(db, 'user_documents'), docData);

            // Add notification for the client
            await addDoc(collection(db, 'notifications'), {
              recipientId: selectedClient.source === 'global' ? selectedClient.id : null,
              clientCpf: selectedClient.cpf,
              title: 'Novo Documento Recebido',
              message: `A empresa ${profile?.displayName || 'Prestador'} enviou um novo documento: ${formData.type} - ${formData.description}.`,
              type: 'DOCUMENT_UPLOAD',
              read: false,
              createdAt: Timestamp.now(),
              companyId: profile?.companyId,
              companyName: profile?.fantasyName || 'Empresa'
            });

            setUploading(false);
            setFormData({ type: 'EXAME', description: '', file: null });
            setSelectedClient(null);
            setSearchTerm('');
            alert('Documento enviado com sucesso!');
          } catch (err) {
            console.error('Error completing document upload:', err);
            alert('Erro ao finalizar o envio do documento.');
            setUploading(false);
          }
        }
      );
    } catch (err) {
      console.error('Submit error:', err);
      setUploading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-20">
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
          <Upload className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">Gestão de Documentos</h1>
          <p className="text-sm font-medium text-gray-400 uppercase tracking-widest">Envie exames, laudos e receitas para seus clientes.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Envio de Documento */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white p-8 rounded-[32px] border border-gray-100 shadow-xl shadow-slate-200/50">
            <h2 className="text-lg font-black text-gray-900 mb-6 flex items-center gap-2">
              <Plus className="w-5 h-5 text-indigo-500" />
              Novo Envio
            </h2>

            <div className="space-y-6">
              {/* Seleção de Cliente */}
              <div className="space-y-2 relative">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Localizar Cliente *</label>
                {!selectedClient ? (
                  <div className="relative group">
                    <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-indigo-500 transition-colors" />
                    <input 
                      type="text"
                      placeholder="Nome ou CPF..."
                      className="w-full pl-12 pr-4 py-4 bg-gray-50 border-2 border-transparent rounded-2xl text-sm font-bold placeholder:text-gray-300 focus:bg-white focus:border-indigo-100 outline-none transition-all"
                      value={searchTerm}
                      onChange={(e) => handleSearchClients(e.target.value)}
                    />
                    
                    <AnimatePresence>
                      {foundClients.length > 0 && (
                        <motion.div 
                          initial={{ opacity: 0, y: -10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          className="absolute inset-x-0 top-full mt-2 bg-white border border-gray-100 rounded-2xl shadow-xl z-50 overflow-hidden"
                        >
                          {foundClients.map(client => (
                            <button
                              key={client.id}
                              onClick={() => {
                                setSelectedClient(client);
                                setFoundClients([]);
                                setSearchTerm('');
                              }}
                              className="w-full p-4 flex items-center gap-3 hover:bg-gray-50 transition-colors text-left"
                            >
                              <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center shrink-0">
                                <User className="w-5 h-5 text-gray-400" />
                              </div>
                              <div className="truncate">
                                <p className="text-sm font-bold text-gray-900 truncate">{client.name}</p>
                                <p className="text-[10px] font-bold text-gray-400">{client.cpf}</p>
                              </div>
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ) : (
                  <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-100 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-white text-indigo-500 flex items-center justify-center shrink-0 shadow-sm">
                        <User className="w-5 h-5" />
                      </div>
                      <div className="truncate">
                        <p className="text-sm font-bold text-indigo-900 truncate">{selectedClient.name}</p>
                        <p className="text-[10px] font-bold text-indigo-400 uppercase">{selectedClient.cpf}</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => setSelectedClient(null)}
                      className="p-1.5 hover:bg-white rounded-lg transition-colors text-indigo-300 hover:text-indigo-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Tipo de Documento */}
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Tipo de Documento *</label>
                <select 
                  className="w-full px-4 py-4 bg-gray-50 border-2 border-transparent rounded-2xl text-sm font-bold focus:bg-white focus:border-indigo-100 outline-none transition-all appearance-none"
                  value={formData.type}
                  onChange={(e) => setFormData({...formData, type: e.target.value})}
                >
                  {DOCUMENT_TYPES.map(type => (
                    <option key={type.value} value={type.value}>{type.label}</option>
                  ))}
                </select>
              </div>

              {/* Descrição */}
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Descrição Curta *</label>
                <input 
                  type="text"
                  placeholder="Ex: Resultado do Exame de Sangue"
                  className="w-full px-4 py-4 bg-gray-50 border-2 border-transparent rounded-2xl text-sm font-bold placeholder:text-gray-300 focus:bg-white focus:border-indigo-100 outline-none transition-all"
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                />
              </div>

              {/* Upload de Arquivo */}
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Anexo *</label>
                <div 
                  onClick={() => document.getElementById('file-upload')?.click()}
                  className={cn(
                    "relative border-2 border-dashed rounded-[2rem] p-8 transition-all cursor-pointer group flex flex-col items-center justify-center text-center",
                    formData.file ? "bg-green-50/50 border-green-200" : "bg-gray-50 border-gray-100 hover:bg-gray-100/50 hover:border-indigo-200"
                  )}
                >
                  <input 
                    id="file-upload"
                    type="file" 
                    className="hidden"
                    accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                    onChange={(e) => setFormData({...formData, file: e.target.files?.[0] || null})}
                  />
                  
                  {formData.file ? (
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-12 h-12 bg-green-100 text-green-600 rounded-2xl flex items-center justify-center mb-2">
                        <FileText className="w-6 h-6" />
                      </div>
                      <p className="text-xs font-bold text-gray-700 truncate max-w-[200px]">{formData.file.name}</p>
                      <p className="text-[10px] font-black text-green-600 uppercase">Arquivo Selecionado</p>
                    </div>
                  ) : (
                    <>
                      <div className="w-12 h-12 bg-white text-gray-300 rounded-2xl flex items-center justify-center mb-4 shadow-sm group-hover:text-indigo-400 group-hover:scale-110 transition-all">
                        <Upload className="w-6 h-6" />
                      </div>
                      <p className="text-xs font-bold text-gray-400">Clique para selecionar</p>
                      <p className="text-[9px] font-black text-gray-300 uppercase tracking-tighter mt-1">PDF, PNG, JPG ou DOC (MÁX 10MB)</p>
                    </>
                  )}
                </div>
              </div>

              {uploading && (
                <div className="space-y-2">
                  <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-indigo-600">
                    <span>Enviando...</span>
                    <span>{Math.round(uploadProgress)}%</span>
                  </div>
                  <div className="h-1.5 bg-indigo-50 rounded-full overflow-hidden">
                    <motion.div 
                      className="h-full bg-indigo-500" 
                      initial={{ width: 0 }}
                      animate={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <button 
                onClick={handleUpload}
                disabled={uploading || !selectedClient || !formData.file || !formData.description}
                className="w-full py-5 bg-gray-900 text-white rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-black transition-all shadow-xl shadow-gray-200 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <><CheckCircle2 className="w-5 h-5" /> Enviar Documento</>}
              </button>
            </div>
          </div>
        </div>

        {/* Últimos Envios */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-[32px] border border-gray-100 shadow-xl shadow-slate-200/50 overflow-hidden">
            <div className="p-8 border-b border-gray-50 flex items-center justify-between">
              <h2 className="text-lg font-black text-gray-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-indigo-500" />
                Histórico de Envios
              </h2>
              <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{documents.length} documentos</span>
            </div>

            <div className="divide-y divide-gray-50">
              {documents.length > 0 ? documents.map((doc, i) => (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  key={doc.id} 
                  className="p-6 hover:bg-gray-50/50 transition-colors group flex items-center justify-between"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-[1.2rem] bg-gray-50 text-gray-400 flex items-center justify-center group-hover:bg-white group-hover:text-indigo-500 transition-all shadow-sm">
                      <File className="w-6 h-6" />
                    </div>
                    <div className="max-w-md">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-600 text-[10px] font-black uppercase tracking-tighter">
                          {DOCUMENT_TYPES.find(t => t.value === doc.type)?.label || doc.type}
                        </span>
                        <h4 className="font-bold text-gray-900 text-sm truncate">{doc.description}</h4>
                      </div>
                      <div className="flex items-center gap-3 text-[10px] font-bold text-gray-400">
                        <span className="flex items-center gap-1"><User className="w-3 h-3" /> {doc.clientName}</span>
                        <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {doc.createdAt?.toDate ? doc.createdAt.toDate().toLocaleDateString('pt-BR') : '---'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-all translate-x-2 group-hover:translate-x-0">
                    <a 
                      href={doc.fileUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-white rounded-xl transition-all shadow-sm"
                      title="Visualizar"
                    >
                      <Eye className="w-4 h-4" />
                    </a>
                    <a 
                      href={doc.fileUrl} 
                      download
                      className="p-2 text-gray-400 hover:text-green-600 hover:bg-white rounded-xl transition-all shadow-sm"
                      title="Baixar"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  </div>
                </motion.div>
              )) : (
                <div className="p-20 text-center space-y-4">
                  <div className="w-16 h-16 bg-gray-50 text-gray-200 rounded-3xl flex items-center justify-center mx-auto">
                    <FileText className="w-8 h-8" />
                  </div>
                  <p className="text-sm font-bold text-gray-400">Nenhum documento enviado ainda.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
