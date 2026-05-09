import { useState, useEffect } from 'react';
import { 
  collection, 
  getDocs, 
  doc, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  serverTimestamp,
  query,
  orderBy,
  limit,
  where,
  Timestamp
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { 
  Search, 
  Filter, 
  Plus, 
  MoreHorizontal, 
  Mail, 
  Shield, 
  ShieldOff, 
  X, 
  Edit2, 
  Trash2, 
  Eye, 
  ChevronRight,
  Save,
  Loader2,
  AlertCircle,
  Calendar,
  Building2,
  Phone,
  MapPin,
  Activity
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { Company, CompanyStatus, UserRole } from '../../types';
import { createAuditLog } from '../../lib/audit';
import { useAuth, OperationType, handleFirestoreError } from '../../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

const SEGMENTS = [
  'Barbearia',
  'Estética & Beleza',
  'Saúde & Bem-estar',
  'Educação & Cursos',
  'Pet Shop & Veterinária',
  'Automotivo',
  'Jurídico & Consultoria',
  'Gastronomia',
  'Tecnologia',
  'Outros'
];

const PLANS = [
  { id: 'gratuito', name: 'Gratuito', price: 0 },
  { id: 'basico', name: 'Básico', price: 49.9 },
  { id: 'profissional', name: 'Profissional', price: 99.9 },
  { id: 'premium', name: 'Premium', price: 199.9 }
];

export default function AdminCompanies() {
  const { setVirtualProfile, actualProfile } = useAuth();
  const navigate = useNavigate();
  
  const [companies, setCompanies] = useState<Company[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  
  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  // Form states
  const [formData, setFormData] = useState({
    name: '',
    fantasyName: '',
    slug: '',
    email: '',
    phone: '',
    whatsapp: '',
    segment: SEGMENTS[0],
    isHealthSector: false,
    availableInsurances: [] as string[],
    templateId: '',
    planId: '',
    status: CompanyStatus.ACTIVE,
    address: { street: '', number: '', neighborhood: '', city: '', state: '', zip: '' },
    notes: '',
    colors: { primary: '#6366f1', secondary: '#000000' },
    logoUrl: '',
    social: { instagram: '', facebook: '', website: '' }
  });

  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);

  useEffect(() => {
    loadCompanies();
    loadPlans();
    loadAuditLogs();
    loadTemplates();
  }, []);

  async function loadPlans() {
    try {
      const snap = await getDocs(collection(db, 'plans'));
      setPlans(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (err) {
      console.error(err);
    }
  }

  async function loadTemplates() {
    try {
      const q = query(collection(db, 'niche_templates'), where('active', '==', true));
      const snap = await getDocs(q);
      setTemplates(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (err) {
      console.error(err);
    }
  }

  async function loadAuditLogs() {
    try {
      const q = query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(5));
      const querySnapshot = await getDocs(q);
      setAuditLogs(querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (err) {
      console.error("Error loading audit logs:", err);
    }
  }

  async function loadCompanies() {
    setLoading(true);
    try {
      const q = query(collection(db, 'companies'), where('status', '!=', CompanyStatus.DELETED));
      const querySnapshot = await getDocs(q);
      const docs = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Company));
      setCompanies(docs.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'companies');
    } finally {
      setLoading(false);
    }
  }

  const handleOpenModal = (company?: Company) => {
    if (company) {
      setEditingCompany(company);
      setFormData({
        name: company.name,
        fantasyName: company.fantasyName || '',
        slug: company.slug,
        email: company.email,
        phone: company.phone,
        whatsapp: company.whatsapp,
        segment: company.segment || SEGMENTS[0],
        isHealthSector: company.isHealthSector || false,
        availableInsurances: company.availableInsurances || [],
        planId: company.planId,
        templateId: '',
        status: company.status,
        address: company.address || { street: '', number: '', neighborhood: '', city: '', state: '', zip: '' },
        notes: company.notes || '',
        colors: company.colors || { primary: '#6366f1', secondary: '#000000' },
        logoUrl: company.logoUrl || '',
        social: company.social || { instagram: '', facebook: '', website: '' }
      });
    } else {
      setEditingCompany(null);
      setFormData({
        name: '',
        fantasyName: '',
        slug: '',
        email: '',
        phone: '',
        whatsapp: '',
        segment: SEGMENTS[0],
        isHealthSector: false,
        availableInsurances: [],
        planId: plans[0]?.id || '',
        templateId: '',
        status: CompanyStatus.ACTIVE,
        address: { street: '', number: '', neighborhood: '', city: '', state: '', zip: '' },
        notes: '',
        colors: { primary: '#6366f1', secondary: '#000000' },
        logoUrl: '',
        social: { instagram: '', facebook: '', website: '' }
      });
    }
    setIsModalOpen(true);
    setFormError('');
  };

  const updatePlanStatus = async (id: string, newStatus: CompanyStatus) => {
    try {
      await updateDoc(doc(db, 'companies', id), { 
        status: newStatus,
        updatedAt: serverTimestamp()
      });
      await createAuditLog('UPDATE_STATUS', id, 'COMPANY', `Status da empresa alterado para ${newStatus}`);
      loadCompanies();
      if (selectedCompany?.id === id) {
        setSelectedCompany(prev => prev ? { ...prev, status: newStatus } : null);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'companies/' + id);
    }
  };

  const changeCompanyPlan = async (id: string, planId: string) => {
    try {
      const plan = plans.find(p => p.id === planId);
      if (!plan) return;

      const expiry = new Date();
      expiry.setDate(expiry.getDate() + 30);

      await updateDoc(doc(db, 'companies', id), { 
        planId,
        expiresAt: Timestamp.fromDate(expiry),
        updatedAt: serverTimestamp()
      });
      await createAuditLog('CHANGE_PLAN', id, 'COMPANY', `Plano alterado para ${plan.name}`);
      loadCompanies();
      if (selectedCompany?.id === id) {
        setSelectedCompany(prev => prev ? { ...prev, planId, expiresAt: Timestamp.fromDate(expiry) as any } : null);
      }
      alert('Plano alterado com sucesso!');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'companies/' + id);
    }
  };

  const handleSave = async (e: any) => {
    e.preventDefault();
    setFormLoading(true);
    setFormError('');

    const companyId = editingCompany?.id || doc(collection(db, 'companies')).id;

    try {
      if (!formData.name || !formData.email || !formData.slug) {
        throw new Error('Campos obrigatórios: Nome, E-mail e Slug da URL.');
      }
      
      const payload: Partial<Company> = {
        ...formData,
        bookingLink: `${window.location.origin}/book/${formData.slug}`,
        updatedAt: serverTimestamp() as any
      };

      if (!editingCompany) {
        payload.createdAt = serverTimestamp() as any;
        
        // Requirement 1: Free plan has 7 days duration
        if (formData.planId === 'gratuito') {
           const trialEnd = new Date();
           trialEnd.setDate(trialEnd.getDate() + 7);
           payload.trialEndsAt = Timestamp.fromDate(trialEnd) as any;
           payload.expiresAt = Timestamp.fromDate(trialEnd) as any;
           payload.status = CompanyStatus.TRIAL;
        } else {
           const expiry = new Date();
           expiry.setDate(expiry.getDate() + 30);
           payload.expiresAt = Timestamp.fromDate(expiry) as any;
           payload.status = CompanyStatus.ACTIVE;
        }
      }

      await setDoc(doc(db, 'companies', companyId), payload, { merge: true });

      // Apply template if creating and template selected
      if (!editingCompany && formData.templateId) {
        const selectedTemplate = templates.find(t => t.id === formData.templateId);
        if (selectedTemplate && selectedTemplate.services) {
          for (const service of selectedTemplate.services) {
            const serviceId = doc(collection(db, 'services')).id;
            await setDoc(doc(db, 'services', serviceId), {
              ...service,
              companyId,
              active: true,
              createdAt: serverTimestamp()
            });
          }
        }
      }

      // Audit Log
      await createAuditLog(
        editingCompany ? 'UPDATE_COMPANY' : 'CREATE_COMPANY',
        companyId,
        'COMPANY',
        `Empresa ${formData.name} ${editingCompany ? 'atualizada' : 'criada'}`
      );

      setIsModalOpen(false);
      loadCompanies();
    } catch (err: any) {
      handleFirestoreError(err, editingCompany ? OperationType.UPDATE : OperationType.CREATE, 'companies/' + companyId);
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Tem certeza que deseja excluir a empresa ${name}? Ela não aparecerá mais nas listagens.`)) return;

    try {
      await updateDoc(doc(db, 'companies', id), { status: CompanyStatus.DELETED });
      await createAuditLog('DELETE_COMPANY', id, 'COMPANY', `Empresa ${name} marcada como excluída (soft delete)`);
      loadCompanies();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'companies/' + id);
    }
  };

  const toggleStatus = async (id: string, name: string, currentStatus: CompanyStatus) => {
    const newStatus = currentStatus === CompanyStatus.BLOCKED ? CompanyStatus.ACTIVE : CompanyStatus.BLOCKED;
    try {
      await updateDoc(doc(db, 'companies', id), { status: newStatus });
      await createAuditLog('UPDATE_STATUS', id, 'COMPANY', `Status de ${name} alterado para ${newStatus}`);
      loadCompanies();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'companies/' + id);
    }
  };

  const handleImpersonate = (company: Company) => {
    if (!actualProfile) return;
    
    // Set a virtual profile that tricks the system into thinking we belong to this company
    setVirtualProfile({
      ...actualProfile,
      role: UserRole.COMPANY_OWNER,
      companyId: company.id
    });
    
    navigate('/dashboard');
  };

  const filteredCompanies = companies.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         c.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === 'ALL' || c.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-black text-gray-900 tracking-tight">Gestão de Empresas</h1>
          <p className="text-sm md:text-base text-gray-500 font-medium">Controle total sobre o ecossistema da plataforma.</p>
        </div>
        <button 
          onClick={() => handleOpenModal()}
          className="h-11 md:h-12 px-6 bg-gray-900 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-black transition-all shadow-lg text-sm md:text-base"
        >
          <Plus className="w-5 h-5" />
          Cadastrar Empresa
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-gray-100 flex flex-col md:flex-row gap-4 items-center shadow-sm">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input 
            type="text"
            placeholder="Buscar empresa..."
            className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-transparent rounded-xl text-sm font-medium focus:bg-white focus:ring-2 focus:ring-primary/20 transition-all outline-none"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2 w-full md:w-auto">
          <select 
            className="flex-1 md:flex-none px-4 py-3 bg-gray-50 border border-transparent rounded-xl text-xs md:text-sm font-bold appearance-none outline-none focus:bg-white transition-all md:min-w-[150px]"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="ALL">TODOS OS STATUS</option>
            <option value={CompanyStatus.ACTIVE}>ATIVOS</option>
            <option value={CompanyStatus.BLOCKED}>BLOQUEADOS</option>
            <option value={CompanyStatus.TRIAL}>TESTE</option>
          </select>
          <button className="p-3 bg-gray-50 text-gray-500 rounded-xl hover:bg-gray-100 transition-colors">
            <Filter className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* List */}
      <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-gray-50/50 text-gray-400 text-[10px] font-black uppercase tracking-widest border-b border-gray-100">
                <th className="px-6 py-4">Empresa</th>
                <th className="px-6 py-4">Plano / Vencimento</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-20 text-center">
                    <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto" />
                  </td>
                </tr>
              ) : filteredCompanies.map((company) => (
                <tr key={company.id} className="hover:bg-gray-50/30 transition-colors group whitespace-nowrap">
                  <td className="px-4 md:px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 md:w-10 md:h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-black text-sm shrink-0">
                        {company.name.charAt(0)}
                      </div>
                      <div className="flex flex-col">
                        <span className="text-gray-900 font-bold group-hover:text-primary transition-colors text-sm md:text-base truncate max-w-[150px] md:max-w-none">{company.name}</span>
                        <div className="flex items-center gap-1.5 text-[10px] md:text-xs text-gray-400 font-medium tracking-tight">
                          <Mail className="w-3 h-3 shrink-0" />
                          <span className="truncate max-w-[120px] md:max-w-none">{company.email}</span>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 md:px-6 py-4">
                    <div className="flex flex-col">
                      <span className="text-[9px] md:text-xs font-black text-gray-700 uppercase tracking-wider">
                        {plans.find(p => p.id === company.planId)?.name || 'Personalizado'}
                      </span>
                      <span className="text-[9px] md:text-[10px] text-gray-400 font-bold flex items-center gap-1 mt-0.5">
                        <Calendar className="w-3 h-3 shrink-0" />
                        {company.expiresAt?.toDate ? company.expiresAt.toDate().toLocaleDateString('pt-BR') : '----'}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 md:px-6 py-4">
                    <span className={cn(
                      "px-2 md:px-3 py-1 rounded-full text-[9px] md:text-[10px] font-black uppercase tracking-widest inline-flex items-center gap-1.5 shadow-sm",
                      company.status === CompanyStatus.ACTIVE ? "bg-green-100 text-green-700" :
                      company.status === CompanyStatus.BLOCKED ? "bg-red-100 text-red-700" :
                      company.status === CompanyStatus.TRIAL ? "bg-blue-100 text-blue-700" :
                      "bg-gray-100 text-gray-700"
                    )}>
                      <div className={cn(
                        "w-1.5 h-1.5 rounded-full shadow-[0_0_8px_rgba(34,197,94,0.5)]",
                        company.status === CompanyStatus.ACTIVE ? "bg-green-500" :
                        company.status === CompanyStatus.BLOCKED ? "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]" :
                        company.status === CompanyStatus.TRIAL ? "bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]" :
                        "bg-gray-500 shadow-[0_0_8px_rgba(107,114,128,0.5)]"
                      )} />
                      <span className="hidden md:inline">{company.status}</span>
                    </span>
                  </td>
                  <td className="px-4 md:px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-1 translate-x-2 md:opacity-0 md:group-hover:opacity-100 md:group-hover:translate-x-0 transition-all">
                       <button 
                        onClick={() => {
                          setSelectedCompany(company);
                          setIsDetailOpen(true);
                        }}
                        className="px-2 md:px-3 py-1.5 bg-gray-900 text-white text-[9px] md:text-[10px] font-black uppercase tracking-widest rounded-lg hover:bg-black transition-all flex items-center gap-2"
                      >
                        <span className="hidden md:inline">Gerenciar</span>
                        <ChevronRight className="w-3 h-3 md:hidden" />
                      </button>
                      <button 
                        onClick={() => handleImpersonate(company)}
                        className="p-1.5 md:p-2 text-gray-400 hover:bg-gray-100 hover:text-primary rounded-lg transition-all"
                        title="Acessar como Empresa"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => handleOpenModal(company)}
                        className="p-1.5 md:p-2 text-gray-400 hover:bg-gray-100 hover:text-blue-600 rounded-lg transition-all"
                        title="Editar"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => toggleStatus(company.id, company.name, company.status)}
                        className={cn(
                          "p-1.5 md:p-2 rounded-lg transition-all",
                          company.status === CompanyStatus.BLOCKED ? "text-green-400 hover:bg-green-50 hover:text-green-600" : "text-amber-400 hover:bg-amber-50 hover:text-amber-600"
                        )}
                        title={company.status === CompanyStatus.BLOCKED ? "Ativar" : "Bloquear"}
                      >
                        {company.status === CompanyStatus.BLOCKED ? <Shield className="w-4 h-4" /> : <ShieldOff className="w-4 h-4" />}
                      </button>
                      <button 
                        onClick={() => handleDelete(company.id, company.name)}
                        className="p-1.5 md:p-2 text-gray-400 hover:bg-red-50 hover:text-red-600 rounded-lg transition-all"
                        title="Excluir"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          {!loading && filteredCompanies.length === 0 && (
            <div className="py-20 text-center flex flex-col items-center">
              <div className="w-20 h-20 rounded-full bg-gray-50 flex items-center justify-center mb-4">
                <Search className="w-10 h-10 text-gray-200" />
              </div>
              <p className="text-gray-400 font-bold uppercase tracking-widest text-xs">Nenhum resultado para os filtros aplicados.</p>
            </div>
          )}
        </div>
      </div>

      {/* Audit Logs Quick View */}
      <div className="mt-12 bg-gray-900 rounded-3xl p-8 text-white">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h3 className="text-xl font-black">Logs de Auditoria</h3>
            <p className="text-gray-400 text-sm font-medium">Últimas ações administrativas realizadas no sistema.</p>
          </div>
          <button className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-bold transition-all flex items-center gap-2">
            Ver logs completos <ChevronRight className="w-3 h-3" />
          </button>
        </div>
        <div className="space-y-3 opacity-80">
          <p className="text-[10px] text-gray-500 font-black uppercase tracking-widest">Demonstrativo de Logs em tempo real:</p>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-gray-600 font-medium italic">Nenhum log registrado recentemente.</p>
          ) : auditLogs.map((log) => (
            <div key={log.id} className="flex flex-col md:flex-row md:items-center gap-2 md:gap-4 py-3 border-b border-white/5 text-xs">
              <span className="text-amber-400 font-black shrink-0 tracking-tighter">[{log.action}]</span>
              <span className="text-gray-300 font-medium">{log.details}</span>
              <span className="md:ml-auto text-gray-600 font-bold whitespace-nowrap">
                {log.createdAt?.toDate ? log.createdAt.toDate().toLocaleString('pt-BR') : 'Agora'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Create/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-hidden shadow-2xl flex flex-col animate-in fade-in zoom-in duration-300">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-gray-50">
              <div>
                <h2 className="text-2xl font-black text-gray-900">{editingCompany ? 'Editar Empresa' : 'Nova Empresa'}</h2>
                <p className="text-sm text-gray-500 font-medium">Preencha todos os dados técnicos para o funcionamento.</p>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="p-2 hover:bg-gray-200 rounded-full transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-8">
              {formError && (
                <div className="mb-6 p-4 bg-red-50 text-red-600 rounded-2xl flex items-center gap-3 text-sm font-bold border border-red-100">
                  <AlertCircle className="w-5 h-5 shrink-0" />
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Basic Info */}
                <div className="space-y-6">
                  <h3 className="text-xs font-black text-gray-400 uppercase tracking-[0.2em] mb-4">Informações Básicas</h3>
                  
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-500 uppercase tracking-wider ml-1">Razão Social / Nome</label>
                    <input 
                      type="text"
                      className="w-full px-4 py-3 bg-gray-50 border-2 border-transparent rounded-xl focus:border-primary/20 focus:bg-white outline-none transition-all font-bold"
                      value={formData.name}
                      onChange={e => setFormData({ ...formData, name: e.target.value })}
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-500 uppercase tracking-wider ml-1">Caminho da URL (ex: minha-empresa)</label>
                    <input 
                      type="text"
                      className="w-full px-4 py-3 bg-gray-50 border-2 border-transparent rounded-xl focus:border-primary/20 focus:bg-white outline-none transition-all font-bold"
                      value={formData.slug}
                      onChange={e => setFormData({ ...formData, slug: e.target.value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-') })}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-gray-500 uppercase tracking-wider ml-1">Segmento</label>
                      <select 
                        className="w-full px-4 py-3 bg-gray-50 border-2 border-transparent rounded-xl focus:border-primary/20 focus:bg-white outline-none transition-all font-bold"
                        value={formData.segment}
                        onChange={e => {
                          const val = e.target.value;
                          setFormData({ 
                            ...formData, 
                            segment: val,
                            isHealthSector: val === 'Saúde & Bem-estar' || val === 'Psicologia' || val === 'Odontologia'
                          });
                        }}
                      >
                        {SEGMENTS.map(n => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-gray-500 uppercase tracking-wider ml-1">Status</label>
                      <select 
                        className="w-full px-4 py-3 bg-gray-50 border-2 border-transparent rounded-xl focus:border-primary/20 focus:bg-white outline-none transition-all font-bold"
                        value={formData.status}
                        onChange={e => setFormData({ ...formData, status: e.target.value as CompanyStatus })}
                      >
                        <option value={CompanyStatus.ACTIVE}>ATIVO</option>
                        <option value={CompanyStatus.BLOCKED}>BLOQUEADO</option>
                        <option value={CompanyStatus.TRIAL}>TESTE</option>
                        <option value={CompanyStatus.OVERDUE}>ATRASADO</option>
                        <option value={CompanyStatus.INADIMPLENTE}>INADIMPLENTE</option>
                      </select>
                    </div>
                  </div>

                    <div className="space-y-1.5 pt-2">
                      <label className="flex items-center gap-2 cursor-pointer group">
                        <div className="relative">
                          <input 
                            type="checkbox"
                            className="sr-only peer"
                            checked={formData.isHealthSector}
                            onChange={e => setFormData({ ...formData, isHealthSector: e.target.checked })}
                          />
                          <div className="w-10 h-5 bg-gray-200 rounded-full peer peer-checked:bg-primary transition-all after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-5"></div>
                        </div>
                        <span className="text-xs font-black text-gray-600 uppercase tracking-tight group-hover:text-primary transition-colors">Modo Saúde (Habilitar Convênios)</span>
                      </label>
                    </div>

                    {formData.isHealthSector && (
                      <div className="space-y-1.5 animate-in slide-in-from-top-2 duration-300">
                        <label className="text-[10px] font-black text-gray-500 uppercase tracking-wider ml-1">Convênios Aceitos (separados por vírgula)</label>
                        <input 
                          type="text"
                          placeholder="Ex: Unimed, Amil, Bradesco"
                          className="w-full px-4 py-3 bg-gray-50 border-2 border-transparent rounded-xl focus:border-primary/20 focus:bg-white outline-none transition-all font-bold"
                          value={formData.availableInsurances?.join(', ')}
                          onChange={e => setFormData({ ...formData, availableInsurances: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}
                        />
                      </div>
                    )}

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-500 uppercase tracking-wider ml-1">Plano Inicial</label>
                    <select 
                      className="w-full px-4 py-3 bg-gray-50 border-2 border-transparent rounded-xl focus:border-primary/20 focus:bg-white outline-none transition-all font-bold text-primary"
                      value={formData.planId}
                      onChange={e => setFormData({ ...formData, planId: e.target.value })}
                    >
                      {plans.map(p => <option key={p.id} value={p.id}>{p.name} - R$ {p.price.toFixed(2)}/mês</option>)}
                    </select>
                  </div>

                  <div className="pt-4 space-y-4">
                    <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-100 pb-2">Identidade Visual</h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-gray-500 uppercase">Primária</label>
                        <div className="flex items-center gap-2">
                          <input 
                            type="color"
                            className="w-8 h-8 rounded cursor-pointer border-0 p-0 bg-transparent"
                            value={formData.colors.primary}
                            onChange={e => setFormData({ ...formData, colors: { ...formData.colors, primary: e.target.value } })}
                          />
                          <span className="text-[10px] font-mono font-bold text-gray-400 uppercase">{formData.colors.primary}</span>
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-gray-500 uppercase">Secundária</label>
                        <div className="flex items-center gap-2">
                          <input 
                            type="color"
                            className="w-8 h-8 rounded cursor-pointer border-0 p-0 bg-transparent"
                            value={formData.colors.secondary}
                            onChange={e => setFormData({ ...formData, colors: { ...formData.colors, secondary: e.target.value } })}
                          />
                          <span className="text-[10px] font-mono font-bold text-gray-400 uppercase">{formData.colors.secondary}</span>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-gray-500 uppercase tracking-wider ml-1">URL do Logo</label>
                      <input 
                        type="url"
                        placeholder="https://exemplo.com/logo.png"
                        className="w-full px-4 py-2 bg-gray-50 border border-transparent rounded-xl focus:bg-white text-xs font-medium outline-none transition-all"
                        value={formData.logoUrl}
                        onChange={e => setFormData({ ...formData, logoUrl: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                {/* Contact Info */}
                <div className="space-y-6">
                  <h3 className="text-xs font-black text-gray-400 uppercase tracking-[0.2em] mb-4">Contatos e Endereço</h3>
                  
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-500 uppercase tracking-wider ml-1">E-mail Administrativo</label>
                    <input 
                      type="email"
                      className="w-full px-4 py-3 bg-gray-50 border-2 border-transparent rounded-xl focus:border-primary/20 focus:bg-white outline-none transition-all font-bold"
                      value={formData.email}
                      onChange={e => setFormData({ ...formData, email: e.target.value })}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-gray-500 uppercase tracking-wider ml-1">Telefone</label>
                      <input 
                        type="tel"
                        className="w-full px-4 py-3 bg-gray-50 border-2 border-transparent rounded-xl focus:border-primary/20 focus:bg-white outline-none transition-all font-bold"
                        value={formData.phone}
                        onChange={e => setFormData({ ...formData, phone: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-gray-500 uppercase tracking-wider ml-1">WhatsApp</label>
                      <input 
                        type="tel"
                        className="w-full px-4 py-3 bg-gray-50 border-2 border-transparent rounded-xl focus:border-primary/20 focus:bg-white outline-none transition-all font-bold text-green-600"
                        value={formData.whatsapp}
                        onChange={e => setFormData({ ...formData, whatsapp: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-gray-500 uppercase tracking-wider ml-1">Cidade</label>
                      <input 
                        type="text"
                        className="w-full px-4 py-3 bg-gray-50 border-2 border-transparent rounded-xl focus:border-primary/20 focus:bg-white outline-none transition-all font-bold"
                        value={formData.address.city}
                        onChange={e => setFormData({ ...formData, address: { ...formData.address, city: e.target.value } })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-gray-500 uppercase tracking-wider ml-1">Estado (UF)</label>
                      <input 
                        type="text"
                        maxLength={2}
                        className="w-full px-4 py-3 bg-gray-50 border-2 border-transparent rounded-xl focus:border-primary/20 focus:bg-white outline-none transition-all font-bold uppercase"
                        value={formData.address.state}
                        onChange={e => setFormData({ ...formData, address: { ...formData.address, state: e.target.value.toUpperCase() } })}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-500 uppercase tracking-wider ml-1">Observações Internas</label>
                    <textarea 
                      rows={3}
                      className="w-full px-4 py-3 bg-gray-50 border-2 border-transparent rounded-xl focus:border-primary/20 focus:bg-white outline-none transition-all font-medium text-sm resize-none"
                      value={formData.notes}
                      onChange={e => setFormData({ ...formData, notes: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-8 pt-8 border-t border-gray-100 flex items-center justify-end gap-4">
                <button 
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-6 py-3 text-sm font-bold text-gray-500 hover:text-gray-700 transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  disabled={formLoading}
                  className="px-8 py-3 bg-gray-900 text-white rounded-xl font-bold flex items-center gap-2 hover:bg-black disabled:opacity-50 transition-all shadow-lg"
                >
                  {formLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                  {editingCompany ? 'Salvar Alterações' : 'Criar Empresa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {isDetailOpen && selectedCompany && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="bg-white rounded-[2rem] w-full max-w-4xl max-h-[90vh] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-white shadow-sm border border-gray-100 flex items-center justify-center overflow-hidden">
                  {selectedCompany.logoUrl ? (
                    <img referrerPolicy="no-referrer" src={selectedCompany.logoUrl} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <Building2 className="w-6 h-6 text-gray-400" />
                  )}
                </div>
                <div>
                  <h2 className="text-xl font-black text-gray-900 leading-none">{selectedCompany.name}</h2>
                  <p className="text-xs text-gray-400 mt-1 font-bold uppercase tracking-wider">{selectedCompany.fantasyName || selectedCompany.slug}</p>
                </div>
              </div>
              <button 
                onClick={() => setIsDetailOpen(false)}
                className="p-2 hover:bg-white rounded-xl transition-all text-gray-400 hover:text-gray-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-8 lg:p-10 space-y-10">
              {/* Header Info */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="p-6 bg-gray-50 rounded-3xl border border-gray-100">
                  <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2">Plano Atual</span>
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-black text-gray-900">
                      {plans.find(p => p.id === selectedCompany.planId)?.name || 'Personalizado'}
                    </span>
                    <button 
                      onClick={() => {
                        const newPlan = prompt('Digite o ID do novo plano:', selectedCompany.planId);
                        if (newPlan && newPlan !== selectedCompany.planId) changeCompanyPlan(selectedCompany.id, newPlan);
                      }}
                      className="text-xs font-bold text-primary hover:underline transition-all"
                    >
                      Alterar
                    </button>
                  </div>
                  <div className="mt-4 flex items-center gap-2 text-xs font-bold text-gray-500">
                    <Calendar className="w-4 h-4" />
                    Expira em: {selectedCompany.expiresAt?.toDate ? selectedCompany.expiresAt.toDate().toLocaleDateString('pt-BR') : '----'}
                  </div>
                </div>

                <div className="p-6 bg-gray-50 rounded-3xl border border-gray-100">
                  <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2">Status da Conta</span>
                  <div className="flex items-center gap-2 mb-4">
                    <span className={cn(
                      "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest",
                      selectedCompany.status === CompanyStatus.ACTIVE ? "bg-green-100 text-green-700" :
                      selectedCompany.status === CompanyStatus.BLOCKED ? "bg-red-100 text-red-700" :
                      "bg-blue-100 text-blue-700"
                    )}>
                      {selectedCompany.status}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    {selectedCompany.status !== CompanyStatus.ACTIVE && (
                      <button 
                        onClick={() => updatePlanStatus(selectedCompany.id, CompanyStatus.ACTIVE)}
                        className="flex-1 py-2 bg-green-600 text-white text-[10px] font-black uppercase tracking-widest rounded-lg hover:bg-green-700 transition-all"
                      >
                        Ativar
                      </button>
                    )}
                    {(selectedCompany.status === CompanyStatus.ACTIVE || selectedCompany.status === CompanyStatus.TRIAL) && (
                      <button 
                        onClick={() => updatePlanStatus(selectedCompany.id, CompanyStatus.BLOCKED)}
                        className="flex-1 py-2 bg-red-600 text-white text-[10px] font-black uppercase tracking-widest rounded-lg hover:bg-red-700 transition-all"
                      >
                        Bloquear
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-6 bg-gray-50 rounded-3xl border border-gray-100">
                  <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2">Ações Rápidas</span>
                  <div className="space-y-2">
                    <button 
                      onClick={() => handleImpersonate(selectedCompany)}
                      className="w-full py-2 bg-gray-900 text-white text-[10px] font-black uppercase tracking-widest rounded-lg hover:bg-black transition-all flex items-center justify-center gap-2"
                    >
                      <Eye className="w-4 h-4" />
                      Visualizar Painel
                    </button>
                    <button 
                      onClick={() => {
                        handleOpenModal(selectedCompany);
                        setIsDetailOpen(false);
                      }}
                      className="w-full py-2 bg-white border border-gray-200 text-gray-700 text-[10px] font-black uppercase tracking-widest rounded-lg hover:bg-gray-50 transition-all flex items-center justify-center gap-2"
                    >
                      <Edit2 className="w-4 h-4" />
                      Editar Dados
                    </button>
                  </div>
                </div>
              </div>

              {/* Company Details */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                <div className="space-y-6">
                  <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest border-l-4 border-primary pl-3">Informações de Contato</h3>
                  <div className="bg-white rounded-3xl border border-gray-100 p-6 space-y-4 shadow-sm">
                    <div className="flex items-start gap-4">
                      <div className="p-2 bg-gray-50 rounded-xl"><Mail className="w-4 h-4 text-gray-400" /></div>
                      <div>
                        <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Email Principal</span>
                        <span className="font-bold text-gray-900">{selectedCompany.email}</span>
                      </div>
                    </div>
                    <div className="flex items-start gap-4">
                      <div className="p-2 bg-gray-50 rounded-xl"><Phone className="w-4 h-4 text-gray-400" /></div>
                      <div>
                        <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Telefone / WhatsApp</span>
                        <span className="font-bold text-gray-900">{selectedCompany.whatsapp || selectedCompany.phone}</span>
                      </div>
                    </div>
                    <div className="flex items-start gap-4">
                      <div className="p-2 bg-gray-50 rounded-xl"><MapPin className="w-4 h-4 text-gray-400" /></div>
                      <div>
                        <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Endereço</span>
                        <span className="font-bold text-gray-900">
                          {selectedCompany.address?.street}, {selectedCompany.address?.number}<br/>
                          {selectedCompany.address?.neighborhood} - {selectedCompany.address?.city}/{selectedCompany.address?.state}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest border-l-4 border-amber-400 pl-3">Diferenciais e Configurações</h3>
                  <div className="bg-white rounded-3xl border border-gray-100 p-6 space-y-4 shadow-sm">
                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl">
                      <div className="flex items-center gap-3">
                        <Activity className="w-5 h-5 text-amber-500" />
                        <span className="text-xs font-bold text-gray-700">Setor de Saúde</span>
                      </div>
                      <span className={cn(
                        "px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider",
                        selectedCompany.isHealthSector ? "bg-green-100 text-green-700" : "bg-gray-200 text-gray-500"
                      )}>
                        {selectedCompany.isHealthSector ? 'Sim' : 'Não'}
                      </span>
                    </div>
                    <div className="p-4 bg-gray-50 rounded-2xl">
                      <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2">Cores da Marca</span>
                      <div className="flex gap-4">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-lg border border-white shadow-sm" style={{ backgroundColor: selectedCompany.colors?.primary }} />
                          <span className="text-[10px] font-mono font-bold text-gray-500 uppercase">{selectedCompany.colors?.primary}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-lg border border-white shadow-sm" style={{ backgroundColor: selectedCompany.colors?.secondary }} />
                          <span className="text-[10px] font-mono font-bold text-gray-500 uppercase">{selectedCompany.colors?.secondary}</span>
                        </div>
                      </div>
                    </div>
                    <div className="p-4 bg-gray-50 rounded-2xl">
                      <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2">Link de Agendamento</span>
                      <div className="flex items-center justify-between bg-white border border-gray-200 rounded-xl px-4 py-2 mt-1">
                        <span className="text-xs font-bold text-gray-400 truncate max-w-[200px]">/book/{selectedCompany.slug}</span>
                        <button 
                          className="p-2 hover:bg-gray-50 rounded-lg text-primary" 
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(`${window.location.origin}/book/${selectedCompany.slug}`);
                            alert('Link copiado!');
                          }}
                        >
                          <Plus className="w-4 h-4 rotate-45" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

               {/* Danger Zone */}
               <div className="pt-10 border-t border-gray-100">
                <div className="p-8 bg-red-50/50 rounded-[2.5rem] border border-red-100 flex items-center justify-between gap-6">
                  <div>
                    <h4 className="text-red-900 font-black text-lg">Zona Crítica</h4>
                    <p className="text-red-700/60 text-sm font-medium mt-1">A exclusão da empresa desativa todos os serviços e acessos vinculados.</p>
                  </div>
                  <button 
                    type="button"
                    onClick={() => {
                      if (confirm('TEM CERTEZA? Esta ação não pode ser desfeita.')) {
                        handleDelete(selectedCompany.id, selectedCompany.name);
                        setIsDetailOpen(false);
                      }
                    }}
                    className="px-8 py-3 bg-white text-red-600 rounded-2xl font-black text-xs uppercase tracking-widest border border-red-200 hover:bg-red-600 hover:text-white transition-all shadow-sm"
                  >
                    Excluir Empresa
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
