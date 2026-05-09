import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { sendPasswordResetEmail } from 'firebase/auth';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { auth, db } from '../../lib/firebase';
import { validateCPF, formatCPF } from '../../lib/validations';
import { 
  KeyRound, 
  Mail, 
  Calendar, 
  AlertCircle, 
  Loader2, 
  ArrowLeft,
  CheckCircle2,
  Fingerprint
} from 'lucide-react';
import { motion } from 'motion/react';

export default function ForgotPassword() {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [formData, setFormData] = useState({
    email: '',
    cpf: '',
    birthDate: ''
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    let newValue = value;
    if (name === 'cpf') newValue = formatCPF(value);
    setFormData(prev => ({ ...prev, [name]: newValue }));
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (!validateCPF(formData.cpf)) {
        throw new Error('CPF INVÁLIDO.');
      }

      // Verify identity in Firestore
      const q = query(
        collection(db, 'users'), 
        where('email', '==', formData.email),
        where('cpf', '==', formData.cpf.replace(/\D/g, '')),
        where('birthDate', '==', formData.birthDate)
      );
      
      const snap = await getDocs(q);
      
      if (snap.empty) {
        throw new Error('DADOS DE IDENTIDADE NÃO CONFEREM. VERIFIQUE OS CAMPOS E TENTE NOVAMENTE.');
      }

      await sendPasswordResetEmail(auth, formData.email);
      setSuccess(true);
    } catch (err: any) {
      console.error(err);
      setError(err.message.toUpperCase());
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-white border-2 border-indigo-100 rounded-[24px] flex items-center justify-center mx-auto mb-4 shadow-xl shadow-indigo-100/20">
            <KeyRound className="w-8 h-8 text-indigo-600" />
          </div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight uppercase">RECUPERAR ACESSO</h1>
          <p className="text-sm font-bold text-slate-400 uppercase tracking-widest mt-2">IDENTIFICAÇÃO POR SEGURANÇA</p>
        </div>

        <div className="bg-white rounded-[32px] p-8 shadow-2xl shadow-slate-200 border border-slate-100">
          {!success ? (
            <form onSubmit={handleReset} className="space-y-6">
              <div className="p-4 bg-amber-50 border border-amber-100 rounded-2xl flex items-start gap-3">
                 <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                 <p className="text-[10px] font-bold text-amber-900 uppercase leading-relaxed">
                   PARA SUA SEGURANÇA, PRECISAMOS VALIDAR SUA IDENTIDADE ANTES DE ENVIAR O LINK DE REDEFINIÇÃO.
                 </p>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">E-mail Cadastrado</label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input 
                      required
                      name="email"
                      type="email"
                      className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border-2 border-transparent rounded-2xl font-bold outline-none focus:bg-white focus:border-indigo-500/20 transition-all"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="seu@email.com"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">CPF</label>
                  <div className="relative">
                    <Fingerprint className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input 
                      required
                      name="cpf"
                      type="text"
                      className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border-2 border-transparent rounded-2xl font-bold outline-none focus:bg-white focus:border-indigo-500/20 transition-all"
                      value={formData.cpf}
                      onChange={handleChange}
                      placeholder="000.000.000-00"
                      maxLength={14}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Data de Nascimento</label>
                  <div className="relative">
                    <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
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

              {error && (
                <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600">
                  <AlertCircle className="w-5 h-5 flex-shrink-0" />
                  <p className="text-[10px] font-black uppercase tracking-widest">{error}</p>
                </div>
              )}

              <button 
                disabled={loading}
                className="w-full h-14 bg-indigo-600 text-white rounded-2xl font-black uppercase text-[10px] tracking-[0.2em] shadow-xl shadow-indigo-200 hover:bg-indigo-700 hover:shadow-indigo-300 transition-all flex items-center justify-center gap-3 active:scale-95 disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>Solicitar Redefinição</>
                )}
              </button>
            </form>
          ) : (
            <div className="text-center py-8 space-y-6">
              <div className="w-20 h-20 bg-green-50 text-green-500 rounded-[2.5rem] flex items-center justify-center mx-auto shadow-lg shadow-green-100 border border-green-100">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <div>
                 <h2 className="text-xl font-black text-slate-900 uppercase">LINK ENVIADO!</h2>
                 <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-2 leading-relaxed">
                   VERIFIQUE SUA CAIXA DE ENTRADA (E LIXO ELETRÔNICO). ENVIAMOS AS INSTRUÇÕES PARA {formData.email}.
                 </p>
              </div>
              <Link 
                to="/login"
                className="inline-flex items-center gap-2 px-8 py-4 bg-slate-900 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-black transition-all"
              >
                <ArrowLeft className="w-4 h-4" /> Voltar ao Login
              </Link>
            </div>
          )}
        </div>

        {!success && (
          <div className="text-center mt-8">
            <Link to="/login" className="text-xs font-bold text-slate-400 hover:text-indigo-600 transition-colors flex items-center justify-center gap-2 uppercase tracking-widest">
              <ArrowLeft className="w-4 h-4" /> Lembrei minha senha
            </Link>
          </div>
        )}
      </motion.div>
    </div>
  );
}
