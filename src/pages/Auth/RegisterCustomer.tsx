import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { doc, setDoc, serverTimestamp, getDocs, collection, query, where } from 'firebase/firestore';
import { auth, db } from '../../lib/firebase';
import { UserRole } from '../../types';
import { validateCPF, formatCPF, formatPhone } from '../../lib/validations';
import { 
  User, 
  Mail, 
  Lock, 
  Phone, 
  Calendar, 
  UserCheck, 
  ShieldCheck, 
  ArrowRight,
  MessageSquare,
  AlertCircle,
  Loader2,
  CheckCircle2
} from 'lucide-react';
import { motion } from 'motion/react';

export default function RegisterCustomer() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    cpf: '',
    birthDate: '',
    phone: '',
    whatsapp: '',
    password: '',
    confirmPassword: '',
    lgpdConsent: false
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    let newValue: any = type === 'checkbox' ? checked : value;
    
    if (name === 'cpf') newValue = formatCPF(value);
    if (name === 'phone' || name === 'whatsapp') newValue = formatPhone(value);
    
    setFormData(prev => ({ ...prev, [name]: newValue }));
  };

  const validateStep1 = () => {
    if (!formData.name || !formData.email || !formData.cpf || !formData.birthDate) {
      setError('POR FAVOR, PREENCHA TODOS OS DADOS PESSOAIS.');
      return false;
    }
    if (!validateCPF(formData.cpf)) {
      setError('CPF INVÁLIDO.');
      return false;
    }
    setError(null);
    return true;
  };

  const validateStep2 = () => {
    if (!formData.phone || !formData.password || !formData.confirmPassword) {
      setError('PREENCHA TODOS OS CAMPOS DE CONTATO E SENHA.');
      return false;
    }
    if (formData.password !== formData.confirmPassword) {
      setError('AS SENHAS NÃO CONFEREM.');
      return false;
    }
    if (formData.password.length < 6) {
      setError('A SENHA DEVE TER NO MÍNIMO 6 CARACTERES.');
      return false;
    }
    if (!formData.lgpdConsent) {
      setError('VOCÊ PRECISA ACEITAR OS TERMOS DE PRIVACIDADE (LGPD).');
      return false;
    }
    setError(null);
    return true;
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep2()) return;
    
    setLoading(true);
    setError(null);

    try {
      // Check if CPF already exists
      const cpfQuery = query(collection(db, 'users'), where('cpf', '==', formData.cpf.replace(/\D/g, '')));
      const cpfSnap = await getDocs(cpfQuery);
      if (!cpfSnap.empty) {
        throw new Error('ESTE CPF JÁ ESTÁ CADASTRADO NO SISTEMA.');
      }

      const { user } = await createUserWithEmailAndPassword(auth, formData.email, formData.password);
      
      await updateProfile(user, { displayName: formData.name });

      const userProfile = {
        uid: user.uid,
        email: formData.email,
        displayName: formData.name,
        role: UserRole.CUSTOMER,
        cpf: formData.cpf.replace(/\D/g, ''),
        birthDate: formData.birthDate,
        phone: formData.phone,
        whatsapp: formData.whatsapp || formData.phone,
        lgpdConsent: true,
        lgpdConsentAt: serverTimestamp(),
        status: 'ACTIVE',
        createdAt: serverTimestamp()
      };

      await setDoc(doc(db, 'users', user.uid), userProfile);
      
      navigate('/customer/dashboard');
    } catch (err: any) {
      console.error(err);
      setError(err.message === 'Firebase: Error (auth/email-already-in-use).' 
        ? 'ESTE E-MAIL JÁ ESTÁ EM USO.' 
        : err.message.toUpperCase());
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 py-12">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-indigo-600 rounded-[24px] flex items-center justify-center mx-auto mb-4 shadow-xl shadow-indigo-200">
            <UserCheck className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight uppercase">CADASTRAR CLIENTE</h1>
          <p className="text-sm font-bold text-slate-400 uppercase tracking-widest mt-2">SUA AGENDA PESSOAL EM UM SÓ LUGAR</p>
        </div>

        <div className="bg-white rounded-[32px] p-8 shadow-2xl shadow-slate-200 border border-slate-100">
          <div className="flex items-center justify-between mb-8">
             {[1, 2].map((i) => (
                <div key={i} className="flex flex-1 items-center">
                   <div className={cn(
                     "w-8 h-8 rounded-full flex items-center justify-center text-xs font-black transition-all",
                     step >= i ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-400"
                   )}>
                      {i}
                   </div>
                   {i === 1 && <div className={cn("flex-1 h-1 mx-2 rounded-full", step > 1 ? "bg-indigo-600" : "bg-slate-100")} />}
                </div>
             ))}
          </div>

          <form onSubmit={step === 1 ? (e) => { e.preventDefault(); validateStep1() && setStep(2); } : handleRegister} className="space-y-6">
            {step === 1 ? (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Nome Completo</label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input 
                      required
                      name="name"
                      type="text"
                      className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border-2 border-transparent rounded-2xl font-bold outline-none focus:bg-white focus:border-indigo-500/20 transition-all"
                      value={formData.name}
                      onChange={handleChange}
                      placeholder="JOÃO SILVA..."
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">E-mail</label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input 
                      required
                      name="email"
                      type="email"
                      className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border-2 border-transparent rounded-2xl font-bold outline-none focus:bg-white focus:border-indigo-500/20 transition-all"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="joao@exemplo.com"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                   <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">CPF</label>
                      <input 
                        required
                        name="cpf"
                        type="text"
                        className="w-full px-4 py-3.5 bg-slate-50 border-2 border-transparent rounded-2xl font-bold outline-none focus:bg-white focus:border-indigo-500/20 transition-all"
                        value={formData.cpf}
                        onChange={handleChange}
                        placeholder="000.000.000-00"
                        maxLength={14}
                      />
                   </div>
                   <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Nascimento</label>
                      <div className="relative">
                        <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                        <input 
                          required
                          name="birthDate"
                          type="date"
                          className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border-2 border-transparent rounded-2xl font-bold outline-none focus:bg-white focus:border-indigo-500/20 transition-all"
                          value={formData.birthDate}
                          onChange={handleChange}
                        />
                      </div>
                   </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                   <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Telefone</label>
                      <div className="relative">
                        <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input 
                          required
                          name="phone"
                          type="text"
                          className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border-2 border-transparent rounded-2xl font-bold outline-none focus:bg-white focus:border-indigo-500/20 transition-all"
                          value={formData.phone}
                          onChange={handleChange}
                          placeholder="(00) 00000-0000"
                          maxLength={15}
                        />
                      </div>
                   </div>
                   <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">WhatsApp</label>
                      <div className="relative">
                        <MessageSquare className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input 
                          name="whatsapp"
                          type="text"
                          className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border-2 border-transparent rounded-2xl font-bold outline-none focus:bg-white focus:border-indigo-500/20 transition-all"
                          value={formData.whatsapp}
                          onChange={handleChange}
                          placeholder="(00) 00000-0000"
                          maxLength={15}
                        />
                      </div>
                   </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Senha</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input 
                      required
                      name="password"
                      type="password"
                      className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border-2 border-transparent rounded-2xl font-bold outline-none focus:bg-white focus:border-indigo-500/20 transition-all"
                      value={formData.password}
                      onChange={handleChange}
                      placeholder="******"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Confirmar Senha</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input 
                      required
                      name="confirmPassword"
                      type="password"
                      className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border-2 border-transparent rounded-2xl font-bold outline-none focus:bg-white focus:border-indigo-500/20 transition-all"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      placeholder="******"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <label className="flex items-start gap-3 cursor-pointer group">
                    <div className="relative mt-1">
                      <input 
                        type="checkbox"
                        checked={formData.lgpdConsent}
                        onChange={(e) => setFormData({...formData, lgpdConsent: e.target.checked})}
                        className="sr-only"
                      />
                      <div className={cn(
                        "w-5 h-5 rounded-lg border-2 transition-all flex items-center justify-center",
                        formData.lgpdConsent ? "bg-indigo-600 border-indigo-600 scale-110" : "bg-white border-slate-200 group-hover:border-indigo-300"
                      )}>
                        {formData.lgpdConsent && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-slate-500 leading-normal uppercase">
                      CONCORDO COM O PROCESSAMENTO DE MEUS DADOS PESSOAIS PARA FINS DE AGENDAMENTO, CONFORME A <Link to="/privacy" className="text-indigo-600 hover:underline">POLÍTICA DE PRIVACIDADE E LGPD</Link>.
                    </span>
                  </label>
                </div>
              </div>
            )}

            {error && (
              <motion.div 
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600"
              >
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                <p className="text-[10px] font-black uppercase tracking-widest">{error}</p>
              </motion.div>
            )}

            <div className="flex items-center gap-4 pt-4">
              {step === 2 && (
                <button 
                  type="button" 
                  onClick={() => setStep(1)}
                  className="h-14 px-6 rounded-2xl font-black text-slate-400 hover:bg-slate-50 transition-all uppercase text-[10px] tracking-widest"
                >
                  Voltar
                </button>
              )}
              <button 
                disabled={loading}
                className="flex-1 h-14 bg-indigo-600 text-white rounded-2xl font-black uppercase text-[10px] tracking-[0.2em] shadow-xl shadow-indigo-200 hover:bg-indigo-700 hover:shadow-indigo-300 transition-all flex items-center justify-center gap-3 active:scale-95 disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    {step === 1 ? 'Próximo Passo' : 'Finalizar Cadastro'}
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        <p className="text-center mt-8 text-sm font-bold text-slate-400 uppercase tracking-widest">
          JÁ POSSUI CONTA?{' '}
          <Link to="/login" className="text-indigo-600 hover:underline">ENTRAR AGORA</Link>
        </p>
      </motion.div>
    </div>
  );
}

function cn(...classes: any[]) {
  return classes.filter(Boolean).join(' ');
}
