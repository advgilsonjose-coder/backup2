import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../../contexts/AuthContext';
import { db, getStorageInstance } from '../../lib/firebase';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { 
  Building2, 
  Palette, 
  Link as LinkIcon, 
  Copy, 
  Check, 
  Save, 
  ShieldCheck, 
  Clock,
  ExternalLink,
  QrCode,
  Download,
  Stethoscope,
  ChevronRight,
  MapPin,
  Instagram,
  Facebook,
  Globe,
  Image as ImageIcon,
  Phone,
  MessageSquare,
  Mail,
  Info,
  Upload,
  Loader2,
  CheckCircle,
  Search,
  X as XIcon
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { cn } from '../../lib/utils';
import { useNavigate } from 'react-router-dom';

const INSURANCES = [
  'Bradesco Saúde',
  'Amil',
  'SulAmérica',
  'Hapvida',
  'NotreDame Intermédica',
  'Unimed Nacional',
  'Golden Cross',
  'Porto Seguro Saúde',
  'Central Nacional Unimed',
  'Unimed-Rio',
  'Unimed Belo Horizonte',
  'Prevent Senior',
  'São Francisco',
  'Alice',
  'Blue Saúde',
  'Outros'
];

export default function CompanySettings() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [company, setCompany] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<{ type: string; progress: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const [success, setSuccess] = useState(false);
  const [insuranceSearch, setInsuranceSearch] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    fantasyName: '',
    description: '',
    phone: '',
    whatsapp: '',
    logoUrl: '',
    bannerUrl: '',
    address: {
      street: '',
      number: '',
      complement: '',
      neighborhood: '',
      city: '',
      state: '',
      zip: ''
    },
    social: {
      instagram: '',
      facebook: '',
      website: ''
    },
    isHealthSector: false,
    availableInsurances: [] as string[],
    colors: { primary: '#6366f1', secondary: '#000000' }
  });

  useEffect(() => {
    async function loadCompany() {
      if (!profile?.companyId) return;
      const snap = await getDoc(doc(db, 'companies', profile.companyId));
      if (snap.exists()) {
        const data = snap.data();
        setCompany(data);
        setFormData({
          name: data.name || '',
          fantasyName: data.fantasyName || '',
          description: data.description || '',
          phone: data.phone || '',
          whatsapp: data.whatsapp || '',
          logoUrl: data.logoUrl || '',
          bannerUrl: data.bannerUrl || '',
          address: data.address || {
            street: '',
            number: '',
            complement: '',
            neighborhood: '',
            city: '',
            state: '',
            zip: ''
          },
          social: data.social || {
            instagram: '',
            facebook: '',
            website: ''
          },
          isHealthSector: data.isHealthSector || false,
          availableInsurances: data.availableInsurances || [],
          colors: data.colors || { primary: '#6366f1', secondary: '#000000' }
        });
      }
      setLoading(false);
    }
    loadCompany();
  }, [profile]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: 'logo' | 'banner') => {
    const file = e.target.files?.[0];
    if (!file || !profile?.companyId) return;

    // Validate size (2MB)
    if (file.size > 2 * 1024 * 1024) {
      alert('Arquivo muito grande. Limite de 2MB.');
      return;
    }

    setUploading({ type, progress: 0 });

    try {
      const storage = getStorageInstance();
      const fileName = `${type}_${Date.now()}_${file.name}`;
      const storageRef = ref(storage, `companies/${profile.companyId}/assets/${fileName}`);
      
      const uploadTask = uploadBytesResumable(storageRef, file);

      uploadTask.on('state_changed', 
        (snapshot) => {
          const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
          setUploading({ type, progress });
        },
        (error) => {
          console.error('Upload error:', error);
          alert('Erro ao fazer upload da imagem.');
          setUploading(null);
        },
        async () => {
          const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
          setFormData(prev => ({ 
            ...prev, 
            [type === 'logo' ? 'logoUrl' : 'bannerUrl']: downloadURL 
          }));
          setUploading(null);
        }
      );
    } catch (err) {
      console.error(err);
      setUploading(null);
    }
  };

  const downloadQRCode = () => {
    const svg = document.getElementById('qr-code-svg');
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const img = new Image();
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      if (ctx) {
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
      }
      const pngFile = canvas.toDataURL("image/png");
      const downloadLink = document.createElement("a");
      downloadLink.download = `qrcode-${company.slug}.png`;
      downloadLink.href = `${pngFile}`;
      downloadLink.click();
    };
    img.src = "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svgData)));
  };

  const handleCopyLink = () => {
    const link = company?.bookingLink || `${window.location.origin}/book/${company?.slug || profile?.companyId}`;
    navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCepBlur = async () => {
    const cep = formData.address.zip.replace(/\D/g, '');
    if (cep.length !== 8) return;

    try {
      const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const data = await response.json();
      if (!data.erro) {
        setFormData(prev => ({
          ...prev,
          address: {
            ...prev.address,
            street: data.logradouro || prev.address.street,
            neighborhood: data.bairro || prev.address.neighborhood,
            city: data.localidade || prev.address.city,
            state: data.uf || prev.address.state
          }
        }));
      }
    } catch (err) {
      console.error('Erro ao buscar CEP:', err);
    }
  };

  const handleSubmit = async (e?: React.FormEvent | React.MouseEvent) => {
    if (e) e.preventDefault();
    if (!profile?.companyId) return;
    setSaving(true);
    setSuccess(false);

    try {
      const slug = company?.slug || profile.companyId;
      const bookingLink = `${window.location.origin}/book/${slug}`;
      
      await updateDoc(doc(db, 'companies', profile.companyId), {
        ...formData,
        bookingLink,
        updatedAt: new Date()
      });
      
      setCompany((prev: any) => ({ ...prev, ...formData, bookingLink }));
      setSuccess(true);
      
      // Update CSS variables for theme
      if (formData.colors) {
        document.documentElement.style.setProperty('--color-primary', formData.colors.primary);
        document.documentElement.style.setProperty('--color-secondary', formData.colors.secondary);
      }
    } catch (err) {
      console.error(err);
      alert('Erro ao salvar configurações. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-20 text-center font-bold">Carregando configurações...</div>;

  const publicBookingUrl = company?.bookingLink || `${window.location.origin}/book/${company?.slug || profile?.companyId}`;

  return (
    <div className="space-y-8 max-w-4xl pb-20">
      <div>
        <h1 className="text-3xl font-black text-gray-900 tracking-tight">Configurações</h1>
        <p className="text-gray-500 font-medium">Gerencie a identidade e dados da sua empresa.</p>
      </div>

      {success && (
        <div className="bg-green-50 text-green-700 p-4 rounded-2xl border border-green-100 font-bold flex items-center gap-2">
          <Check className="w-5 h-5" />
          Alterações salvas com sucesso!
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-2 space-y-6">
          {/* Identity & Personalization */}
          <form onSubmit={handleSubmit} className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Palette className="w-5 h-5 text-primary" />
                <h3 className="font-black text-gray-900">Identidade Visual</h3>
              </div>
              <button 
                type="submit" 
                disabled={saving}
                className="px-4 py-2 bg-gray-900 text-white rounded-xl text-xs font-bold hover:bg-black transition-all flex items-center gap-2"
              >
                {saving ? 'Salvando...' : <><Save className="w-4 h-4" /> Salvar</>}
              </button>
            </div>
            
            <div className="p-8 space-y-6">
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Cor Primária</label>
                  <div className="flex items-center gap-3">
                    <input 
                      type="color" 
                      className="w-10 h-10 border-0 p-0 bg-transparent cursor-pointer"
                      value={formData.colors.primary}
                      onChange={e => setFormData({...formData, colors: { ...formData.colors, primary: e.target.value }})}
                    />
                    <span className="text-xs font-mono font-bold text-gray-400">{formData.colors.primary}</span>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Cor Secundária</label>
                  <div className="flex items-center gap-3">
                    <input 
                      type="color" 
                      className="w-10 h-10 border-0 p-0 bg-transparent cursor-pointer"
                      value={formData.colors.secondary}
                      onChange={e => setFormData({...formData, colors: { ...formData.colors, secondary: e.target.value }})}
                    />
                    <span className="text-xs font-mono font-bold text-gray-400">{formData.colors.secondary}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Descrição da Empresa</label>
                <textarea 
                  className="w-full px-4 py-3 bg-gray-50 border-0 rounded-2xl font-bold outline-none focus:bg-white focus:ring-2 focus:ring-primary/10 transition-all min-h-[100px]"
                  value={formData.description}
                  onChange={e => setFormData({...formData, description: e.target.value})}
                  placeholder="Conte um pouco sobre sua empresa, especialidades e diferenciais..."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                {/* Logo Upload */}
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Logo da Empresa (Perfil)</label>
                  <div className="relative group">
                    <input 
                      type="file" 
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                      accept="image/*"
                      onChange={(e) => handleFileUpload(e, 'logo')}
                      disabled={!!uploading}
                    />
                    <div className={cn(
                      "h-40 bg-gray-50 border-2 border-dashed rounded-3xl flex flex-col items-center justify-center p-4 transition-all overflow-hidden relative",
                      uploading?.type === 'logo' ? "border-primary bg-primary/5" : "border-gray-100 group-hover:border-primary/30 group-hover:bg-gray-100/50"
                    )}>
                      {uploading?.type === 'logo' ? (
                        <div className="flex flex-col items-center gap-2">
                          <Loader2 className="w-8 h-8 text-primary animate-spin" />
                          <span className="text-[10px] font-black text-primary">{Math.round(uploading.progress)}%</span>
                        </div>
                      ) : formData.logoUrl ? (
                        <div className="w-full h-full relative group/img">
                          <img src={formData.logoUrl} alt="Logo" className="w-full h-full object-contain" />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
                            <Upload className="w-6 h-6 text-white" />
                          </div>
                        </div>
                      ) : (
                        <>
                          <ImageIcon className="w-8 h-8 text-gray-300 mb-2" />
                          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-tighter">Clique para enviar Logo</p>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Banner Upload */}
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Banner da Empresa (Capa)</label>
                  <div className="relative group">
                    <input 
                      type="file" 
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                      accept="image/*"
                      onChange={(e) => handleFileUpload(e, 'banner')}
                      disabled={!!uploading}
                    />
                    <div className={cn(
                      "h-40 bg-gray-50 border-2 border-dashed rounded-3xl flex flex-col items-center justify-center p-4 transition-all overflow-hidden relative",
                      uploading?.type === 'banner' ? "border-primary bg-primary/5" : "border-gray-100 group-hover:border-primary/30 group-hover:bg-gray-100/50"
                    )}>
                      {uploading?.type === 'banner' ? (
                        <div className="flex flex-col items-center gap-2">
                          <Loader2 className="w-8 h-8 text-primary animate-spin" />
                          <span className="text-[10px] font-black text-primary">{Math.round(uploading.progress)}%</span>
                        </div>
                      ) : formData.bannerUrl ? (
                        <div className="w-full h-full relative group/img">
                          <img src={formData.bannerUrl} alt="Banner" className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
                            <Upload className="w-6 h-6 text-white" />
                          </div>
                        </div>
                      ) : (
                        <>
                          <ImageIcon className="w-8 h-8 text-gray-300 mb-2" />
                          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-tighter">Clique para enviar Banner</p>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Endereço */}
              <div className="pt-8 border-t border-gray-100 space-y-6">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-primary" />
                   <h4 className="text-[10px] font-black text-gray-900 uppercase tracking-widest">Localização e Endereço</h4>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1.5 md:col-span-1">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">CEP</label>
                    <input 
                      type="text" 
                      className="w-full px-4 py-3 bg-gray-50 border-0 rounded-2xl font-bold outline-none focus:bg-white transition-all"
                      value={formData.address.zip}
                      onChange={e => setFormData({...formData, address: { ...formData.address, zip: e.target.value }})}
                      onBlur={handleCepBlur}
                      placeholder="00000-000"
                    />
                  </div>
                  <div className="space-y-1.5 md:col-span-2">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Rua / Logradouro</label>
                    <input 
                      type="text" 
                      className="w-full px-4 py-3 bg-gray-50 border-0 rounded-2xl font-bold outline-none focus:bg-white transition-all"
                      value={formData.address.street}
                      onChange={e => setFormData({...formData, address: { ...formData.address, street: e.target.value }})}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Número</label>
                    <input 
                      type="text" 
                      className="w-full px-4 py-3 bg-gray-50 border-0 rounded-2xl font-bold outline-none focus:bg-white transition-all"
                      value={formData.address.number}
                      onChange={e => setFormData({...formData, address: { ...formData.address, number: e.target.value }})}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Bairro</label>
                    <input 
                      type="text" 
                      className="w-full px-4 py-3 bg-gray-50 border-0 rounded-2xl font-bold outline-none focus:bg-white transition-all"
                      value={formData.address.neighborhood}
                      onChange={e => setFormData({...formData, address: { ...formData.address, neighborhood: e.target.value }})}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Cidade</label>
                    <input 
                      type="text" 
                      className="w-full px-4 py-3 bg-gray-50 border-0 rounded-2xl font-bold outline-none focus:bg-white transition-all"
                      value={formData.address.city}
                      onChange={e => setFormData({...formData, address: { ...formData.address, city: e.target.value }})}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Estado (UF)</label>
                    <input 
                      type="text" 
                      maxLength={2}
                      className="w-full px-4 py-3 bg-gray-50 border-0 rounded-2xl font-bold outline-none focus:bg-white transition-all uppercase"
                      value={formData.address.state}
                      onChange={e => setFormData({...formData, address: { ...formData.address, state: e.target.value.toUpperCase() }})}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Complemento (Opcional)</label>
                  <input 
                    type="text" 
                    className="w-full px-4 py-3 bg-gray-50 border-0 rounded-2xl font-bold outline-none focus:bg-white transition-all"
                    value={formData.address.complement}
                    onChange={e => setFormData({...formData, address: { ...formData.address, complement: e.target.value }})}
                  />
                </div>
              </div>

              {/* Redes Sociais */}
              <div className="pt-8 border-t border-gray-100 space-y-6">
                <div className="flex items-center gap-2">
                  <Instagram className="w-4 h-4 text-primary" />
                   <h4 className="text-[10px] font-black text-gray-900 uppercase tracking-widest">Redes Sociais e Site</h4>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Instagram (@usuario)</label>
                    <input 
                      type="text" 
                      className="w-full px-4 py-3 bg-gray-50 border-0 rounded-2xl font-bold outline-none focus:bg-white transition-all"
                      value={formData.social.instagram}
                      onChange={e => setFormData({...formData, social: { ...formData.social, instagram: e.target.value }})}
                      placeholder="@empresa"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Facebook</label>
                    <input 
                      type="text" 
                      className="w-full px-4 py-3 bg-gray-50 border-0 rounded-2xl font-bold outline-none focus:bg-white transition-all"
                      value={formData.social.facebook}
                      onChange={e => setFormData({...formData, social: { ...formData.social, facebook: e.target.value }})}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Site Oficial</label>
                    <input 
                      type="url" 
                      className="w-full px-4 py-3 bg-gray-50 border-0 rounded-2xl font-bold outline-none focus:bg-white transition-all"
                      value={formData.social.website}
                      onChange={e => setFormData({...formData, social: { ...formData.social, website: e.target.value }})}
                      placeholder="https://suaempresa.com.br"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-gray-100 flex flex-col gap-6">
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-primary" />
                  <h4 className="text-[10px] font-black text-gray-900 uppercase tracking-widest">Contatos Públicos</h4>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Telefone</label>
                    <input 
                      type="tel" 
                      className="w-full px-4 py-3 bg-gray-50 border-0 rounded-2xl font-bold outline-none focus:bg-white transition-all"
                      value={formData.phone}
                      onChange={e => setFormData({...formData, phone: e.target.value})}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">WhatsApp</label>
                    <input 
                      type="tel" 
                      className="w-full px-4 py-3 bg-gray-50 border-0 rounded-2xl font-bold outline-none focus:bg-white transition-all text-green-600"
                      value={formData.whatsapp}
                      onChange={e => setFormData({...formData, whatsapp: e.target.value})}
                    />
                  </div>
                </div>
              </div>
            </div>
          </form>

            {/* Booking Link */}
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8 space-y-8">
              <div className="flex flex-col md:flex-row gap-8 items-center">
                <div className="flex-1 space-y-6 text-center md:text-left">
                  <div className="flex items-center gap-3 justify-center md:justify-start">
                    <LinkIcon className="w-5 h-5 text-indigo-600" />
                    <h3 className="font-black text-gray-900 tracking-tight">Link de Agendamento</h3>
                  </div>
                  
                  <p className="text-gray-500 text-sm font-medium leading-relaxed">Este é o link que você deve enviar para seus clientes realizarem o agendamento online.</p>
                  
                  <div className="flex items-center gap-3">
                    <div className="flex-1 bg-gray-50 p-4 rounded-2xl border border-gray-100 font-mono text-xs text-gray-600 truncate">
                      {publicBookingUrl}
                    </div>
                    <button 
                      onClick={handleCopyLink}
                      className={cn(
                        "p-4 rounded-2xl transition-all shadow-lg flex items-center justify-center",
                        copied ? "bg-green-600 text-white shadow-green-100" : "bg-gray-900 text-white shadow-gray-200 hover:bg-black"
                      )}
                    >
                      {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                    </button>
                  </div>
                  
                  <a 
                    href={company?.bookingLink} 
                    target="_blank" 
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 text-indigo-600 font-bold text-xs hover:underline"
                  >
                    Visualizar página pública <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <div className="w-full md:w-auto flex flex-col items-center gap-4 bg-slate-50 p-6 rounded-[40px] border border-slate-200">
                   <div className="bg-white p-4 rounded-3xl shadow-xl shadow-slate-200">
                    <QRCodeSVG 
                      id="qr-code-svg"
                      value={publicBookingUrl} 
                      size={180}
                      level="H"
                      includeMargin={true}
                    />
                   </div>
                   <button 
                    onClick={downloadQRCode}
                    className="flex items-center gap-2 text-[10px] font-black text-slate-500 uppercase tracking-widest hover:text-indigo-600 transition-colors"
                   >
                     <Download className="w-4 h-4" />
                     Baixar QR Code
                   </button>
                </div>
              </div>
            </div>

            {/* Advanced Health Mode */}
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8 space-y-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Stethoscope className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-gray-900 tracking-tight">MODO SAÚDE AVANÇADO</h3>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-0.5">EXCLUSIVO PARA CLÍNICAS E CONSULTÓRIOS</p>
                  </div>
                </div>
                <button 
                  onClick={() => {
                    const newVal = !formData.isHealthSector;
                    setFormData({...formData, isHealthSector: newVal});
                    updateDoc(doc(db, 'companies', profile.companyId), { isHealthSector: newVal });
                  }}
                  className={cn(
                    "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none",
                    formData.isHealthSector ? "bg-indigo-600" : "bg-slate-200"
                  )}
                >
                  <span className={cn(
                    "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out",
                    formData.isHealthSector ? "translate-x-5" : "translate-x-0"
                  )} />
                </button>
              </div>

              {formData.isHealthSector && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="pt-6 border-t border-slate-100 space-y-6"
                >
                  <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-100/50">
                    <p className="text-[10px] font-bold text-indigo-700 uppercase leading-relaxed text-center">
                      ESTE MODO EXIGE QUE O CLIENTE INFORME SEUS DADOS DE CONVÊNIO E CARTEIRINHA DURANTE O AGENDAMENTO.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-black text-slate-900 uppercase tracking-tight ml-1">CONVÊNIOS ACEITOS</label>
                      <span className="text-[10px] font-bold text-slate-400">{formData.availableInsurances?.length || 0} selecionados</span>
                    </div>

                    <div className="relative">
                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input 
                        type="text"
                        placeholder="Pesquisar convênio..."
                        className="w-full pl-11 pr-4 py-3 bg-slate-50 border-0 rounded-2xl font-bold text-sm outline-none focus:bg-white transition-all ring-1 ring-slate-100 focus:ring-primary/20"
                        value={insuranceSearch}
                        onChange={e => setInsuranceSearch(e.target.value)}
                      />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                      {INSURANCES.filter(i => i.toLowerCase().includes(insuranceSearch.toLowerCase())).map(conv => (
                        <button 
                          key={conv}
                          type="button"
                          onClick={() => {
                            const current = formData.availableInsurances || [];
                            const next = current.includes(conv) ? current.filter(c => c !== conv) : [...current, conv];
                            setFormData({...formData, availableInsurances: next});
                          }}
                          className={cn(
                            "px-4 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest border transition-all text-left flex items-center justify-between group",
                            formData.availableInsurances?.includes(conv) 
                              ? "bg-indigo-600 text-white border-indigo-600 shadow-bold shadow-indigo-100" 
                              : "bg-slate-50 text-slate-400 border-slate-100 hover:border-indigo-200"
                          )}
                        >
                          <span className="truncate">{conv}</span>
                          {formData.availableInsurances?.includes(conv) && <Check className="w-3 h-3 shrink-0" />}
                        </button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </div>
        </div>

        {/* Plan / Info Sidebar */}
        <div className="space-y-6">
          <div className="bg-gray-900 rounded-3xl p-8 text-white relative overflow-hidden shadow-xl shadow-gray-200">
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-4">
                <ShieldCheck className="w-5 h-5 text-primary" />
                <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">Plano Atual</span>
              </div>
              <h3 className="text-2xl font-black mb-1">{company?.planId?.toUpperCase() || 'TRIAL'}</h3>
              <p className="text-gray-400 text-xs font-bold mb-6">Assinatura: {company?.status === 'ACTIVE' ? 'Ativa' : 'Período de Teste'}</p>
              
              <div className="space-y-4 pt-4 border-t border-white/10">
                <div className="flex items-center gap-3">
                  <Clock className="w-5 h-5 text-primary" />
                  <div>
                    <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Expira em</p>
                    <p className="text-sm font-bold">
                       {company?.expiresAt?.toDate 
                         ? company.expiresAt.toDate().toLocaleDateString('pt-BR') 
                         : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toLocaleDateString('pt-BR')}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-8 space-y-3">
                <button 
                  onClick={() => navigate('/dashboard/billing')}
                  className="w-full py-4 bg-primary text-white rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-primary-dark transition-all shadow-lg"
                >
                  Ver Planos & Faturamento
                </button>
                <p className="text-[9px] text-gray-500 text-center font-medium uppercase tracking-tighter">
                  Acesso total a todas as funcionalidades
                </p>
              </div>
            </div>
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-full blur-3xl -mr-16 -mt-16"></div>
          </div>

          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 text-center">
             <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
                <Building2 className="w-8 h-8 text-gray-300" />
             </div>
             <h4 className="font-black text-gray-900 mb-1">{company?.name}</h4>
             <p className="text-xs text-gray-400 font-bold uppercase tracking-widest">{company?.niche}</p>
          </div>
        </div>
      </div>
      {/* Fixed Save Bar */}
      <div className="fixed bottom-0 left-0 right-0 md:left-64 bg-white/80 backdrop-blur-md border-t border-gray-100 p-4 z-40 shadow-[0_-10px_30px_rgba(0,0,0,0.05)]">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="hidden sm:block">
            {success ? (
              <div className="flex items-center gap-2 text-green-600 font-bold text-sm animate-in fade-in slide-in-from-bottom-2">
                <CheckCircle className="w-5 h-5" />
                Configurações salvas com sucesso!
              </div>
            ) : (
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                Lembre-se de salvar suas alterações
              </p>
            )}
          </div>
          <button 
            onClick={handleSubmit}
            disabled={saving}
            className="w-full sm:w-auto px-12 py-4 bg-primary text-white rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-primary-dark transition-all shadow-xl shadow-primary/20 flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Salvando...
              </>
            ) : (
              'Salvar Configurações'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
