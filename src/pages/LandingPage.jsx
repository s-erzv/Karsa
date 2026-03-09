import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator'; 
import {
    Truck, Box, Clock, ArrowRight, CheckCircle, Lightbulb,
    Zap, Minimize2, BarChart3, Menu, X, MessageCircle, Star,
    LifeBuoy, Sparkles, ShieldCheck, Globe, Users, History, Layers
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

const FeatureCard = ({ icon: Icon, title, description, index }) => (
    <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.1 }} viewport={{ once: true }} className="group relative p-10 bg-white rounded-[2.5rem] shadow-xl shadow-slate-100 border border-slate-100 space-y-6 transition-all duration-500 hover:shadow-2xl hover:scale-[1.02]">
        <div className="p-4 bg-orange-50 text-primary rounded-2xl w-fit shadow-inner transition-transform duration-500 group-hover:rotate-12 group-hover:scale-110"><Icon className="h-8 w-8" /></div>
        <div className="space-y-2"><h3 className="text-2xl font-black text-slate-900 tracking-tight">{title}</h3><p className="text-slate-500 text-sm leading-relaxed font-medium">{description}</p></div>
    </motion.div>
);

const LandingPage = () => {
    const navigate = useNavigate();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);

    useEffect(() => {
        const handleScroll = () => setScrolled(window.scrollY > 50);
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    const features = [
        { icon: Truck, title: 'Smart Dispatch', description: 'Precision logistics with real-time order tracking and staff allocation modules.' },
        { icon: Layers, title: 'Global Inventory', description: 'Monitor multi-tier stock levels and returnable assets with automated audit trails.' },
        { icon: BarChart3, title: 'Ledger Analytics', description: 'Real-time financial synthesis covering revenue, expenses, and payroll distributions.' },
    ];

    const benefits = [
        { icon: Zap, title: 'High Performance', description: 'Minimalist architecture designed for rapid field operations and low-latency data sync.' },
        { icon: ShieldCheck, title: 'Enterprise Security', description: 'RBAC permissions and secure ledger integrity for complete organizational transparency.' },
        { icon: Globe, title: 'Network Scale', description: 'Built-in dropship and affiliate management to expand your distribution reach instantly.' },
    ];

    const scrollTo = (id) => {
        const el = document.getElementById(id);
        if (el) { el.scrollIntoView({ behavior: 'smooth' }); setMobileMenuOpen(false); }
    };

    return (
        <div className="min-h-screen bg-white text-slate-900 font-sans selection:bg-orange-100 selection:text-primary">
            <header className={cn("fixed top-0 left-0 right-0 z-50 transition-all duration-500", scrolled ? "bg-white/80 backdrop-blur-xl border-b border-slate-100 py-4 shadow-sm" : "bg-transparent py-8")}>
                <div className="container mx-auto px-6 md:px-12 flex justify-between items-center">
                    <div className="flex items-center gap-3 cursor-pointer group" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
                       <div className="h-10 w-10 bg-primary rounded-2xl flex items-center justify-center text-white font-black text-lg shadow-xl shadow-orange-100 group-hover:scale-110 transition-transform">K</div>
                       <span className="text-2xl font-black tracking-tighter">KARSA<span className="text-primary">.</span></span>
                    </div>

                    <nav className="hidden xl:flex items-center gap-10">
                        {['Features', 'Benefits', 'Testimonials'].map(item => (
                            <button key={item} onClick={() => scrollTo(item.toLowerCase())} className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 hover:text-primary transition-colors">{item}</button>
                        ))}
                        <Separator orientation="vertical" className="h-6 bg-slate-100" />
                        <div className="flex items-center gap-4">
                            <Button onClick={() => navigate('/login')} variant="ghost" className="text-slate-600 font-black text-xs hover:bg-slate-50 rounded-xl px-6">Sign In</Button>
                            <Button onClick={() => navigate('/login')} className="h-12 bg-slate-900 text-white font-black rounded-xl px-8 shadow-xl shadow-slate-200 hover:bg-slate-800 transition-all active:scale-95">Access Terminal</Button>
                        </div>
                    </nav>

                    <button className="xl:hidden p-3 bg-slate-50 rounded-xl text-primary" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>{mobileMenuOpen ? <X /> : <Menu />}</button>
                </div>
            </header>

            <main>
                <section className="relative pt-40 pb-20 md:pt-64 md:pb-40 overflow-hidden">
                    <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-orange-50/50 rounded-full blur-[120px] -mr-96 -mt-96 -z-10"></div>
                    <div className="container mx-auto px-6 md:px-12 text-center relative z-10">
                        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="inline-flex items-center gap-3 px-5 py-2 bg-slate-900 text-white rounded-full text-[10px] font-black uppercase tracking-[0.2em] mb-10 shadow-2xl shadow-slate-200">
                            <Sparkles className="h-3 w-3 text-primary animate-pulse" />
                            Next-Gen Distribution Engine
                        </motion.div>
                        <motion.h1 initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="text-6xl md:text-[9rem] font-black text-slate-900 leading-[0.85] tracking-tighter mb-12">
                            Distribute<br /><span className="text-primary italic">Faster.</span>
                        </motion.h1>
                        <motion.p initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="text-lg md:text-2xl text-slate-400 max-w-2xl mx-auto leading-relaxed font-medium mb-16">
                            Architected for high-velocity logistics. Synchronize stock, personnel, and financials in a single unified ledger.
                        </motion.p>
                        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="flex flex-col sm:flex-row justify-center gap-6">
                            <Button onClick={() => navigate('/login')} className="h-16 bg-primary text-white font-black text-lg rounded-3xl px-12 shadow-2xl shadow-orange-200 hover:bg-primary/90 transition-all hover:scale-105 active:scale-95">Launch Project <ArrowRight className="ml-3 h-5 w-5" /></Button>
                            <Button onClick={() => window.open('https://api.whatsapp.com/send?phone=6285117677245')} variant="ghost" className="h-16 bg-slate-50 text-slate-600 font-black text-lg rounded-3xl px-12 hover:bg-slate-100 border border-slate-100">Schedule Briefing</Button>
                        </motion.div>
                    </div>
                </section>

                <section id="features" className="py-24 md:py-48 bg-slate-50/50">
                    <div className="container mx-auto px-6 md:px-12">
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                            {features.map((f, i) => <FeatureCard key={i} {...f} index={i} />)}
                        </div>
                    </div>
                </section>

                <section id="benefits" className="py-24 md:py-48 bg-white overflow-hidden">
                    <div className="container mx-auto px-6 md:px-12">
                        <div className="flex flex-col xl:flex-row gap-24 items-center">
                            <div className="xl:w-1/2 space-y-10 text-center xl:text-left">
                                <motion.div initial={{ opacity: 0, x: -30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} className="space-y-6">
                                    <h2 className="text-5xl md:text-8xl font-black text-slate-900 leading-[0.9] tracking-tighter">Precision by<br /><span className="text-primary italic">Architecture.</span></h2>
                                    <p className="text-xl text-slate-400 font-medium leading-relaxed max-w-xl mx-auto xl:mx-0">Every pixel and protocol in Karsa is optimized for high-performance operational management.</p>
                                </motion.div>
                                <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="flex justify-center xl:justify-start">
                                    <Button onClick={() => navigate('/login')} className="h-14 bg-slate-900 text-white font-black rounded-2xl px-10 shadow-xl shadow-slate-200">Explore Capabilities</Button>
                                </motion.div>
                            </div>
                            <div className="xl:w-1/2 grid grid-cols-1 md:grid-cols-2 gap-6">
                                {benefits.map((b, i) => (
                                    <motion.div key={i} initial={{ opacity: 0, scale: 0.9 }} whileInView={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.1 }} viewport={{ once: true }} className="p-10 bg-slate-50/50 rounded-[2.5rem] border border-slate-100 space-y-6 hover:bg-orange-50 transition-colors group">
                                        <div className="h-14 w-14 bg-white rounded-2xl flex items-center justify-center text-slate-400 group-hover:bg-primary group-hover:text-white transition-all shadow-sm"><b.icon size={28} /></div>
                                        <div className="space-y-2"><h3 className="text-xl font-black text-slate-900 tracking-tight">{b.title}</h3><p className="text-sm text-slate-400 font-medium leading-relaxed">{b.description}</p></div>
                                    </motion.div>
                                ))}
                            </div>
                        </div>
                    </div>
                </section>

                <section className="py-24 md:py-48">
                    <div className="container mx-auto px-6">
                        <div className="max-w-7xl mx-auto bg-slate-900 rounded-[4rem] p-12 md:p-32 text-center relative overflow-hidden shadow-2xl">
                            <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-primary/20 via-transparent to-transparent"></div>
                            <div className="relative z-10 space-y-12">
                                <h2 className="text-5xl md:text-9xl font-black text-white leading-[0.85] tracking-tighter">Scale with<br />Confidence.</h2>
                                <p className="text-xl text-slate-400 font-medium max-w-xl mx-auto leading-relaxed">Join high-velocity distributors modernizing their entire operational stack with Karsa.</p>
                                <div className="flex flex-col sm:flex-row justify-center gap-6 pt-10">
                                    <Button onClick={() => navigate('/login')} className="h-16 bg-primary text-white font-black text-xl rounded-3xl px-16 shadow-2xl shadow-orange-900/50 hover:bg-primary/90 transition-all hover:scale-105">Onboard Now</Button>
                                    <Button onClick={() => window.open('https://api.whatsapp.com/send?phone=6285117677245')} variant="ghost" className="h-16 bg-white/5 text-white font-black text-xl rounded-3xl px-12 hover:bg-white/10 transition-all">Strategic Inquiry</Button>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            </main>

            <footer className="bg-slate-950 text-slate-500 py-24 md:py-40 px-6 font-sans">
                <div className="container mx-auto max-w-7xl">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-20 mb-32">
                        <div className="col-span-1 md:col-span-2 space-y-8">
                            <div className="flex items-center gap-3"><div className="h-8 w-8 bg-primary rounded-xl flex items-center justify-center text-white font-black">K</div><span className="text-3xl font-black tracking-tighter text-white">KARSA<span className="text-primary">.</span></span></div>
                            <p className="text-lg font-medium text-slate-400 max-w-sm leading-relaxed">Standardizing distribution through high-integrity software. Built for the modern enterprise.</p>
                        </div>
                        <div className="space-y-8"><h3 className="text-white text-[10px] font-black uppercase tracking-[0.2em]">Ecosystem</h3><div className="flex flex-col gap-4 text-sm font-bold"><button onClick={() => window.scrollTo(0,0)} className="w-fit hover:text-primary transition-colors">Manifest</button><button className="w-fit hover:text-primary transition-colors">Documentation</button><button className="w-fit hover:text-primary transition-colors">Audit Logs</button></div></div>
                        <div className="space-y-8"><h3 className="text-white text-[10px] font-black uppercase tracking-[0.2em]">Contact</h3><div className="flex flex-col gap-4 text-sm font-bold"><button className="w-fit hover:text-primary transition-colors">Support Center</button><button className="w-fit hover:text-primary transition-colors">Security Registry</button><button className="w-fit hover:text-primary transition-colors">Admin Terminal</button></div></div>
                    </div>
                    <div className="border-t border-white/5 pt-16 flex flex-col md:flex-row justify-between items-center gap-8 text-[9px] font-black uppercase tracking-[0.2em] text-slate-700">
                        <p>© {new Date().getFullYear()} Karsa Systems. All units reserved.</p>
                        <div className="flex gap-10"><span className="hover:text-white cursor-pointer transition-colors">Privacy Protocol</span><span className="hover:text-white cursor-pointer transition-colors">System Terms</span></div>
                    </div>
                </div>
            </footer>

            <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => window.open('https://api.whatsapp.com/send?phone=6285117677245')} className="fixed bottom-10 right-10 z-50 bg-emerald-500 hover:bg-emerald-600 text-white h-16 w-16 rounded-3xl shadow-2xl flex items-center justify-center transition-all"><MessageCircle className="h-8 w-8" /></motion.button>
        </div>
    );
};

export default LandingPage;