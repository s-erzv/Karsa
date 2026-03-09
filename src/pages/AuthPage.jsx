import { useState } from 'react';
import LoginForm from '@/components/Auth/LoginForm';
import SignUpForm from '@/components/Auth/SignUpForm'; 
import HighlightSlider from '@/components/HighlightSlider';
import { motion, AnimatePresence } from 'framer-motion';

const AuthPage = () => {
  const [isLoginForm, setIsLoginForm] = useState(true);

  return (
    <div className="w-full flex h-screen p-0 md:p-6 bg-slate-50 overflow-hidden font-sans">
      <motion.div initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 1, ease: [0.23, 1, 0.32, 1] }} className="hidden lg:block lg:w-1/2 h-full relative">
        <HighlightSlider />
      </motion.div>

      <div className="relative flex-1 flex flex-col items-center justify-center p-8 bg-white lg:bg-transparent h-full overflow-y-auto custom-scrollbar">
        <div className="w-full max-w-sm space-y-12 relative z-10">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.2 }} className="space-y-3"> 
            <div className="h-12 w-12 bg-primary rounded-2xl flex items-center justify-center text-white font-black text-xl shadow-xl shadow-orange-100 mb-8 lg:hidden">K</div>
            <h2 className="text-5xl font-black text-slate-900 tracking-tighter leading-none">{isLoginForm ? 'Secure\nAccess.' : 'Scale\nBetter.'}</h2>
            <p className="text-slate-400 font-bold text-sm uppercase tracking-widest">{isLoginForm ? 'Authentication Gateway' : 'Organization Enrollment'}</p>
          </motion.div>

          <div className="relative">
            <AnimatePresence mode="wait">
              <motion.div key={isLoginForm ? "login" : "signup"} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.4 }} className="bg-white/80 backdrop-blur-2xl border border-white p-8 sm:p-10 rounded-[3rem] shadow-2xl shadow-slate-200">
                {isLoginForm ? <LoginForm /> : <SignUpForm onSignUpSuccess={() => setIsLoginForm(true)} />}
              </motion.div>
            </AnimatePresence>

            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6, delay: 0.4 }} className="mt-10 text-center">
              <button type="button" className="text-xs font-black uppercase tracking-widest text-slate-400 hover:text-primary transition-colors focus:outline-none" onClick={() => setIsLoginForm(!isLoginForm)}>{isLoginForm ? "No identity? Request access" : "Existing account? Return to terminal"}</button>
            </motion.div>
          </div>
        </div>

        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6, delay: 0.5 }} className="absolute bottom-10 left-1/2 -translate-x-1/2 w-full text-center">
          <a href="https://api.whatsapp.com/send?phone=6285117677245" target="_blank" rel="noopener noreferrer" className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-300 hover:text-primary transition-all inline-flex items-center gap-4">
            <div className="h-px w-10 bg-slate-100"></div>
            Core Support
            <div className="h-px w-10 bg-slate-100"></div>
          </a>
        </motion.div>
      </div>
    </div>
  );
};

export default AuthPage;